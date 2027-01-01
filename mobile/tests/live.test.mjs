import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { start, tab, title } from "./browser.mjs";
import { fakeServer, ticket } from "./fake.mjs";

let app;
before(async () => { app = await start(); });
after(() => app.stop());

// The app talks straight to the test server, like the APK does.
async function setup(t, { change, options, clock, path = "/" } = {}) {
  const fake = await fakeServer();
  change?.(fake);
  const page = await app.page(options);
  await page.addInitScript((url) => localStorage.setItem("CapacitorStorage.server", url), fake.url);
  if (clock) await page.clock.install({ time: new Date("2027-01-01T14:20:00+05:30") });
  await page.goto(app.base + path);
  t.after(async () => {
    await page.context().close();
    if (!fake.down) await fake.stop();
  });
  return { fake, page };
}
const shown = (page, text) => page.getByText(text).first().waitFor();
const settle = async (check, least = 4000) => {
  const end = Date.now() + least;
  while (!(await check())) {
    if (Date.now() > end) assert.fail("never happened: " + check);
    await new Promise((r) => setTimeout(r, 50));
  }
};
const hide = (page, hidden) => page.evaluate((h) => {
  Object.defineProperty(document, "hidden", { value: h, configurable: true });
  document.dispatchEvent(new Event("visibilitychange"));
}, hidden);

// Each test has its own server and page, so several can run together.
describe("live data", { concurrency: 4 }, () => {
test("first start shows server places and sea levels, with one registration", async (t) => {
  const log = [], urls = [];
  const { fake, page } = await setup(t);
  page.on("console", (m) => log.push(m.text()));
  page.on("request", (r) => urls.push(r.url()));
  await shown(page, "Test lighthouse");
  await page.getByRole("button", { name: /Update due.*It was: Do not swim/ }).click();
  await shown(page, "Lower risk");
  assert.equal(await page.getByRole("dialog").getByText("Update due").count(), 1, "ended Red advice is not shown as current");
  assert.equal(await page.getByText("Closed place").count(), 0);
  await settle(() => fake.count("my") > 0);
  assert.equal(fake.devices, 1);
  await page.reload();
  await shown(page, "Test lighthouse");
  await settle(() => fake.streams.size === 1);
  assert.equal(fake.devices, 1);
  const token = fake.tokens[0];
  assert.ok(![...log, ...urls].some((text) => text.includes(token)), "token stays out of logs and addresses");
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), "CapacitorStorage.token@" + fake.url), token);
});
test("two screens asking together register once", async (t) => {
  const { fake, page } = await setup(t, { path: "/more" });
  // The app itself is asking at this moment too.
  await page.evaluate(async () => {
    // Until the saved address is loaded, requests would go to the real local server.
    const { serverBase } = await import("/src/data/server.js");
    while (!serverBase()) await new Promise((r) => setTimeout(r, 5));
    const http = await import("/src/data/http.js");
    await Promise.all([http.privateRequest("my"), http.privateRequest("my"), http.privateRequest("my")]);
  });
  assert.ok(fake.count("my") >= 3);
  assert.equal(fake.devices, 1);
});
test("server stopped: saved data stays, also after a restart, then it recovers", async (t) => {
  const { fake, page } = await setup(t);
  await shown(page, "Test lighthouse");
  await settle(() => fake.streams.size === 1 && fake.count("my") > 0);
  await page.waitForTimeout(300);
  await fake.stop();
  await page.getByText(/^Offline\. Updated \d\d:\d\d$/).waitFor({ timeout: 12000 });
  assert.equal(await page.getByText("Test lighthouse").isVisible(), true);
  await page.reload();
  await page.getByText(/^Offline\. Updated \d\d:\d\d$/).waitFor({ timeout: 12000 });
  await shown(page, "Test lighthouse");
  assert.equal(await page.locator(".sos-button").isVisible(), true);
  await fake.start();
  await page.getByText(/^Offline/).waitFor({ state: "detached", timeout: 12000 });
  assert.equal(fake.devices, 1, "a network error never makes a new device");
});
test("a failed or empty answer never replaces good data", async (t) => {
  const { fake, page } = await setup(t, { change: (f) => { f.tickets = [ticket]; } });
  await shown(page, "Test lighthouse");
  await settle(() => fake.count("my") > 0 && fake.streams.size === 1);
  fake.fail = 500;
  fake.push();
  await shown(page, /is not answering\. Updated/);
  await shown(page, "Test lighthouse");
  fake.fail = 0;
  fake.push({ listings: [] });
  await shown(page, /Places not updated since/);
  await shown(page, "Test lighthouse");
  fake.tickets = [];
  fake.push();
  await tab(page, "My Trip");
  await shown(page, "Saved copy");
  await page.getByText("T-9", { exact: true }).last().waitFor();
  assert.equal(fake.devices, 1);
});
test("first start without internet shows Try again and SOS", async (t) => {
  const { fake, page } = await setup(t, { change: (f) => f.stop() });
  await shown(page, "No connection yet");
  assert.equal(await page.locator(".sos-button").isVisible(), true);
  await fake.start();
  await page.getByRole("button", { name: "Try again" }).click();
  await shown(page, "Test lighthouse");
});
test("a 401 makes one new device and keeps the tickets as a saved copy", async (t) => {
  const { fake, page } = await setup(t, { change: (f) => { f.tickets = [ticket]; } });
  await tab(page, "My Trip");
  await shown(page, "Ready to use");
  fake.rejected.add(fake.tokens[0]);
  fake.push();
  await shown(page, "Saved copy");
  await shown(page, "Test walk");
  await settle(async () => fake.tokens.length === 2 &&
    (await page.evaluate((k) => localStorage.getItem(k), "CapacitorStorage.token@" + fake.url)) === fake.tokens[1]);
  await page.reload();
  await shown(page, "These tickets no longer update");
  await page.getByText("T-9", { exact: true }).last().waitFor();
  assert.equal(fake.devices, 2);
});
test("a server that refuses every token is not asked again and again", async (t) => {
  const { fake, page } = await setup(t, { change: (f) => { f.refuse = true; } });
  await shown(page, "Test lighthouse");
  await settle(() => fake.devices === 2);
  for (let i = 0; i < 4; i++) { fake.push(); await page.waitForTimeout(250); }
  assert.equal(fake.devices, 2);
  await shown(page, "Test lighthouse");
});
test("live updates arrive by SSE without the 8-second check", async (t) => {
  const { fake, page } = await setup(t, { clock: true });
  await shown(page, "Test lighthouse");
  await settle(() => fake.streams.size === 1);
  await page.waitForTimeout(400);
  const calm = fake.count("state");
  await page.clock.runFor(40000);
  await page.waitForTimeout(200);
  assert.equal(fake.count("state"), calm, "no checks while connected");
  fake.state.sea[0].level = "Red";
  fake.push();
  await page.locator(".sea-line", { hasText: "Do not swim" }).waitFor();
});
test("without a live line it checks every 8 seconds and reconnects more slowly each time", async (t) => {
  const { fake, page } = await setup(t, { clock: true, change: (f) => { f.stream = false; } });
  await shown(page, "Test lighthouse");
  await page.waitForTimeout(300);
  const calm = fake.count("state");
  const gaps = [];
  let seen = fake.count("stream"), last = 0;
  for (let s = 1; s <= 60; s++) {
    await page.clock.runFor(1000);
    await page.waitForTimeout(40);
    if (fake.count("stream") > seen) { gaps.push(s - last); last = s; seen = fake.count("stream"); }
  }
  const checks = fake.count("state") - calm;
  assert.ok(checks >= 6 && checks <= 8, "checks in a minute: " + checks);
  assert.ok(gaps.length >= 3 && gaps.length <= 6, "attempts: " + gaps);
  assert.ok(gaps.at(-1) > gaps[0] * 2, "waits grow: " + gaps);
});
test("in the background everything stops, and returning refreshes", async (t) => {
  const { fake, page } = await setup(t, { clock: true });
  await shown(page, "Test lighthouse");
  await settle(() => fake.streams.size === 1);
  await page.waitForTimeout(300);
  await hide(page, true);
  await settle(() => fake.streams.size === 0);
  const calm = fake.calls.length;
  await page.clock.runFor(60000);
  await page.waitForTimeout(200);
  assert.equal(fake.calls.length, calm);
  fake.state.listings[0].name = "New name";
  fake.state.revision++;
  await hide(page, false);
  await shown(page, "New name");
  await settle(() => fake.streams.size === 1);
});
test("a hosted server uses WebSocket", async (t) => {
  const fake = await fakeServer();
  t.after(() => fake.stop());
  const page = await app.page();
  let line;
  await page.routeWebSocket("wss://hosted.test/api/stream", (ws) => { line = ws; ws.send("ready"); });
  await page.route("https://hosted.test/**", async (r) => {
    const reply = await fetch(r.request().url().replace("https://hosted.test", fake.url), {
      method: r.request().method(), headers: { authorization: r.request().headers().authorization ?? "" },
    }).catch(() => null); // the test may already be over
    if (!reply) return r.abort().catch(() => {});
    await r.fulfill({ status: reply.status, body: Buffer.from(await reply.arrayBuffer()), headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "authorization, content-type" } });
  });
  await page.addInitScript(() => localStorage.setItem("CapacitorStorage.server", "https://hosted.test"));
  await page.goto(app.base + "/");
  await shown(page, "Test lighthouse");
  await settle(() => line);
  fake.state.listings[0].name = "Changed by socket";
  fake.state.revision = 42;
  line.send("42");
  await shown(page, "Changed by socket");
  assert.equal(fake.count("stream"), 0);
});
test("times are Galle times on a phone in another country", async (t) => {
  const { page } = await setup(t, { options: { timezoneId: "America/Los_Angeles" } });
  await page.getByRole("button", { name: /all sea levels/ }).click();
  await shown(page, /Until 20:00/);
});
test("each server address keeps its own token", async (t) => {
  const one = await setup(t);
  const two = await fakeServer();
  t.after(() => two.stop());
  await shown(one.page, "Test lighthouse");
  two.state.listings[0].name = "Second server place";
  await tab(one.page, "More");
  await one.page.getByRole("button", { name: /^Server/ }).click();
  await one.page.getByLabel("New address").fill(two.url + "/");
  await one.page.getByRole("button", { name: "Use this server" }).click();
  await settle(() => two.devices === 1);
  await tab(one.page, "Explore");
  await shown(one.page, "Second server place");
  const keys = () => one.page.evaluate(() => Object.keys(localStorage).filter((k) => k.includes("token@")).sort());
  await settle(async () => (await keys()).length === 2);
  assert.deepEqual(await keys(), [one.fake.url, two.url].map((u) => "CapacitorStorage.token@" + u).sort());
});
});
