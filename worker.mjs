import { DurableObject } from "cloudflare:workers";
import { seed, project, applyAction } from "./councilRules.mjs";

// Each browser receives a separate, random Durable Object ID. No global writable
// council dataset or local SQLite file is made available at the public address.
const cookieName = "__Host-gp_demo";
const lifetime = 86400;
const json = (value, status = 200) =>
  Response.json(value, { status, headers: { "Cache-Control": "no-store" } });
export class CouncilDemo extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.db = ctx.storage.sql;
    this.db.exec(
      "CREATE TABLE IF NOT EXISTS demo(id INTEGER PRIMARY KEY, content TEXT NOT NULL)",
    );
  }
  async alarm() {
    await this.ctx.storage.deleteAll();
  }
  async fetch(request) {
    const route = new URL(request.url).pathname.slice(5);
    const view = request.headers.get("x-gp-view");
    const read = () => {
      const stored = this.db
        .exec("SELECT content FROM demo WHERE id=1")
        .toArray()[0];
      return stored ? JSON.parse(stored.content) : seed();
    };
    if (route === "state" && request.method === "GET")
      return json(project(read(), view, request.headers.get("x-gp-alias")));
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
      const result = applyAction(read(), route, JSON.parse(text), view);
      if (result.error) return json({ error: result.error }, result.code);
      if (!result.duplicate) {
        const content = JSON.stringify(result.data);
        if (new TextEncoder().encode(content).length > 720000)
          return json(
            { error: "Reset the sample catalogue to free space." },
            413,
          );
        this.db.exec("INSERT OR REPLACE INTO demo VALUES(1,?)", content);
        await this.ctx.storage.setAlarm(Date.now() + lifetime * 1000);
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
    const token = request.headers
      .get("Cookie")
      ?.split(/;\s*/)
      .find((c) => c.startsWith(cookieName + "="))
      ?.slice(cookieName.length + 1);
    let id;
    if (token)
      try {
        id = env.DEMOS.idFromString(token);
      } catch {}
    if (url.pathname.startsWith("/api/")) {
      if (!id)
        return json({ error: "Allow cookies and reload the demo." }, 401);
      if (
        request.method !== "GET" &&
        request.headers.get("Origin") !== url.origin
      )
        return json({ error: "Same-origin requests only." }, 403);
      return env.DEMOS.get(id).fetch(request);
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
    id ??= env.DEMOS.newUniqueId();
    return new Response(html, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        "Set-Cookie":
          cookieName +
          "=" +
          id.toString() +
          "; Path=/; Max-Age=" +
          lifetime +
          "; HttpOnly; Secure; SameSite=Lax",
        "X-Robots-Tag": "noindex",
        "Referrer-Policy": "same-origin",
        "X-Frame-Options": "SAMEORIGIN",
      },
    });
  },
};
