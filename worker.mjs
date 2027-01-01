import { photosRequest } from "./photoStore.mjs";
import { DurableObject } from "cloudflare:workers";
import { seed, project, applyAction } from "./councilRules.mjs";

const cookie = (name, value, age) =>
  name +
  "=" +
  value +
  "; Path=/; Max-Age=" +
  age +
  "; HttpOnly; Secure; SameSite=Lax";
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
    const route = new URL(request.url).pathname.slice(5);
    const view = request.headers.get("x-gp-view");
    const device = token(request, visitorCookie);
    const staff = token(request, staffCookie);
    const sql = (...args) => this.db.exec(...args).toArray();
    sql(
      "CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,expires INTEGER)",
    );
    sql(
      "CREATE TABLE IF NOT EXISTS visitors(alias TEXT PRIMARY KEY,device TEXT)",
    );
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
    sql(
      "CREATE TABLE IF NOT EXISTS staff_access(token TEXT PRIMARY KEY,actor INTEGER,expires INTEGER,version TEXT)",
    );
    const keys = [
      this.env.ADMIN_KEY?.trim() || this.env.OFFICE_KEY?.trim(),
      this.env.EDITOR_KEY?.trim(),
    ];
    const bytes = new TextEncoder();
    async function version(index) {
      return Array.from(
        new Uint8Array(
          await crypto.subtle.digest("SHA-256", bytes.encode(keys[index])),
        ),
      ).join(".");
    }
    const time = Date.now();
    if (
      request.method === "POST" &&
      ["login", "alias", "enquiry", "photos"].includes(route)
    ) {
      const key =
        route + ":" + (request.headers.get("CF-Connecting-IP") || "local");
      sql(
        "CREATE TABLE IF NOT EXISTS limits(id TEXT PRIMARY KEY,n INTEGER,untilMs INTEGER)",
      );
      sql("DELETE FROM limits WHERE untilMs<=?", time);
      sql(
        "INSERT INTO limits VALUES(?,1,?) ON CONFLICT(id) DO UPDATE SET n=n+1",
        key,
        time + 60000,
      );
      if (
        sql("SELECT n FROM limits WHERE id=?", key)[0].n >
        { login: 12, alias: 30, enquiry: 20, photos: 120 }[route]
      )
        return json(
          { error: "Too many requests. Try again in one minute." },
          429,
        );
    }
    if (route === "logout" && request.method === "POST") {
      sql("DELETE FROM staff_access WHERE token=?", staff);
      return json({ ok: true }, 200, {
        "Set-Cookie": cookie(staffCookie, "", 0),
      });
    }
    if (route === "login" && request.method === "POST") {
      if (Number(request.headers.get("content-length")) > 256)
        return json({ error: "Invalid key." }, 403);
      const supplied = (await request.text()).trim();
      const valid = (key) =>
        typeof key === "string" && /^[a-f0-9]{64}$/.test(key);
      const actor = valid(supplied)
        ? keys.findIndex(
            (k) =>
              valid(k) &&
              crypto.subtle.timingSafeEqual(
                bytes.encode(k),
                bytes.encode(supplied),
              ),
          )
        : -1;
      if (actor < 0 || keys[0] === keys[1])
        return json({ error: "Invalid staff key." }, 403);
      const session = crypto.randomUUID();
      const fingerprint = await version(actor);
      sql("DELETE FROM staff_access WHERE expires<=? OR token=?", time, staff);
      sql(
        "INSERT INTO staff_access VALUES(?,?,?,?)",
        session,
        actor,
        time + 43200000,
        fingerprint,
      );
      return json({ ok: true }, 200, {
        "Set-Cookie": cookie(staffCookie, session, 43200),
      });
    }
    const session =
      staff &&
      sql(
        "SELECT actor,version FROM staff_access WHERE token=? AND expires>?",
        staff,
        time,
      )[0];
    const signedIn = !!(
      session &&
      keys[session.actor] &&
      session.version === (await version(session.actor))
    );
    const actor = signedIn ? session.actor : null;
    if ((view === "office" || route === "commit") && !signedIn)
      return json({ error: "Unlock the council office." }, 401);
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
        admin: signedIn && read().users[actor]?.role === "Administrator",
        changed: () => {
          for (const ws of this.ctx.getWebSockets()) {
            try {
              ws.send("library");
            } catch {}
          }
        },
        staff: signedIn,
        read,
        json,
      });
    if (route === "state" && request.method === "GET") {
      const alias = request.headers.get("x-gp-alias");
      return json(
        project(read(), view, owns(alias) ? alias : ""),
        200,
        view === "office" ? { "X-GP-Staff": String(actor) } : {},
      );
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
        if (!device) return json({ error: "Allow cookies and reload." }, 401);
        if (typeof body.owner !== "string" && body.owner != null)
          return json({ error: "Invalid alias." }, 400);
        if (
          body.owner &&
          !owns(body.owner) &&
          (route !== "alias" ||
            old.aliases.includes(body.owner) ||
            old.tickets.some((t) => t.holder === body.owner))
        )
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
      if (route === "commit" && String(body.staff) !== String(actor))
        return json({ error: "Sign in with your own staff key." }, 403);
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
        if (new TextEncoder().encode(content).length > 720000)
          return json(
            {
              error:
                "Catalogue size limit reached. Ask the administrator to archive old records.",
            },
            413,
          );
        this.db.exec("INSERT OR REPLACE INTO demo VALUES(1,?)", content);
        if (route === "alias")
          sql("INSERT OR IGNORE INTO visitors VALUES(?,?)", body.owner, device);
        for (const ws of this.ctx.getWebSockets()) {
          try {
            ws.send(String(result.data.revision));
          } catch {}
        }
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
      if (
        (request.method !== "GET" || request.headers.has("Upgrade")) &&
        request.headers.get("Origin") !== url.origin
      )
        return json({ error: "Same-origin requests only." }, 403);
      return env.DEMOS.get(env.DEMOS.idFromName("shared-council-v1")).fetch(
        request,
      );
    }
    if (!/^\/(?:index\.html|(?:admin|web)(?:\/.*)?)?$/.test(url.pathname))
      return env.ASSETS.fetch(request);
    const page = await env.ASSETS.fetch(
      new Request(
        new URL(url.pathname.startsWith("/admin") ? "/office" : "/", url),
        { method: "GET" },
      ),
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
