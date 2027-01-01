// Mobile app access: CORS, bearer tokens and a cross-origin client build, plus website and office regressions.
// node tests/access.mjs local    councilServer.mjs, needs npm run build
// node tests/access.mjs worker   worker.mjs in the Workers runtime, needs npm run build:cloud
import { chromium } from "playwright";
import { build, preview } from "vite";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";

const target = process.argv[2];
assert.ok(["local", "worker"].includes(target), "Choose local or worker");
const worker = target === "worker";
const temp = mkdtempSync(path.join(tmpdir(), "gp-access-"));
const closing = [];
const officeKey = randomBytes(32).toString("hex");
const base = worker ? "http://localhost:8790" : "http://127.0.0.1:5182";
const app = "https://localhost";

async function startWorker() {
  const child = spawn(
    "npx --yes wrangler@4.173.1 dev --ip 127.0.0.1 --port 8790 --inspector-port 0 --show-interactive-dev-session=false " +
      `--var OFFICE_KEY:${officeKey} --persist-to "${path.join(temp, "state")}"`,
    {
      shell: true,
      detached: process.platform !== "win32",
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
    },
  );
  let log = "";
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (log += d));
  closing.push(() => {
    try {
      if (process.platform === "win32")
        execFileSync("taskkill", ["/pid", child.pid, "/T", "/F"], {
          stdio: "ignore",
        });
      else process.kill(-child.pid);
    } catch {}
  });
  for (let i = 0; i < 160; i++) {
    if (child.exitCode !== null) break;
    const ready = await fetch(base + "/api/state").then(
      (r) => r.ok,
      () => false,
    );
    if (ready) return;
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error("Worker did not start\n" + log);
}
async function startLocal() {
  process.env.GP_TEST_DB = "memory";
  const server = await preview({
    configFile: "backend.config.mjs",
    preview: { port: 5182, strictPort: true },
  });
  closing.push(() => {
    server.httpServer.closeAllConnections();
    return server.close();
  });
}
// A client built the way the mobile app is, on its own origin.
async function startApp() {
  process.env.VITE_API_BASE_URL = base;
  process.env.VITE_API_MODE = worker ? "hosted" : "local";
  const outDir = path.join(temp, "app");
  await build({ logLevel: "error", build: { outDir, emptyOutDir: true } });
  const server = await preview({
    logLevel: "error",
    build: { outDir },
    preview: {
      host: "127.0.0.1",
      port: worker ? 5192 : 5191,
      strictPort: true,
    },
  });
  closing.push(() => {
    server.httpServer.closeAllConnections();
    return server.close();
  });
  return "http://127.0.0.1:" + server.httpServer.address().port;
}

const call = (
  route,
  { method = "GET", origin = app, token, body, ...h } = {},
) =>
  fetch(base + "/api/" + route, {
    method,
    redirect: "manual",
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...h,
    },
    body: body && JSON.stringify(body),
  });
const act = (fields) => ({ generation: 0, actionId: randomUUID(), ...fields });
const cors = (r) => r.headers.get("access-control-allow-origin");
const status = async (promise, code, label = "Response status") => {
  const r = await promise;
  assert.equal(r.status, code, label);
  return r;
};

async function checkCors() {
  for (const origin of [
    "https://localhost",
    "http://localhost",
    "capacitor://localhost",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
  ]) {
    const pre = await status(
      call("alias", {
        method: "OPTIONS",
        origin,
        "Access-Control-Request-Method": "POST",
        "Access-Control-Request-Headers": "authorization,content-type",
      }),
      204,
      origin,
    );
    assert.equal(cors(pre), origin);
    assert.match(pre.headers.get("vary"), /Origin/i);
    assert.match(
      pre.headers.get("access-control-allow-headers"),
      /Authorization.*X-GP-View.*X-GP-Alias/i,
    );
    const state = await status(call("state", { origin }), 200, origin);
    assert.equal(cors(state), origin);
    assert.equal(state.headers.get("access-control-allow-credentials"), null);
  }
  for (const origin of [
    "https://evil.example",
    "https://localhost.evil.example",
    "http://localhost:5173.evil.example",
    "capacitor://evil",
    "null",
  ]) {
    for (const [route, method] of [
      ["alias", "OPTIONS"],
      ["device", "POST"],
      ["alias", "POST"],
    ]) {
      const r = await status(call(route, { method, origin }), 403, origin);
      assert.equal(cors(r), null);
    }
    assert.equal(cors(await call("state", { origin })), null);
  }
  const same = await status(call("state", { origin: base }), 200);
  assert.equal(cors(same), null);
  console.log(target, "CORS origins, preflight and rejections passed");
}

async function checkTokens() {
  const issue = async () =>
    (await status(call("device", { method: "POST" }), 200)).json();
  const [{ token: a, expires }, { token: b }] = [await issue(), await issue()];
  assert.match(a, /^[a-f0-9]{64}$/);
  assert.notEqual(a, b);
  assert.ok(expires > Date.now() + 86400000 * 300);
  const post = (route, body, token, more) =>
    call(route, { method: "POST", token, body: act(body), ...more });
  const item = {
    name: "App guest",
    email: "guest@example.com",
    subject: "Hours",
    message: "Token test message from the app",
  };
  await status(post("alias", { owner: "app_guest" }), 401, "no token");
  await status(post("enquiry", { item, owner: "" }), 401, "no token");
  const bad = await post("alias", { owner: "app_guest" }, "0".repeat(64));
  assert.equal(bad.status, 401);
  assert.equal(cors(bad), app, "errors stay readable by the app");
  await status(call("state", { token: "junk" }), 401);
  await status(post("alias", { owner: "app_guest" }, a), 200);
  await status(post("alias", { owner: "app_guest" }, a), 200, "sign in again");
  await status(post("alias", { owner: "app_guest" }, b), 403, "other device");
  await status(post("enquiry", { item, owner: "app_guest" }, b), 403);
  await status(post("enquiry", { item, owner: "app_guest" }, a), 200);
  const inbox = async (token, origin = app) =>
    (
      await (
        await call("state", { token, origin, "X-GP-Alias": "app_guest" })
      ).json()
    ).inbox;
  assert.equal((await inbox(a))[0].message, item.message);
  assert.equal((await inbox(b)).length, 0, "no access to another inbox");
  assert.equal((await inbox()).length, 0, "no token, no inbox");
  // App origins never reach staff routes, even with a valid token.
  const office = { "X-GP-View": "office" };
  await status(call("state", { token: a, ...office }), 403);
  await status(post("commit", { staff: 0 }, a, office), 403);
  await status(call("login", { method: "POST", token: a }), 403);
  await status(call("photos", { token: a }), 403);
  await status(call("photos", { method: "POST", token: a }), 403);
  console.log(target, "token issue, ownership and staff isolation passed");
}

// Website cookies, office session, photos and sockets in the Workers runtime.
async function checkWorkerCookies(browser) {
  const page = await fetch(base + "/web");
  assert.match(await page.text(), /name="gp-server" content="hosted"/);
  const setCookie = page.headers.get("set-cookie");
  assert.match(setCookie, /^__Host-gp_device=.*HttpOnly; Secure; SameSite=Lax/);
  const device = setCookie.split(";")[0];
  const web = (route, more) => call(route, { origin: base, ...more });
  const claim = (origin) =>
    call("alias", {
      method: "POST",
      origin,
      Cookie: device,
      body: act({ owner: "web_guest" }),
    });
  await status(claim(app), 401, "cookies are ignored for app origins");
  await status(claim(base), 200);
  await status(claim(""), 403, "writes need an Origin");
  await status(
    web("alias", { method: "POST", body: act({ owner: "nobody" }) }),
    401,
  );
  await status(call("device", { method: "POST", origin: "" }), 403);

  const office = { "X-GP-View": "office" };
  await status(web("state", office), 401);
  const login = (origin, key) =>
    fetch(base + "/api/login", {
      method: "POST",
      headers: { Origin: origin },
      body: key,
    });
  await status(login(base, "0".repeat(64)), 403);
  await status(login(app, officeKey), 403);
  const signedIn = await status(login(base, officeKey), 200);
  const staff = signedIn.headers.get("set-cookie").split(";")[0];
  await status(call("state", { Cookie: staff, ...office }), 403, "app + staff");
  const readOffice = async () =>
    (await status(web("state", { Cookie: staff, ...office }), 200)).json();

  const p = await browser.newPage();
  const webp = Buffer.from(
    await p.evaluate(() => {
      const c = document.createElement("canvas");
      c.width = c.height = 40;
      c.getContext("2d").fillRect(0, 0, 20, 40);
      return c.toDataURL("image/webp", 0.9).split(",")[1];
    }),
    "base64",
  );
  await p.close();
  const upload = await fetch(base + "/api/photos", {
    method: "POST",
    headers: { Origin: base, Cookie: staff, "Content-Type": "image/webp" },
    body: webp,
  });
  assert.equal(upload.status, 200);
  const { id } = await upload.json();
  const policy = (r) => r.headers.get("cross-origin-resource-policy");
  await status(call("photos/" + id), 404, "draft photo stays private");
  const draft = await status(web("photos/" + id, { Cookie: staff }), 200);
  assert.equal(policy(draft), "same-origin");

  const socket = new WebSocket(base.replace("http", "ws") + "/api/stream", {
    headers: { Origin: "capacitor://localhost" },
  });
  const notices = [];
  socket.onmessage = (e) => notices.push(e.data);
  await new Promise((ok, no) => {
    socket.onopen = ok;
    socket.onerror = no;
  });
  const data = await readOffice();
  const row = data.listings.find((v) => v.id === "galle-lighthouse");
  Object.assign(row, { img: id, other: id, images: [id] });
  const commit = await web("commit", {
    method: "POST",
    Cookie: staff,
    ...office,
    body: act({ revision: data.revision, staff: 0, data }),
  });
  assert.equal(commit.status, 200, await commit.text());
  const after = String((await readOffice()).revision);
  for (let i = 0; i < 40 && !notices.includes(after); i++)
    await new Promise((r) => setTimeout(r, 50));
  assert.deepEqual([notices[0], notices.at(-1)], ["ready", after]);
  socket.close();
  const refused = new WebSocket(base.replace("http", "ws") + "/api/stream", {
    headers: { Origin: "https://evil.example" },
  });
  assert.equal(
    await new Promise((r) => {
      refused.onopen = () => r("open");
      refused.onerror = () => r("refused");
    }),
    "refused",
  );
  const shown = await status(call("photos/" + id), 200);
  assert.equal(policy(shown), "cross-origin");
  assert.equal(cors(shown), app);
  assert.deepEqual(Buffer.from(await shown.arrayBuffer()), webp);
  await status(web("logout", { method: "POST", Cookie: staff }), 200);
  await status(web("state", { Cookie: staff, ...office }), 401);
  console.log("worker cookies, office session, photos and sockets passed");
  return id;
}

async function checkBrowsers(browser, appBase, uploaded) {
  const errors = [];
  const open = async (url) => {
    const context = await browser.newContext({ reducedMotion: "reduce" });
    const p = await context.newPage();
    p.setDefaultTimeout(20000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url, { waitUntil: "domcontentloaded" });
    return p;
  };
  const click = (p, name) =>
    p.getByRole("button", { name, exact: true }).first().click();
  const [staff, web, phone] = await Promise.all([
    open(base + "/admin"),
    open(base + "/web/place/galle-lighthouse"),
    open(appBase + "/web/place/galle-lighthouse"),
  ]);
  const calls = [];
  for (const [name, p] of Object.entries({ web, phone }))
    p.on("request", (r) => {
      if (r.url().includes("/api/"))
        calls.push([name, r.url(), r.headers().authorization]);
    });
  if (worker) {
    await staff.locator(".keyGate input").fill(officeKey);
    await click(staff, "Unlock office");
  }
  await click(staff, "Sign in");
  if (uploaded)
    await phone.waitForFunction(
      (src) =>
        [...document.images].some(
          (i) => i.src === src && i.naturalWidth === 40,
        ),
      base + "/api/photos/" + uploaded,
    );
  await click(staff, "Edit Galle Lighthouse");
  await staff.getByLabel("Listing name").fill("App sync beacon");
  await click(staff, "Publish");
  await click(staff, "Publish now");
  for (const p of [web, phone])
    await p
      .getByRole("heading", { name: "App sync beacon", exact: true })
      .waitFor();
  for (const [p, alias] of [
    [web, "browser_web"],
    [phone, "browser_app"],
  ]) {
    await click(p, "Sign in / Sign up");
    await click(p, "New visitor? Sign up");
    await p.fill("[name=alias]", alias);
    await p.fill("[name=pin]", "3681");
    await click(p, "Create account");
    await p.getByText("Welcome, " + alias).waitFor();
  }
  await click(staff.locator("aside"), "Tickets");
  await staff.getByLabel("Sample visitor").selectOption("browser_app");
  await click(staff, "Issue ticket");
  await phone.getByText(/T-1004/).waitFor();
  const stored = (p) =>
    p.evaluate(() => localStorage.getItem("gp.device.token"));
  assert.match(await stored(phone), /^[a-f0-9]{64}$/);
  assert.equal(await stored(web), null);
  assert.ok(calls.some(([name, , auth]) => name === "phone" && auth));
  for (const [name, url, auth] of calls) {
    assert.ok(url.startsWith(base + "/api/"), url);
    if (name === "web") assert.equal(auth, undefined);
  }
  // A lost server-side token recovers without user action.
  await phone.evaluate(() =>
    localStorage.setItem("gp.device.token", "0".repeat(64)),
  );
  await phone.reload({ waitUntil: "domcontentloaded" });
  await phone
    .getByRole("heading", { name: "App sync beacon", exact: true })
    .waitFor();
  assert.notEqual(await stored(phone), "0".repeat(64));
  assert.deepEqual(errors, []);
  console.log(target, "office, website and cross-origin app client passed");
}

let browser;
try {
  await (worker ? startWorker() : startLocal());
  browser = await chromium.launch({ channel: "chrome" });
  await checkCors();
  await checkTokens();
  const uploaded = worker && (await checkWorkerCookies(browser));
  await checkBrowsers(browser, await startApp(), uploaded);
} finally {
  await browser?.close();
  for (const close of closing.reverse()) await close();
  rmSync(temp, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 250,
  });
}
