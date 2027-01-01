import { isUpload, galleryIds } from "./src/photoRefs.js";
import { DatabaseSync } from "node:sqlite";
import { readFileSync, mkdirSync } from "node:fs";
import { seed, project, applyAction } from "./councilRules.mjs";
export function councilServer() {
  return {
    name: "gallepulse-local-office",
    configurePreviewServer(server) {
      const path =
        process.env.GP_TEST_DB === "memory"
          ? ":memory:"
          : ".local/council.sqlite";
      mkdirSync(".local", { recursive: true });
      const recovery = process.env.GP_RECOVERY;
      if (
        recovery &&
        !/^\.local\/backups\/(office|test)-[0-9]+\.sqlite$/.test(recovery)
      )
        throw Error("Invalid snapshot path.");
      const db = new DatabaseSync(recovery || path, { readOnly: !!recovery });
      if (!recovery) {
        db.exec(
          "CREATE TABLE IF NOT EXISTS catalogue (id INTEGER PRIMARY KEY CHECK(id=1), content TEXT NOT NULL)",
        );
        db.prepare("INSERT OR IGNORE INTO catalogue VALUES(1,?)").run(
          JSON.stringify(seed()),
        );
      }
      const read = db.prepare("SELECT content FROM catalogue WHERE id=1");
      const write = db.prepare("UPDATE catalogue SET content=? WHERE id=1");
      const page = (name) =>
        readFileSync(".cloud/" + name + ".html", "utf8").replace(
          "<head>",
          '<head><meta name="gp-server" content="local">',
        );
      const web = page("index"),
        admin = page("office");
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
          });
          return res.end(url.pathname.startsWith("/admin") ? admin : web);
        }
        res.setHeader("Cache-Control", "no-store");
        const send = (status, data) => {
          res.writeHead(status, { "Content-Type": "application/json" });
          res.end(JSON.stringify(data));
        };
        if (
          req.headers.origin &&
          req.headers.origin !== "http://" + req.headers.host
        )
          return send(403, { error: "Local requests only." });
        const route = url.pathname.slice(5);
        if (recovery) {
          if (req.method !== "GET")
            return send(403, { error: "Recovery preview is read-only." });
          const id = route.slice(7);
          if (route.startsWith("photos/") && isUpload(id)) {
            const visible = JSON.parse(read.get().content).listings.some(
              (p) =>
                ["published", "suspended"].includes(p.status) &&
                galleryIds(p).includes(id),
            );
            const row =
              visible &&
              db.prepare("SELECT body FROM pictures WHERE id=?").get(id);
            if (!row) return send(404, { error: "Image unavailable." });
            res.writeHead(200, {
              "Content-Type": "image/webp",
              "X-Content-Type-Options": "nosniff",
            });
            return res.end(row.body);
          }
        }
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
          const data = JSON.parse(read.get().content);
          project(data, req.headers["x-gp-view"], req.headers["x-gp-alias"]);
          return send(200, data);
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
          const old = JSON.parse(read.get().content);
          const abort = (code, error) => {
            db.exec("ROLLBACK");
            inTransaction = false;
            return send(code, { error });
          };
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
          db.exec("COMMIT");
          inTransaction = false;
          push({ generation: data.generation, revision: data.revision });
          return send(200, { ok: true });
        } catch (e) {
          if (inTransaction) db.exec("ROLLBACK");
          return send(400, { error: "Could not process the demo request." });
        }
      });
    },
  };
}
