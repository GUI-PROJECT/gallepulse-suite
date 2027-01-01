// Bookings, SOS and reviews through the API, the office and the client helpers.
// node tests/visitorApi.mjs local    needs npm run build
// node tests/visitorApi.mjs worker   needs npm run build:cloud
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { startBackend } from "./backends.mjs";

const target = process.argv[2];
assert.ok(["local", "worker"].includes(target), "Choose local or worker");
const worker = target === "worker";
const temp = mkdtempSync(path.join(tmpdir(), "gp-visitor-"));
const closing = [];
const app = "capacitor://localhost";
let base, officeKey, staff, browser;

const call = (route, { method, origin = app, token, body, ...h } = {}) =>
  fetch(base + "/api/" + route, {
    method: method || (body === undefined ? "GET" : "POST"),
    headers: {
      ...(origin ? { Origin: origin } : {}),
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      ...h,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
async function expect(code, route, body, options) {
  const r = await call(route, { body, ...options });
  const value = await r.json();
  assert.equal(
    r.status,
    code,
    route + " " + JSON.stringify(body) + " " + JSON.stringify(value),
  );
  if (!options?.origin)
    assert.equal(r.headers.get("access-control-allow-origin"), app);
  return value;
}
const office = () => ({
  origin: base,
  "X-GP-View": "office",
  ...(staff ? { Cookie: staff } : {}),
});
const records = () => expect(200, "state", undefined, office());
async function edit(change) {
  const data = await records();
  change(data);
  await expect(
    200,
    "commit",
    {
      data,
      staff: 0,
      actionId: crypto.randomUUID(),
      generation: data.generation,
      revision: data.revision,
    },
    office(),
  );
}
const event = (data, id) => data.listings.find((p) => p.id === id);

// Collect revision notices the way a client does: WebSocket in the cloud, SSE locally.
async function listen() {
  const seen = [];
  if (worker) {
    const ws = new WebSocket(base.replace("http", "ws") + "/api/stream", {
      headers: { Origin: app },
    });
    ws.onmessage = (e) => seen.push(Number(e.data));
    await new Promise((ok, no) => {
      ws.onopen = ok;
      ws.onerror = no;
    });
    closing.push(() => ws.close());
  } else {
    const stop = new AbortController();
    const r = await fetch(base + "/api/stream", {
      headers: { Origin: app },
      signal: stop.signal,
    });
    closing.push(() => stop.abort());
    (async () => {
      let text = "";
      for await (const chunk of r.body.pipeThrough(new TextDecoderStream())) {
        text += chunk;
        const parts = text.split("\n\n");
        text = parts.pop();
        for (const part of parts)
          if (part.startsWith("data: "))
            seen.push(JSON.parse(part.slice(6)).revision);
      }
    })().catch(() => {});
  }
  return async (action) => {
    const before = (await records()).revision;
    const value = await action();
    for (let i = 0; i < 60 && !seen.includes(before + 1); i++)
      await new Promise((r) => setTimeout(r, 50));
    assert.ok(seen.includes(before + 1), "revision broadcast");
    return value;
  };
}

async function checkApi() {
  const device = async () =>
    (await expect(200, "device", undefined, { method: "POST" })).token;
  const [a, b, c] = [await device(), await device(), await device()];
  const as = (token, alias) => ({
    token,
    ...(alias ? { "X-GP-Alias": alias } : {}),
  });
  for (const [token, owner] of [
    [a, "guest_a"],
    [b, "guest_b"],
  ])
    await expect(
      200,
      "alias",
      { owner, generation: 0, actionId: crypto.randomUUID() },
      { token },
    );
  const live = await listen();
  const walk = { eventId: "rampart-walk", slot: "16:25" };
  const good = {
    bookings: walk,
    sos: { spot: 1, notes: "Help" },
    reviews: { place: "galle-lighthouse", stars: 4, comment: "Lovely view" },
  };
  for (const [route, body] of Object.entries(good)) {
    const pre = await call(route, { method: "OPTIONS" });
    assert.equal(pre.status, 204);
    await expect(401, route, body);
    await expect(401, route, body, { token: "0".repeat(64) });
    const evil = await call(route, {
      body,
      token: a,
      origin: "https://evil.example",
    });
    assert.equal(evil.status, 403);
    await expect(403, route, body, { token: a, "X-GP-View": "office" });
  }
  assert.equal((await records()).tickets.length, 3, "nothing was saved");

  // Bookings
  const ticket = await live(() =>
    expect(201, "bookings", { ...walk, quantity: 2 }, as(a, "guest_a")),
  );
  const { issuedAt, validFrom, expiresAt, ...rest } = ticket;
  assert.deepEqual(rest, {
    id: "T-1004",
    eventId: "rampart-walk",
    slot: "16:25",
    holder: "guest_a",
    quantity: 2,
    status: "active",
    name: "Rampart Walk",
    venue: "Fort Ramparts",
    date: "2026-12-29",
  });
  assert.ok(issuedAt <= validFrom && validFrom < expiresAt);
  const mine = async (token, alias) =>
    (await expect(200, "state", undefined, as(token, alias))).tickets;
  assert.deepEqual(await mine(a, "guest_a"), [ticket]);
  assert.deepEqual(await mine(b, "guest_a"), []);
  await expect(403, "bookings", walk, as(c));
  await expect(403, "bookings", walk, as(b, "guest_a"));
  await expect(403, "bookings", { ...walk, owner: "guest_a" }, as(b));
  await expect(
    422,
    "bookings",
    {
      eventId: "flag-rock-jumpers",
      slot: "16:30",
    },
    as(a),
  );
  await expect(
    409,
    "bookings",
    {
      eventId: "morning-tea-walk",
      slot: "08:00",
    },
    as(a),
  ); // completed on the demo clock
  await expect(422, "bookings", { ...walk, slot: "09:00" }, as(a));
  await expect(404, "bookings", { eventId: "nope", slot: "16:25" }, as(a));
  await expect(
    404,
    "bookings",
    {
      eventId: "galle-lighthouse",
      slot: "16:25",
    },
    as(a),
  );
  for (const quantity of [0, -1, 1.5, "2", null])
    await expect(422, "bookings", { ...walk, quantity }, as(a));
  // 20 seats, 2 seeded and 2 just booked.
  await expect(409, "bookings", { ...walk, quantity: 17 }, as(a));
  const [x, y] = await Promise.all(
    [a, b].map((token) =>
      call("bookings", { token, body: { ...walk, quantity: 16 } }),
    ),
  );
  assert.deepEqual([x.status, y.status].sort(), [201, 409], "no overselling");
  await expect(409, "bookings", walk, as(a));
  const once = {
    eventId: "courtyard-cooking-class",
    slot: "17:00",
    actionId: crypto.randomUUID(),
  };
  await expect(201, "bookings", once, as(a));
  await expect(200, "bookings", once, as(a));
  assert.equal(
    (await records()).tickets.filter(
      (t) => t.holder === "guest_a" && t.eventId === once.eventId,
    ).length,
    1,
    "a retry does not book twice",
  );
  for (const [status, code] of [
    ["suspended", 409],
    ["cancelled", 409],
    ["hidden", 404],
  ]) {
    await edit((d) => (event(d, "fort-makers-market").status = status));
    await expect(
      code,
      "bookings",
      {
        eventId: "fort-makers-market",
        slot: "18:00",
      },
      as(a),
    );
  }
  await edit((d) => (event(d, "fort-makers-market").status = "published"));
  await expect(
    409,
    "bookings",
    { ...once, actionId: crypto.randomUUID(), generation: 99 },
    as(a),
  );
  console.log(target, "bookings passed");

  // SOS
  const alert = await live(() =>
    expect(
      201,
      "sos",
      {
        spot: 1,
        notes: " Strong\u0000 current\n\u202e " + "ශ්‍රී",
        coords: [6.009, 80.248],
        status: "resolved",
        source: "Fake",
      },
      as(c),
    ),
  );
  assert.ok(Math.abs(Date.now() - alert.started) < 60000);
  assert.deepEqual(
    { ...alert, started: 0 },
    {
      id: "S-101",
      spot: 1,
      source: "Mobile",
      status: "sent",
      started: 0,
      visitorNote: alert.visitorNote,
      coords: [6.009, 80.248],
    },
  );
  assert.match(alert.visitorNote, /^Strong\s+current\s+ශ්‍රී$/);
  assert.deepEqual((await records()).alerts[0], alert);
  assert.deepEqual(
    (await expect(200, "state", undefined, as(c))).alerts,
    [],
    "alerts stay private",
  );
  const long = await expect(
    201,
    "sos",
    { spot: 0, notes: "a".repeat(5000), generation: 99 },
    as(b, "not_mine"),
  );
  assert.equal(long.visitorNote.length, 300);
  for (const bad of [
    {},
    { spot: 3 },
    { spot: "1" },
    { spot: 1, notes: 5 },
    { spot: 1, coords: [91, 80] },
    { spot: 1, coords: ["6", "80"] },
    { spot: 1, coords: { lat: 6, lng: 80 } },
  ])
    await expect(422, "sos", bad, as(a));
  console.log(target, "SOS passed");

  // Reviews
  const review = await live(() =>
    expect(201, "reviews", good.reviews, as(a, "guest_a")),
  );
  assert.deepEqual(review, {
    ...good.reviews,
    id: review.id,
    status: "pending",
    author: "guest_a",
  });
  const publicReviews = async () =>
    (await expect(200, "state", undefined, as(b))).reviews;
  assert.ok(!(await publicReviews()).some((r) => r.id === review.id));
  await edit(
    (d) => (d.reviews.find((r) => r.id === review.id).status = "approved"),
  );
  const shown = (await publicReviews()).find((r) => r.id === review.id);
  assert.equal(shown.comment, "Lovely view");
  assert.ok(!("author" in shown), "visitor names stay private");
  const unnamed = await expect(201, "reviews", good.reviews, as(c));
  assert.ok(!("author" in unnamed));
  await expect(403, "reviews", { ...good.reviews, owner: "guest_a" }, as(b));
  for (const stars of [0, 6, 4.5, "5", null])
    await expect(422, "reviews", { ...good.reviews, stars }, as(a));
  for (const comment of ["", " \n ", "a".repeat(501), 7, null])
    await expect(422, "reviews", { ...good.reviews, comment }, as(a));
  await expect(404, "reviews", { ...good.reviews, place: "nope" }, as(a));
  await edit((d) => (event(d, "lamp-house").status = "hidden"));
  await expect(404, "reviews", { ...good.reviews, place: "lamp-house" }, as(a));
  for (const route of Object.keys(good)) {
    const r = await call(route, { body: null, token: a });
    assert.ok([404, 422].includes(r.status), route + " empty " + r.status);
  }
  console.log(target, "reviews passed");

  // Website cookie session
  const page = await fetch(base + "/web");
  const cookie = page.headers.get("set-cookie").split(";")[0];
  const web = { origin: base, Cookie: cookie, "X-GP-Alias": "guest_web" };
  await expect(401, "sos", good.sos, { origin: base });
  await expect(401, "sos", good.sos, { Cookie: cookie });
  await expect(403, "bookings", { ...once, actionId: undefined }, web);
  await expect(
    200,
    "alias",
    { owner: "guest_web", generation: 0, actionId: crypto.randomUUID() },
    web,
  );
  const booked = await expect(
    201,
    "bookings",
    { ...once, actionId: undefined },
    web,
  );
  assert.equal(booked.holder, "guest_web");
  assert.equal((await expect(201, "sos", good.sos, web)).source, "Web");
  await expect(201, "reviews", good.reviews, web);
  console.log(target, "website cookie session passed");
}

// The office shows the exact position and keeps the visitor's words after closing.
async function checkRescue(admin, click, alert) {
  const older = { spot: 0, source: "Mobile", status: "sent" };
  await edit((d) =>
    d.alerts.push(
      { ...older, id: "S-OLD", started: Date.now(), note: "Older record" },
      {
        ...older,
        id: "S-FAR",
        started: Date.now(),
        visitorNote: "Far away",
        coords: [6.9271, 79.8612],
      },
    ),
  );
  const card = (id) =>
    admin.locator("section.box").filter({
      has: admin.getByRole("heading", { name: new RegExp("^" + id + " ·") }),
    });
  const exact = card(alert.id);
  await exact.getByText("Visitor note · Client helper SOS").waitFor();
  await exact.locator(".pin.gps").waitFor();
  assert.match(
    await exact.locator(".geoInfo").innerText(),
    /Jungle Beach · GPS[\s\S]*6\.0131, 80\.2402/,
  );
  const far = card("S-FAR");
  await far.getByText(/6\.9271, 79\.8612 · Outside this map/).waitFor();
  const old = card("S-OLD");
  for (const zone of [far, old]) {
    await zone.locator(".pin").waitFor();
    assert.equal(await zone.locator(".pin.gps").count(), 0);
    assert.match(
      await zone.locator(".geoInfo").innerText(),
      /6\.0237039, 80\.2175489/,
    );
  }
  if (process.env.GP_SHOT)
    await exact.screenshot({ path: process.env.GP_SHOT + target + ".png" });
  for (const [row, id, words] of [
    [exact, alert.id, "Client helper SOS"],
    [old, "S-OLD", "Older record"],
  ]) {
    await click(row, "Acknowledge");
    await click(row, "Dispatch");
    await row.getByLabel("Closing note").fill("Closed by office");
    await click(row, "Resolve");
    await row.getByText(/Closing note · Closed by office/).waitFor();
    await row.getByText("Visitor note · " + words).waitFor();
    const saved = (await records()).alerts.find((a) => a.id === id);
    assert.equal(saved.status, "resolved");
    assert.equal(saved.note, "Closed by office");
    assert.equal(saved.visitorNote, words);
  }
  // The operations map keeps a GPS pin separate from nearby listings.
  await expect(
    201,
    "sos",
    { spot: 1, coords: [6.0082, 80.2444] },
    {
      origin: base,
      Cookie: "__Host-gp_device=rescue; gp_device=" + crypto.randomUUID(),
    },
  );
  await click(admin.locator("aside"), "Operations map");
  await admin.locator(".opsMap .pin.gps").nth(1).waitFor();
  assert.equal(await admin.locator(".opsMap .pin.gps").count(), 2);
  console.log(target, "GPS pins and preserved visitor notes passed");
}

// Drive src/data.js from another origin while the office is open.
async function checkClient() {
  process.env.VITE_API_BASE_URL = base;
  process.env.VITE_API_MODE = worker ? "hosted" : "local";
  const server = await createServer({
    logLevel: "error",
    cacheDir: path.join(temp, "vite"),
    server: {
      host: "127.0.0.1",
      port: worker ? 5196 : 5195,
      strictPort: true,
      watch: { ignored: () => true },
      hmr: false,
    },
  });
  await server.listen();
  closing.push(() => server.close());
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
  const admin = await open(base + "/admin");
  if (worker) {
    await admin.locator(".keyGate input").fill(officeKey);
    await click(admin, "Unlock office");
  }
  await click(admin, "Sign in");
  // The button name includes the number of open alerts.
  await admin
    .locator("aside")
    .getByRole("button", { name: /^SOS queue/ })
    .click();
  const phone = await open(
    "http://127.0.0.1:" + server.config.server.port + "/web",
  );
  await click(phone, "Sign in / Sign up");
  await click(phone, "New visitor? Sign up");
  await phone.fill("[name=alias]", "phone_guest");
  await phone.fill("[name=pin]", "3681");
  await click(phone, "Create account");
  await phone.getByText("Welcome, phone_guest").waitFor();
  const result = await phone.evaluate(async () => {
    const data = await import("/src/data.js");
    const ticket = await data.bookEvent({
      eventId: "courtyard-cooking-class",
      slot: "17:00",
    });
    const alert = await data.sendSos({
      spot: 2,
      notes: "Client helper SOS",
      coords: [6.0131, 80.2402],
    });
    const review = await data.submitReview({
      place: "galle-fort",
      stars: 5,
      comment: "Client helper review",
    });
    const error = await data
      .bookEvent({ eventId: "flag-rock-jumpers", slot: "16:30" })
      .catch((e) => e.message);
    return { ticket, alert, review, error };
  });
  assert.equal(result.ticket.holder, "phone_guest");
  assert.equal(result.alert.source, "Mobile");
  assert.equal(result.review.author, "phone_guest");
  assert.match(result.error, /spectators/);
  await phone.getByText(new RegExp(result.ticket.id)).waitFor();
  await checkRescue(admin, click, result.alert);
  await click(admin.locator("aside"), "Reviews");
  await admin.getByText("Client helper review").waitFor();
  assert.deepEqual(errors, []);
  console.log(target, "client helpers and live office view passed");
}

try {
  ({ base, officeKey } = await startBackend(
    target,
    worker ? 8791 : 5183,
    temp,
    closing,
  ));
  if (worker) {
    const r = await fetch(base + "/api/login", {
      method: "POST",
      headers: { Origin: base },
      body: officeKey,
    });
    staff = r.headers.get("set-cookie").split(";")[0];
  }
  await checkApi();
  browser = await chromium.launch({ channel: "chrome" });
  await checkClient();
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
