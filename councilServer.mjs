import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import {
  seed,
  project,
  applyAction,
  isVisitorAction,
  visitorState,
  visitorBody,
  visitorRequest,
  myRecords,
  ownEnquiry,
  problem,
} from "./councilRules.mjs";
import {
  isAppOrigin,
  corsHeaders,
  preflightHeaders,
  appMayUse,
  aliasTaken,
  deviceTokens,
} from "./apiAccess.mjs";
const cookieDevice = (req) =>
  /(?:^|; *)gp_device=([a-f0-9-]{36})(?:;|$)/.exec(
    req.headers.cookie || "",
  )?.[1] || "";
export function councilServer() {
  return {
    name: "gallepulse-local-office",
    configurePreviewServer(server) {
      const test = process.env.GP_TEST_DB;
      const path =
        test === "memory" ? ":memory:" : test || ".local/council.sqlite";
      mkdirSync(".local", { recursive: true });
      const db = new DatabaseSync(path);
      db.exec(
        "CREATE TABLE IF NOT EXISTS catalogue (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL)",
      );
      db.prepare("INSERT OR IGNORE INTO catalogue VALUES(1,?)").run(
        JSON.stringify(seed()),
      );
      const read = db.prepare("SELECT content FROM catalogue WHERE id=1");
      const write = db.prepare("UPDATE catalogue SET content=? WHERE id=1");
      const sql = (query, ...args) => db.prepare(query).all(...args);
      const devices = deviceTokens(sql);
      const html = readFileSync("dist/index.html", "utf8").replace(
        "<head>",
        '<head><meta name="gp-server" content="local">',
      );
      const streams = new Set();
      const heartbeat = setInterval(() => {
        for (const s of streams) s.write(": active\n\n");
      }, 20000);
      server.httpServer.on("close", () => {
        clearInterval(heartbeat);
        db.close();
      });
      function push(data) {
        for (const s of streams)
          s.write("data: " + JSON.stringify(data) + "\n\n");
      }
      const announce = (data) => push(project(data, { stream: true }));
      const catalogue = () => JSON.parse(read.get().content);
      // No await may happen inside. An exception leaves nothing behind.
      function atomic(change) {
        db.exec("BEGIN IMMEDIATE");
        try {
          const result = change();
          db.exec("COMMIT");
          return result;
        } catch (e) {
          db.exec("ROLLBACK");
          throw e;
        }
      }
      server.middlewares.use(async (req, res, next) => {
        if (req.headers.host !== "127.0.0.1:" + req.socket.localPort) {
          res.writeHead(403);
          return res.end("Use the local IPv4 URL.");
        }
        const url = new URL(req.url, "http://127.0.0.1");
        if (!url.pathname.startsWith("/api/")) {
          if (!/^\/(?:index\.html|(?:web|admin)(?:\/.*)?)?$/.test(url.pathname))
            return next();
          res.writeHead(200, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "no-store",
            ...(!cookieDevice(req)
              ? {
                  "Set-Cookie":
                    "gp_device=" +
                    crypto.randomUUID() +
                    "; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax",
                }
              : {}),
          });
          return res.end(html);
        }
        res.setHeader("Cache-Control", "no-store");
        const send = (status, data) => {
          res.writeHead(status, { "Content-Type": "application/json" });
          res.end(JSON.stringify(data));
        };
        const reply = ({ status, body }) => send(status, body);
        const origin = req.headers.origin;
        const self = "http://" + req.headers.host;
        const app = isAppOrigin(origin, self);
        if (app && req.method === "OPTIONS") {
          res.writeHead(204, preflightHeaders(origin));
          return res.end();
        }
        if (origin && origin !== self && !app)
          return send(403, {
            error: "forbidden",
            message: "Local requests only.",
          });
        const route = url.pathname.slice(5);
        if (app) {
          for (const [name, value] of Object.entries(corsHeaders(origin)))
            res.setHeader(name, value);
          if (!appMayUse(route, req.method, req.headers["x-gp-view"]))
            return send(403, {
              error: "forbidden",
              message: "Visitor app access only.",
            });
        }
        const device = await devices.identify(req.headers.authorization);
        if (device === "" && route !== "device")
          return reply(problem("unauthorized", "Register this device again."));
        if (req.method === "POST" && route === "device")
          return send(200, await devices.issue());
        const office = req.headers["x-gp-view"] === "office";
        if (device && (office || route === "commit"))
          return reply(problem("unauthorized", "Unlock the council office."));
        // The website is identified by its cookie. An app or token request never uses one.
        const session = device || (app ? "" : cookieDevice(req));
        const owns = (alias) =>
          !!(
            session &&
            alias &&
            sql(
              "SELECT 1 FROM visitors WHERE alias=? AND device=?",
              alias,
              session,
            ).length
          );
        // Names saved before this server recorded owners, or cleared by a reset, go to the
        // first browser that uses them.
        const adopt = (alias) => {
          if (!device && session && /^[a-z0-9_]{3,20}$/.test(alias ?? ""))
            sql("INSERT OR IGNORE INTO visitors VALUES(?,?)", alias, session);
        };
        if (req.method === "GET" && route === "stream") {
          res.writeHead(200, {
            "Content-Type": "text/event-stream",
            Connection: "keep-alive",
            "Cache-Control": "no-cache, no-transform",
          });
          streams.add(res);
          res.write('data: {"ready":true}\n\n');
          res.on("close", () => streams.delete(res));
          return;
        }
        if (req.method === "GET" && route === "state") {
          if (office) return send(200, project(catalogue(), { office }));
          const alias = req.headers["x-gp-alias"];
          adopt(alias);
          return send(200, visitorState(catalogue(), sql, session, alias));
        }
        if (req.method === "GET" && route === "my")
          return device
            ? send(200, myRecords(catalogue(), sql, device))
            : reply(problem("unauthorized", "Register this device first."));
        if (isVisitorAction(route)) {
          if (req.method !== "POST")
            return reply(problem("invalid", "Send a POST request."));
          try {
            const chunks = [];
            let n = 0;
            for await (const chunk of req) {
              n += chunk.length;
              if (n <= 800000) chunks.push(chunk);
            }
            const text = n <= 800000 ? Buffer.concat(chunks).toString() : "";
            const result = atomic(() =>
              visitorRequest({
                sql,
                route,
                device: session,
                source: device ? "Mobile" : "Web",
                body: visitorBody(route, text),
                old: catalogue(),
                save(data) {
                  const content = JSON.stringify(data);
                  if (Buffer.byteLength(content) > 2850000) return false;
                  write.run(content);
                  return true;
                },
              }),
            );
            if (result.saved) announce(result.saved);
            return reply(result);
          } catch {
            return send(500, {
              error: "server_error",
              message: "Could not save. Try again.",
            });
          }
        }
        if (
          req.method !== "POST" ||
          req.headers["content-type"] !== "application/json"
        )
          return send(400, { error: "Expected JSON." });
        let inTransaction = false;
        try {
          const chunks = [];
          let n = 0;
          for await (const chunk of req) {
            n += chunk.length;
            if (n > 3000000)
              return send(413, { error: "Demo data exceeds 3 MB." });
            chunks.push(chunk);
          }
          const body = JSON.parse(Buffer.concat(chunks).toString());
          if (route === "seen") {
            if (/^\d+\/\d+$/.test(body.viewed)) push({ viewed: body.viewed });
            return send(200, { ok: true });
          }
          db.exec("BEGIN IMMEDIATE");
          inTransaction = true;
          const old = catalogue();
          const abort = (code, error) => {
            db.exec("ROLLBACK");
            inTransaction = false;
            return send(code, { error });
          };
          if (["alias", "enquiry"].includes(route)) {
            if (!session)
              return abort(
                401,
                app
                  ? "Register this device first."
                  : "Allow cookies and reload.",
              );
            if (typeof body.owner !== "string" && body.owner != null)
              return abort(400, "Invalid alias.");
            adopt(body.owner);
            if (aliasTaken(old, sql, route, body.owner, owns))
              return abort(
                403,
                "Choose another visitor name. This one belongs to another device.",
              );
          }
          const result = applyAction(
            old,
            route,
            body,
            req.headers["x-gp-view"],
          );
          if (result.error) return abort(result.code, result.error);
          if (result.duplicate) {
            db.exec("ROLLBACK");
            inTransaction = false;
            return send(200, { ok: true });
          }
          const { data } = result;
          const content = JSON.stringify(data);
          if (Buffer.byteLength(content) > 2850000)
            return abort(
              413,
              "Demo is full. Export the activity log before resetting.",
            );
          write.run(content);
          if (body.reset)
            for (const table of ["visitors", "owners", "requests"])
              sql("DELETE FROM " + table);
          if (session && route === "alias")
            sql(
              "INSERT OR IGNORE INTO visitors VALUES(?,?)",
              body.owner,
              session,
            );
          if (route === "enquiry") ownEnquiry(sql, body.actionId, session);
          db.exec("COMMIT");
          inTransaction = false;
          announce(data);
          return send(200, { ok: true });
        } catch (e) {
          if (inTransaction) db.exec("ROLLBACK");
          return send(400, { error: "Could not process the demo request." });
        }
      });
    },
  };
}
