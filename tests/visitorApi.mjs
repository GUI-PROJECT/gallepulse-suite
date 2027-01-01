// One list of API tests for both backends, then the office and the client helpers.
// node tests/visitorApi.mjs local    needs npm run build
// node tests/visitorApi.mjs worker   needs npm run build:cloud
import { chromium } from "playwright";
import { createServer } from "vite";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash, randomUUID } from "node:crypto";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
import { startBackend } from "./backends.mjs";
import { seed } from "../councilRules.mjs";
import { at, checkInTicket } from "../src/office.js";

// Nothing may depend on the time zone of a phone or a server.
process.env.TZ = "America/Los_Angeles";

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

const sha = (token) => createHash("sha256").update(token).digest("hex");
const tokens = [];
async function device() {
  const { token } = await expect(200, "device", undefined, { method: "POST" });
  tokens.push(token);
  return token;
}
const claim = (owner, options) =>
  expect(
    200,
    "alias",
    { owner, generation: 0, actionId: randomUUID() },
    options,
  );
// A browser that has opened the website. It sends the cookie the server gave it.
async function website() {
  const page = await fetch(base + "/web");
  return {
    origin: base,
    Cookie: page.headers.get("set-cookie").split(";")[0],
  };
}
const my = (token) => expect(200, "my", undefined, { token });
const state = (options) => expect(200, "state", undefined, options);
async function fail(code, error, route, body, options) {
  const reply = await expect(code, route, body, options);
  assert.equal(reply.error, error, JSON.stringify(reply));
  assert.equal(typeof reply.message, "string");
  return reply;
}
const order = (fields) => ({
  requestId: randomUUID(),
  eventId: "rampart-walk",
  date: "2026-12-29",
  slot: "16:25",
  quantity: 1,
  name: "Nimal Perera",
  ...fields,
});
const opinion = (fields) => ({
  requestId: randomUUID(),
  placeId: "galle-lighthouse",
  stars: 4,
  comment: "Lovely view",
  ...fields,
});
const help = (fields) => ({
  requestId: randomUUID(),
  lat: 6.009,
  lng: 80.248,
  accuracy: 12.4,
  ...fields,
});
const setSeats = (id, capacity) =>
  edit((d) => (event(d, id).capacity = capacity));
const clock = (time) => edit((d) => (d.demoAnchorMs = at("2026-12-29", time)));
const alertOf = async (id) => (await records()).alerts.find((a) => a.id === id);

// Every raw message a visitor connection receives: WebSocket in the cloud, SSE locally.
async function listen() {
  const raw = [];
  if (worker) {
    const ws = new WebSocket(base.replace("http", "ws") + "/api/stream", {
      headers: { Origin: app },
    });
    ws.onmessage = (e) => raw.push(e.data);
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
        raw.push(...parts.filter((p) => p.startsWith("data: ")));
      }
    })().catch(() => {});
  }
  const revision = (m) =>
    worker ? Number(m) : JSON.parse(m.slice(6)).revision;
  return {
    raw,
    async live(action) {
      const before = (await records()).revision;
      const value = await action();
      for (
        let i = 0;
        i < 60 && !raw.some((m) => revision(m) === before + 1);
        i++
      )
        await new Promise((r) => setTimeout(r, 50));
      assert.ok(
        raw.some((m) => revision(m) === before + 1),
        "revision broadcast",
      );
      return value;
    },
  };
}

const cases = {
  async "token, origin and method rules"() {
    const token = await device();
    for (const [route, body] of [
      ["bookings", order()],
      ["sos", help()],
      ["sos/S-100/cancel", {}],
      ["reviews", opinion()],
    ]) {
      assert.equal((await call(route, { method: "OPTIONS" })).status, 204);
      await fail(401, "unauthorized", route, body);
      await fail(401, "unauthorized", route, body, { token: "0".repeat(64) });
      await fail(401, "unauthorized", route, body, { origin: base });
      await fail(403, "forbidden", route, body, {
        token,
        "X-GP-View": "office",
      });
      await fail(403, "forbidden", route, body, {
        token,
        origin: "https://evil.example",
      });
    }
    await fail(401, "unauthorized", "my");
    await fail(401, "unauthorized", "my", undefined, { token: "junk" });
    await fail(401, "unauthorized", "my", undefined, await website());
    await fail(401, "unauthorized", "state", undefined, {
      token,
      origin: base,
      "X-GP-View": "office",
    });
    const data = await records();
    assert.equal(data.tickets.length, 3, "nothing was saved");
    assert.equal(data.alerts.length, 1, "nothing was saved");
  },

  async "1 private data stays private"() {
    const { raw, live } = await listen();
    const [a, b] = [await device(), await device()];
    const web = { ...(await website()), "X-GP-Alias": "private_web" };
    await live(() => claim("private_app", { token: a }));
    await live(() => claim("private_web", web));
    const enquiry = (subject, owner) => ({
      owner,
      generation: 0,
      actionId: randomUUID(),
      item: {
        name: "Private sender",
        email: "private@example.com",
        subject,
        message: "Private message text",
      },
    });
    await live(() =>
      expect(200, "enquiry", enquiry("App", "private_app"), { token: a }),
    );
    await live(() =>
      expect(200, "enquiry", enquiry("Guest", ""), { token: a }),
    );
    await live(() =>
      expect(200, "enquiry", enquiry("Web", "private_web"), web),
    );
    const ticket = await live(() =>
      expect(201, "bookings", order({ name: "Private holder" }), { token: a }),
    );
    const webTicket = await live(() =>
      expect(201, "bookings", order({ name: "private_web" }), web),
    );
    const alert = await live(() =>
      expect(201, "sos", help({ note: "Private alert" }), { token: a }),
    );
    const review = await live(() =>
      expect(201, "reviews", opinion({ comment: "Private pending" }), {
        token: a,
      }),
    );
    await edit((d) => {
      event(d, "lamp-house").status = "draft";
      event(d, "lamp-house").description = "Private draft";
      d.offers.push({
        place: "lamp-house",
        radius: 5,
        message: "Private offer",
        start: "00:00",
        end: "23:59",
      });
      // An unexpected field must not pass the filter inside an allowed item.
      event(d, "galle-fort").editor = "Private editor";
      d.sea[0].officer = "Private officer";
      const approved = d.reviews.find((r) => r.status === "approved");
      Object.assign(approved, { device: "Private device", author: "Private" });
    });
    const everyone = [
      await state(),
      await state({ token: b }),
      await state({ token: b, "X-GP-Alias": "private_app" }),
      await state({ ...(await website()), "X-GP-Alias": "private_web" }),
    ];
    for (const view of everyone) {
      assert.doesNotMatch(JSON.stringify(view), /private/i);
      for (const k of [
        "tickets",
        "alerts",
        "inbox",
        "aliases",
        "users",
        "history",
        "proposals",
        "actions",
      ])
        assert.deepEqual(view[k], [], k);
      assert.ok(view.reviews.every((r) => r.status === "approved"));
      assert.ok(view.offers.length && view.sea.length === 3);
      assert.ok(view.listings.length > 20);
    }
    assert.doesNotMatch(JSON.stringify(await my(b)), /private/i);
    for (const message of raw)
      assert.match(
        message,
        worker
          ? /^(ready|\d+)$/
          : /^data: \{("ready":true|"generation":\d+,"revision":\d+)\}$/,
      );

    const mine = await my(a);
    assert.equal(mine.name, "private_app");
    assert.deepEqual(mine.tickets, [{ ...ticket, eventStatus: "published" }]);
    assert.deepEqual(mine.alerts, [alert]);
    assert.deepEqual(mine.reviews, [review]);
    assert.deepEqual(mine.enquiries.map((e) => e.subject).sort(), [
      "App",
      "Guest",
    ]);
    const reply = await call("my", { token: a });
    assert.equal(reply.headers.get("cache-control"), "no-store");

    // The website still shows its own records through the cookie.
    const own = await state(web);
    assert.deepEqual(
      own.tickets.map((t) => t.id),
      [webTicket.id],
    );
    assert.deepEqual(
      own.inbox.map((e) => e.subject),
      ["Web"],
    );

    const office = JSON.stringify(await records());
    for (const text of [
      "Private holder",
      "Private alert",
      "Private pending",
      "Private draft",
      "Private offer",
      "Private message text",
      "private_app",
    ])
      assert.ok(office.includes(text), "office sees " + text);
    for (const token of tokens)
      for (const secret of [token, sha(token)])
        for (const text of [office, ...everyone.map((v) => JSON.stringify(v))])
          assert.ok(!text.includes(secret), "no token or hash");
    assert.ok(!office.includes(web.Cookie.split("=")[1]), "no browser id");
  },

  async "2 places left"() {
    const token = await device();
    const left = async () =>
      event(await state(), "courtyard-cooking-class").placesLeft;
    const [before] = Object.values(await left());
    await expect(
      201,
      "bookings",
      order({
        eventId: "courtyard-cooking-class",
        slot: "17:00",
        quantity: 2,
      }),
      { token },
    );
    assert.deepEqual(await left(), { "17:00": before - 2 });
  },

  async "3 the last place is sold once"() {
    const last = { eventId: "fort-makers-market", slot: "18:00" };
    const race = async (x, y, seats) => {
      await setSeats(last.eventId, seats);
      const replies = await Promise.all(
        [x, y].map((who) => call("bookings", { body: order(last), ...who })),
      );
      assert.deepEqual(replies.map((r) => r.status).sort(), [201, 409]);
      const lost = await replies.find((r) => r.status === 409).json();
      assert.equal(lost.error, "sold_out");
      assert.equal(lost.placesLeft, 0);
      const sold = (await records()).tickets.filter(
        (t) => t.eventId === last.eventId,
      );
      assert.equal(sold.length, seats);
    };
    await race({ token: await device() }, { token: await device() }, 1);
    await race({ token: await device() }, await website(), 2);
    await race(await website(), { token: await device() }, 3);
    // The office counter uses the same capacity.
    const data = await records();
    data.tickets.unshift({
      ...data.tickets.find((t) => t.eventId === last.eventId),
      id: "T-9999",
    });
    const r = await call("commit", {
      body: {
        data,
        staff: 0,
        actionId: randomUUID(),
        generation: data.generation,
        revision: data.revision,
      },
      ...office(),
    });
    assert.equal(r.status, 422);
    await setSeats(last.eventId, 60);
  },

  async "4 repeated requests"() {
    const [a, b] = [await device(), await device()];
    for (const [route, make, change, list] of [
      ["bookings", order, { quantity: 2 }, "tickets"],
      ["reviews", opinion, { stars: 1 }, "reviews"],
      ["sos", help, { note: "Different" }, "alerts"],
    ]) {
      const body = make();
      const count = async () => (await records())[list].length;
      const before = await count();
      const both = await Promise.all(
        [1, 2].map(() => call(route, { body, token: a })),
      );
      const [x, y] = await Promise.all(both.map((r) => r.json()));
      assert.deepEqual(
        both.map((r) => r.status),
        [201, 201],
      );
      assert.deepEqual(x, y);
      const revision = (await records()).revision;
      // Unknown fields are ignored, so they do not make the content different.
      assert.deepEqual(
        await expect(201, route, { ...body, extra: 1 }, { token: a }),
        x,
      );
      assert.equal(await count(), before + 1);
      assert.equal((await records()).revision, revision);
      await fail(
        409,
        "request_conflict",
        route,
        { ...body, ...change },
        { token: a },
      );
      // The id belongs to one device and one endpoint.
      const other = await expect(201, route, body, { token: b });
      assert.notEqual(other.id, x.id);
    }
    const shared = randomUUID();
    await expect(201, "bookings", order({ requestId: shared }), { token: a });
    await expect(
      201,
      "reviews",
      opinion({ requestId: shared, placeId: "galle-fort" }),
      { token: a },
    );
    // A failed request can be sent again.
    const eventId = "courtyard-cooking-class";
    const again = order({ eventId, slot: "17:00" });
    await edit((d) => (event(d, eventId).status = "suspended"));
    await fail(409, "suspended", "bookings", again, { token: a });
    await edit((d) => (event(d, eventId).status = "published"));
    await expect(201, "bookings", again, { token: a });
  },

  async "5 booking and error codes"() {
    const token = await device();
    const ticket = await expect(
      201,
      "bookings",
      order({
        quantity: 2,
        name: " <b>නිමල්</b>\u202e ",
        price: 1,
        status: "used",
      }),
      { token },
    );
    assert.equal(ticket.holder, "<b>නිමල්</b>", "plain text");
    assert.equal(ticket.price, "1,200");
    assert.equal(ticket.total, 2400);
    assert.equal(ticket.status, "active");
    // Admin check-in accepts the returned code.
    const desk = await records();
    checkInTicket(desk, ticket.qr);
    assert.equal(desk.tickets.find((t) => t.id === ticket.id).status, "used");

    for (const bad of [
      { quantity: 0 },
      { quantity: -1 },
      { quantity: 1.5 },
      { quantity: "2" },
      { name: " " },
      { name: "a".repeat(61) },
      { name: 7 },
      { date: "2026-12-30" },
      { date: null },
      { slot: "09:00" },
      { requestId: undefined },
      { requestId: "a".repeat(81) },
    ])
      await fail(422, "invalid", "bookings", order(bad), { token });
    for (const text of ["", "null", "[]", "{broken"]) {
      const r = await fetch(base + "/api/bookings", {
        method: "POST",
        headers: { Origin: app, Authorization: "Bearer " + tokens.at(-2) },
        body: text,
      });
      assert.equal((await r.json()).error, "invalid");
    }

    const fresh = { token: await device() };
    for (const eventId of ["nope", "galle-lighthouse", "flag-rock-jumpers"])
      await fail(
        422,
        "not_bookable",
        "bookings",
        order({ eventId, slot: "16:30" }),
        fresh,
      );
    const market = () =>
      order({ eventId: "fort-makers-market", slot: "18:00" });
    for (const [status, code, error] of [
      ["draft", 422, "not_bookable"],
      ["cancelled", 422, "not_bookable"],
      ["suspended", 409, "suspended"],
    ]) {
      await edit((d) => (event(d, "fort-makers-market").status = status));
      await fail(code, error, "bookings", market(), fresh);
    }
    await edit((d) => (event(d, "fort-makers-market").status = "published"));
    await fail(
      409,
      "slot_started",
      "bookings",
      order({ eventId: "morning-tea-walk", slot: "08:00" }),
      fresh,
    );
    const left = event(await state(), "rampart-walk").placesLeft["16:25"];
    const full = await fail(
      409,
      "sold_out",
      "bookings",
      order({ quantity: left + 1 }),
      fresh,
    );
    assert.equal(full.placesLeft, left);

    // Red blocks the spot, and an expired Red still does.
    const sea = (level, expiry) =>
      edit((d) => Object.assign(d.sea[0], { level, expiry }));
    await sea("Red", at("2026-12-29", "20:00"));
    await fail(409, "sea_warning", "bookings", order(), fresh);
    await sea("Red", at("2026-12-29", "12:00"));
    await fail(409, "sea_warning", "bookings", order(), fresh);
    await expect(201, "bookings", market(), fresh); // no sea spot
    await sea("Amber", at("2026-12-29", "20:00"));
    await expect(201, "bookings", order(), fresh);

    const busy = { token: await device() };
    for (let i = 0; i < 20; i++)
      await fail(422, "invalid", "bookings", {}, busy);
    await fail(429, "rate_limited", "bookings", order(), busy);
    await expect(201, "bookings", order(), { token: await device() });
  },

  async "6 slot start uses Asia/Colombo"() {
    assert.notEqual(new Date().getTimezoneOffset(), -330);
    const token = await device();
    await clock("16:24");
    await expect(
      201,
      "bookings",
      order({ timeZone: "America/Los_Angeles", time: "02:54" }),
      { token },
    );
    await clock("16:25");
    await fail(409, "slot_started", "bookings", order(), { token });
    await clock("16:10");
  },

  async "7 SOS"() {
    const token = await device();
    const first = await expect(
      201,
      "sos",
      help({
        note: " Strong\u0000 current\n\u202e " + "ශ්‍රී",
        spot: 1,
        status: "resolved",
        source: "Fake",
      }),
      { token },
    );
    assert.ok(Math.abs(Date.now() - first.started) < 60000);
    assert.match(first.visitorNote, /^Strong\s+current\s+ශ්‍රී$/);
    assert.deepEqual(first, {
      id: first.id,
      source: "Mobile",
      status: "sent",
      started: first.started,
      spot: 1,
      coords: [6.009, 80.248],
      accuracy: 12,
      visitorNote: first.visitorNote,
    });
    assert.deepEqual(await alertOf(first.id), first);
    // A second alert returns the active one and keeps the newest location.
    const moved = await expect(
      200,
      "sos",
      help({ lat: 6.01, accuracy: undefined, note: "Second" }),
      { token },
    );
    const { accuracy, ...rest } = first;
    assert.deepEqual(moved, { ...rest, coords: [6.01, 80.248] });
    assert.deepEqual(
      await expect(200, "sos", { requestId: randomUUID() }, { token }),
      moved,
    );
    assert.deepEqual(await alertOf(first.id), moved);

    for (const bad of [
      {},
      { lat: 91, lng: 80, accuracy: 5 },
      { lat: 6, lng: 181 },
      { lat: "6", lng: "80" },
      { lat: 0, lng: 0 },
      { lat: 6.01 },
      { spot: 9, note: 5, requestId: 7 },
    ]) {
      const saved = await expect(201, "sos", bad, { token: await device() });
      assert.ok(!("coords" in saved) && !("accuracy" in saved), "no location");
      assert.ok(!("spot" in saved) && !("visitorNote" in saved));
    }
    for (const text of ["", "null", "{broken", "x".repeat(900000)]) {
      const r = await fetch(base + "/api/sos", {
        method: "POST",
        headers: { Origin: app, Authorization: "Bearer " + (await device()) },
        body: text,
      });
      assert.equal(r.status, 201, "an unreadable body still raises an alert");
    }
    const long = await expect(201, "sos", help({ note: "a".repeat(5000) }), {
      token: await device(),
    });
    assert.equal(long.visitorNote.length, 300);
    const web = await expect(201, "sos", help(), await website());
    assert.equal(web.source, "Web");

    // Another endpoint never uses up the SOS allowance.
    const busy = { token: await device() };
    for (let i = 0; i < 20; i++)
      await fail(422, "invalid", "reviews", {}, busy);
    await fail(429, "rate_limited", "reviews", opinion(), busy);
    await expect(201, "sos", help(), busy);
  },

  async "8 cancelling an alert"() {
    const [a, b] = [await device(), await device()];
    const cancel = (id) => "sos/" + id + "/cancel";
    const raise = () => expect(201, "sos", help(), { token: a });
    const dispatch = (id) =>
      edit((d) =>
        Object.assign(
          d.alerts.find((v) => v.id === id),
          { status: "dispatched", team: "Lifeguard", officer: "Amaya" },
        ),
      );
    const { id } = await raise();
    await fail(404, "not_found", cancel(id), {}, { token: b });
    await fail(404, "not_found", cancel("S-100"), {}, { token: a });
    await edit(
      (d) => (d.alerts.find((v) => v.id === id).status = "acknowledged"),
    );
    const done = await expect(200, cancel(id), undefined, {
      token: a,
      method: "POST",
    });
    assert.equal(done.status, "cancelled");
    assert.deepEqual(await expect(200, cancel(id), {}, { token: a }), done);
    assert.equal((await alertOf(id)).status, "cancelled", "kept in the office");

    const second = await raise();
    assert.notEqual(second.id, id);
    await dispatch(second.id);
    await fail(409, "too_late", cancel(second.id), {}, { token: a });
    const [shown] = (await my(a)).alerts;
    assert.equal(shown.team, "Lifeguard");
    assert.ok(!("officer" in shown), "the officer's name stays private");
    await edit(
      (d) => (d.alerts.find((v) => v.id === second.id).status = "resolved"),
    );

    for (let i = 0; i < 4; i++) {
      const { id } = await raise();
      const results = await Promise.allSettled(
        i % 2
          ? [dispatch(id), expect(200, cancel(id), {}, { token: a })]
          : [expect(200, cancel(id), {}, { token: a }), dispatch(id)],
      );
      assert.equal(
        results.filter((r) => r.status === "fulfilled").length,
        1,
        "only one wins",
      );
      await edit(
        (d) => (d.alerts.find((v) => v.id === id).status = "resolved"),
      );
    }
  },

  async "9 reviews"() {
    const [token, other] = [await device(), await device()];
    const placeId = "maritime-museum";
    const shown = async () =>
      (await state()).reviews.filter((r) => r.place === placeId);
    const approve = (id) =>
      edit((d) => (d.reviews.find((r) => r.id === id).status = "approved"));
    const before = (await shown()).length;
    const first = await expect(201, "reviews", opinion({ placeId }), { token });
    assert.deepEqual(first, {
      id: first.id,
      place: placeId,
      stars: 4,
      comment: "Lovely view",
      status: "pending",
    });
    assert.equal((await shown()).length, before);
    await approve(first.id);
    assert.equal((await shown()).length, before + 1);
    const edited = await expect(
      200,
      "reviews",
      opinion({ placeId, stars: 1, comment: "Changed" }),
      { token },
    );
    assert.deepEqual(edited, {
      ...first,
      stars: 1,
      comment: "Changed",
    });
    assert.equal((await shown()).length, before, "pending again");
    assert.deepEqual((await my(token)).reviews, [edited]);
    const second = await expect(201, "reviews", opinion({ placeId }), {
      token: other,
    });
    assert.notEqual(second.id, first.id);
    for (const bad of [
      { stars: 0 },
      { stars: 6 },
      { stars: 4.5 },
      { stars: "5" },
      { comment: " \n " },
      { comment: "a".repeat(501) },
      { comment: 7 },
      { placeId: null },
    ])
      await fail(422, "invalid", "reviews", opinion(bad), { token });
    for (const placeId of ["nope", "lamp-house"])
      await fail(404, "not_found", "reviews", opinion({ placeId }), { token });
    const extra = Array.from({ length: 150 }, (_, i) => ({
      id: "FULL" + i,
      place: placeId,
      stars: 3,
      comment: "x",
      status: "pending",
    }));
    await edit((d) => d.reviews.push(...extra));
    await fail(429, "demo_full", "reviews", opinion(), { token: other });
    await edit(
      (d) => (d.reviews = d.reviews.filter((r) => !/^FULL/.test(r.id))),
    );
  },
};

// A database written before this version: no owners, no new fields, looser records.
async function checkOldData() {
  const token = "ab".repeat(32);
  const old = seed();
  old.revision = 7;
  old.aliases.push("old_guest");
  old.tickets.unshift({
    ...old.tickets[0],
    id: "T-1004",
    holder: "old_guest",
  });
  old.alerts.unshift({
    id: "S-101",
    spot: 1,
    source: "Mobile",
    status: "sent",
    started: 1,
    note: "Old words",
  });
  old.reviews.unshift({
    id: "R-old",
    place: "galle-fort",
    stars: 2,
    comment: "Old review",
    status: "pending",
    author: "old_guest",
  });
  delete event(old, "rampart-walk").sea;
  const fill = (file, table) => {
    const db = new DatabaseSync(file);
    for (const t of ["owners", "requests", "limits"])
      db.exec("DROP TABLE IF EXISTS " + t);
    db.exec(
      "CREATE TABLE IF NOT EXISTS " +
        table +
        "(id INTEGER PRIMARY KEY, content TEXT NOT NULL)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS visitors(alias TEXT PRIMARY KEY,device TEXT)",
    );
    db.exec(
      "CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,expires INTEGER NOT NULL)",
    );
    const id = "app:" + sha(token);
    db.prepare("INSERT OR REPLACE INTO " + table + " VALUES(1,?)").run(
      JSON.stringify(old),
    );
    db.prepare("INSERT INTO devices VALUES(?,?)").run(id, Date.now() + 1e9);
    db.prepare("INSERT INTO visitors VALUES('old_guest',?)").run(id);
    db.close();
  };
  let file = path.join(temp, "old.sqlite");
  if (worker) {
    // Reuse the file the Worker created in the earlier run.
    const folder = path.join(temp, "state");
    const files = readdirSync(folder, { recursive: true })
      .filter((f) => f.endsWith(".sqlite"))
      .map((f) => path.join(folder, f));
    file = files.find((f) => {
      const db = new DatabaseSync(f);
      const found = db
        .prepare("SELECT 1 FROM sqlite_master WHERE name='demo'")
        .get();
      db.close();
      return found;
    });
    assert.ok(file, "Worker database found");
  }
  fill(file, worker ? "demo" : "catalogue");
  await start(worker ? 8793 : 5184, file);
  const office = await records();
  assert.equal(office.revision, 7);
  assert.equal(office.alerts[0].note, "Old words");
  const view = await state();
  assert.equal(event(view, "rampart-walk").placesLeft["16:25"], 18);
  const mine = await my(token);
  assert.equal(mine.name, "old_guest");
  assert.deepEqual(
    mine.tickets.map((t) => t.id),
    ["T-1004"],
  );
  assert.equal(mine.reviews[0].id, "R-old");
  assert.deepEqual(mine.alerts, []);
  await expect(201, "bookings", order(), { token });
  const same = await expect(
    200,
    "reviews",
    opinion({ placeId: "galle-fort" }),
    {
      token,
    },
  );
  assert.equal(same.id, "R-old", "an old review is edited, not repeated");
  assert.equal((await my(token)).tickets.length, 2);
  await edit((d) => (d.alerts[0].status = "acknowledged"));
  console.log(target, "· 10 old saved data loads");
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
      {
        id: "S-LOST",
        source: "Mobile",
        status: "cancelled",
        started: Date.now(),
        ended: Date.now(),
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
  await exact.getByText("GPS accuracy · ±8 m").waitFor();
  const lost = card("S-LOST");
  await lost.getByText("No location", { exact: true }).waitFor();
  await lost.getByText(/Cancelled by visitor/).waitFor();
  assert.equal(await lost.getByRole("button").count(), 0);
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
    { spot: 1, lat: 6.0082, lng: 80.2444 },
    await website(),
  );
  await click(admin.locator("aside"), "Operations map");
  await admin.locator(".opsMap .pin.gps").first().waitFor();
  assert.equal(await admin.locator(".opsMap .pin.gps").count(), 1);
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
    const context = await browser.newContext({
      reducedMotion: "reduce",
      timezoneId: "America/Los_Angeles",
    });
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
      lat: 6.0131,
      lng: 80.2402,
      accuracy: 8,
      spot: 2,
      note: "Client helper SOS",
    });
    const review = await data.submitReview({
      placeId: "galle-fort",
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
  assert.equal(result.review.status, "pending");
  assert.match(result.error, /does not take bookings/);
  await phone.getByText(new RegExp(result.ticket.id)).waitFor();
  await checkRescue(admin, click, result.alert);
  await click(admin.locator("aside"), "Reviews");
  await admin.getByText("Client helper review").waitFor();
  assert.deepEqual(errors, []);
  console.log(target, "client helpers and live office view passed");
}

async function start(port, database) {
  ({ base, officeKey } = await startBackend(
    target,
    port,
    temp,
    closing,
    database,
  ));
  if (!worker) return;
  const r = await fetch(base + "/api/login", {
    method: "POST",
    headers: { Origin: base },
    body: officeKey,
  });
  staff = r.headers.get("set-cookie").split(";")[0];
}
const stop = async () => {
  for (const close of closing.splice(0).reverse()) await close();
};
try {
  await start(worker ? 8791 : 5183);
  for (const [name, check] of Object.entries(cases)) {
    await check();
    console.log(target, "·", name);
  }
  browser = await chromium.launch({ channel: "chrome" });
  // Start the office checks without the alerts above.
  await edit((d) => d.alerts.forEach((a) => (a.status = "resolved")));
  await checkClient();
  await browser.close();
  await stop();
  await checkOldData();
} finally {
  await browser?.close();
  await stop();
  rmSync(temp, {
    recursive: true,
    force: true,
    maxRetries: 8,
    retryDelay: 250,
  });
}
