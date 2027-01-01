import { photosRequest } from "./photoStore.mjs";
import { DurableObject } from "cloudflare:workers";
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

const cookie = (name, value, age) =>
  name +
  "=" +
  value +
  "; Path=/; Max-Age=" +
  age +
  "; HttpOnly; Secure; SameSite=Lax";
// A browser identity is always a UUID, so a cookie can never pose as an app device.
const browserId = (request) =>
  /^[a-f0-9-]{36}$/.exec(token(request, visitorCookie))?.[0] || "";
function token(request, name) {
  return (
    request.headers
      .get("Cookie")
      ?.split(/; */)
      .find((v) => v.startsWith(name + "="))
      ?.slice(name.length + 1) || ""
  );
}
const staffCookie = "__Host-gp_staff",
  visitorCookie = "__Host-gp_device";
const json = (value, status = 200, headers = {}) =>
  Response.json(value, {
    status,
    headers: { "Cache-Control": "no-store", ...headers },
  });
export class CouncilDemo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS demo(id INTEGER PRIMARY KEY, content TEXT NOT NULL)",
    );
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS pictures(id TEXT PRIMARY KEY, body BLOB NOT NULL)",
    );
  }
  webSocketClose(ws) {
    ws.close(1000, "Closed");
  }
  webSocketError(ws) {
    ws.close(1011, "Reconnect");
  }
  webSocketMessage(ws) {
    ws.close(1008, "Read only");
  }
  // Only legacy, per-browser objects had expiry alarms.
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
  async fetch(request) {
    const url = new URL(request.url);
    const route = url.pathname.slice(5);
    const view = request.headers.get("x-gp-view");
    const app = isAppOrigin(request.headers.get("Origin"), url.origin);
    const sql = (...args) => this.db.exec(...args).toArray();
    sql(
      "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER)",
    );
    const devices = deviceTokens(sql);
    if (app && !appMayUse(route, request.method, view))
      return json(
        { error: "forbidden", message: "Visitor app access only." },
        403,
      );
    const bearer = await devices.identify(request.headers.get("Authorization"));
    const reply = ({ status, body }) => json(body, status);
    if (bearer === "" && route !== "device")
      return reply(problem("unauthorized", "Register this device again."));
    // Cookies identify the website only. An app or token request never uses them.
    const cookies = !app && bearer === null;
    const device = bearer || (cookies ? browserId(request) : "");
    const staff = cookies ? token(request, staffCookie) : "";
    const owns = (alias) =>
      !!(
        device &&
        alias &&
        sql("SELECT 1 FROM visitors WHERE alias=? AND device=?", alias, device)
          .length
      );
    if (
      route === "stream" &&
      request.headers.get("Upgrade")?.toLowerCase() === "websocket"
    ) {
      const [client, server] = Object.values(new WebSocketPair());
      this.ctx.acceptWebSocket(server);
      server.send("ready");
      return new Response(null, { status: 101, webSocket: client });
    }
    if (route === "device" && request.method === "POST")
      return json(await devices.issue());
    if (route === "logout" && request.method === "POST") {
      sql("DELETE FROM sessions WHERE token=?", staff);
      return json({ ok: true }, 200, {
        "Set-Cookie": cookie(staffCookie, "", 0),
      });
    }
    if (route === "login" && request.method === "POST") {
      const supplied = (await request.text()).trim();
      const expected = this.env.OFFICE_KEY?.trim();
      const bytes = new TextEncoder();
      if (
        !expected ||
        !/^[a-f0-9]{64}$/.test(supplied) ||
        expected.length !== 64 ||
        !crypto.subtle.timingSafeEqual(
          bytes.encode(expected),
          bytes.encode(supplied),
        )
      )
        return json({ error: "Invalid office key." }, 403);
      const session = crypto.randomUUID();
      sql("DELETE FROM sessions WHERE expires<=?", Date.now());
      sql(
        "INSERT INTO sessions VALUES(?,?)",
        session,
        Date.now() + 86400000 * 30,
      );
      return json({ ok: true }, 200, {
        "Set-Cookie": cookie(staffCookie, session, 30 * 86400),
      });
    }
    const signedIn =
      !!staff &&
      !!sql(
        "SELECT 1 FROM sessions WHERE token=? AND expires>?",
        staff,
        Date.now(),
      ).length;
    if ((view === "office" || route === "commit") && !signedIn)
      return reply(problem("unauthorized", "Unlock the council office."));
    const read = () => {
      const stored = this.db
        .exec("SELECT content FROM demo WHERE id=1")
        .toArray()[0];
      return stored ? JSON.parse(stored.content) : seed();
    };
    if (route === "photos" || route.startsWith("photos/"))
      return photosRequest({
        request,
        route,
        sql,
        staff: signedIn,
        read,
        json,
      });
    if (route === "state" && request.method === "GET") {
      if (view === "office") return json(project(read(), { office: true }));
      const alias = request.headers.get("x-gp-alias");
      return json(visitorState(read(), sql, device, alias));
    }
    if (route === "my" && request.method === "GET")
      return bearer
        ? json(myRecords(read(), sql, bearer))
        : reply(problem("unauthorized", "Register this device first."));
    const fits = (content) =>
      new TextEncoder().encode(content).length <= 720000;
    const store = (content) =>
      this.db.exec("INSERT OR REPLACE INTO demo VALUES(1,?)", content);
    const announce = (data) => {
      const { revision } = project(data, { stream: true });
      for (const ws of this.ctx.getWebSockets()) {
        try {
          ws.send(String(revision));
        } catch {}
      }
    };
    if (isVisitorAction(route)) {
      if (request.method !== "POST")
        return reply(problem("invalid", "Send a POST request."));
      const text =
        Number(request.headers.get("content-length")) > 800000
          ? ""
          : await request.text();
      try {
        const result = this.ctx.storage.transactionSync(() =>
          visitorRequest({
            sql,
            route,
            device,
            source: bearer ? "Mobile" : "Web",
            body: visitorBody(route, text),
            old: read(),
            save(data) {
              const content = JSON.stringify(data);
              if (!fits(content)) return false;
              store(content);
              return true;
            },
          }),
        );
        if (result.saved) announce(result.saved);
        return reply(result);
      } catch {
        return json(
          { error: "server_error", message: "Could not save. Try again." },
          500,
        );
      }
    }
    if (
      request.method !== "POST" ||
      request.headers.get("content-type") !== "application/json"
    )
      return json({ error: "Unsupported request." }, 400);
    if (Number(request.headers.get("content-length")) > 800000)
      return json(
        { error: "The demo is full. Reset the sample catalogue." },
        413,
      );
    try {
      const text = await request.text();
      if (text.length > 800000)
        return json({ error: "Demo request too large." }, 413);
      const body = JSON.parse(text);
      const old = read();
      if (route === "alias" || route === "enquiry") {
        if (
          route === "enquiry" &&
          body.item &&
          Object.values(body.item).some(
            (v) => typeof v !== "string" || v.length > 500,
          )
        )
          return json(
            { error: "Please keep each field within 500 characters." },
            400,
          );
        if (!device)
          return json(
            {
              error: app
                ? "Register this device first."
                : "Allow cookies and reload.",
            },
            401,
          );
        if (typeof body.owner !== "string" && body.owner != null)
          return json({ error: "Invalid alias." }, 400);
        if (aliasTaken(old, sql, route, body.owner, owns))
          return json(
            {
              error:
                "Choose another visitor name. This one belongs to another browser.",
            },
            403,
          );
        if (
          (old.inbox.length >= 150 && route === "enquiry") ||
          (old.aliases.length >= 500 && route === "alias" && !owns(body.owner))
        )
          return json({ error: "Demo capacity reached." }, 429);
      }
      if (route === "commit" && body.reset)
        return json({ error: "Reset is available in offline mode only." }, 403);
      const result = applyAction(
        old,
        route,
        body,
        view,
        (id) => !!sql("SELECT 1 FROM pictures WHERE id=?", id).length,
      );
      if (result.error) return json({ error: result.error }, result.code);
      if (!result.duplicate) {
        const content = JSON.stringify(result.data);
        if (!fits(content))
          return json(
            { error: "Reset the sample catalogue to free space." },
            413,
          );
        store(content);
        if (route === "alias")
          sql("INSERT OR IGNORE INTO visitors VALUES(?,?)", body.owner, device);
        if (route === "enquiry") ownEnquiry(sql, body.actionId, device);
        announce(result.data);
      }
      return json({ ok: true });
    } catch {
      return json({ error: "Check the submitted demo record." }, 400);
    }
  }
}
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname.startsWith("/api/")) {
      const origin = request.headers.get("Origin");
      const app = isAppOrigin(origin, url.origin);
      if (app && request.method === "OPTIONS")
        return new Response(null, {
          status: 204,
          headers: preflightHeaders(origin),
        });
      if (
        (request.method !== "GET" || request.headers.has("Upgrade")) &&
        origin !== url.origin &&
        !app
      )
        return json(
          { error: "forbidden", message: "Same-origin requests only." },
          403,
        );
      const reply = await env.DEMOS.get(
        env.DEMOS.idFromName("shared-council-v1"),
      ).fetch(request);
      if (!app || reply.webSocket) return reply;
      const shared = new Response(reply.body, reply);
      for (const [name, value] of Object.entries(corsHeaders(origin)))
        shared.headers.set(name, value);
      return shared;
    }
    if (!/^\/(?:index\.html|(?:admin|web)(?:\/.*)?)?$/.test(url.pathname))
      return env.ASSETS.fetch(request);
    const page = await env.ASSETS.fetch(
      new Request(new URL("/", url), { method: "GET" }),
    );
    const html = (await page.text()).replace(
      "<head>",
      '<head><meta name="gp-server" content="hosted">',
    );

    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        ...(!token(request, visitorCookie)
          ? {
              "Set-Cookie": cookie(
                visitorCookie,
                crypto.randomUUID(),
                31536000,
              ),
            }
          : {}),
        "X-Robots-Tag": "noindex",
        "Referrer-Policy": "same-origin",
        "X-Frame-Options": "SAMEORIGIN",
      },
    });
  },
};
