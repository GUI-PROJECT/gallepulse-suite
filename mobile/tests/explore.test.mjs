import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { start, tab } from "./browser.mjs";
import { fakeServer } from "./fake.mjs";

let app;
before(async () => { app = await start(); });
after(() => app.stop());

const galle = (time, day = "2026-12-29") => Date.parse(`${day}T${time}:00+05:30`);
const place = (id, type, more) => ({
  id, name: "Test " + id, type, status: "published", img: 42, other: 43, area: "Fort", price: "900", hours: "08–18", tags: "", coords: [6.0304, 80.2169], ...more,
});
const event = (id, slots, more) => place(id, "events", { date: "2026-12-29", slots, duration: 30, capacity: 9, sea: "", ...more });
async function setup(t, change, options) {
  const fake = await fakeServer();
  fake.state.listings.push(place("cafe", "food"), place("far-cafe", "food", { coords: [6.05, 80.25] }), place("plain", "hotels", { img: 82, other: 81 }), place("market", "attractions"),
    event("walk", ["15:00", "18:00"]), event("later", ["09:00"], { date: "2026-12-31" }));
  fake.state.offers = [
    { place: "cafe", radius: 80, message: "Near tea", start: "16:00", end: "18:00" },
    { place: "far-cafe", radius: 80, message: "Far tea", start: "16:00", end: "18:00" },
    { place: "cafe", radius: 80, message: "Old tea", start: "08:00", end: "10:00" },
  ];
  change?.(fake.state);
  const page = await app.page(options);
  await page.addInitScript((url) => localStorage.setItem("CapacitorStorage.server", url), fake.url);
  await page.goto(app.base + "/");
  await page.locator(".row-wide").waitFor();
  t.after(async () => {
    await page.context().close();
    if (!fake.down) await fake.stop();
  });
  return { fake, page };
}
const has = (page, text) => page.getByText(text).first().waitFor();
const count = (page, text) => page.getByText(text).count();
const askForLocation = async (page) => {
  await page.getByRole("button", { name: /Show what is near you/ }).click();
  await has(page, /never saved/);
  await page.getByRole("button", { name: "Use my location" }).click();
};

describe("Explore", { concurrency: 4 }, () => {
test("the first photo shows at 360 × 640, and a place without a photo gets a panel", async (t) => {
  const { page } = await setup(t);
  const seen = await page.evaluate(() => document.querySelector(".tabs").getBoundingClientRect().top - document.querySelector(".row-wide .photo").getBoundingClientRect().top);
  assert.ok(seen > 60, "visible: " + seen);
  assert.equal(await page.evaluate(() => document.querySelector("main").scrollWidth), 360);
  const card = page.locator(".photo-card", { hasText: "Test plain" });
  await card.scrollIntoViewIfNeeded();
  assert.equal(await card.locator(".no-photo").count(), 1);
  assert.equal(await card.locator("img").count(), 0);
  assert.equal(await count(page, "Popular"), 0);
});
test("text at 200% fits the width, and the notice stays above the bottom bar", async (t) => {
  const { fake, page } = await setup(t);
  await page.addStyleTag({ content: "html{font-size:200%}" });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelector("main").scrollWidth), 360);
  await fake.stop();
  const notice = page.getByText(/^Offline/);
  await notice.waitFor();
  const box = await notice.boundingBox();
  assert.ok(box.y + box.height <= await page.evaluate(() => document.querySelector(".tabs").getBoundingClientRect().top));
});
test("only current offers and what is left of today", async (t) => {
  const { page } = await setup(t);
  await has(page, "Offers in Galle today");
  assert.deepEqual([await count(page, "Near tea"), await count(page, "Far tea"), await count(page, "Old tea")], [1, 1, 0]);
  await has(page, "18:00");
  assert.deepEqual([await count(page, "15:00"), await count(page, "Test later")], [0, 0]);
  const next = await setup(t, (s) => { s.demoAnchorMs = galle("19:00"); });
  await has(next.page, "Coming up");
  await has(next.page, "31 Dec");
  assert.equal(await count(next.page, /^Offers/), 0);
});
test("live changes never move the page, and a Red warning shows at once", async (t) => {
  const { fake, page } = await setup(t);
  const main = page.locator("main");
  const heading = page.getByRole("heading", { name: "What do you feel like?" });
  const top = () => heading.evaluate((e) => e.getBoundingClientRect().top);
  await main.dispatchEvent("pointerdown");
  await main.evaluate((m) => { m.scrollTop = 420; });
  await page.waitForTimeout(300);
  const before = await top();
  fake.state.sea[0].level = "Red";
  fake.state.listings.push(place("new", "food"));
  fake.push({ offers: [{ place: "cafe", radius: 80, message: "New tea", start: "16:00", end: "18:00" }, fake.state.offers[0]] });
  await page.getByRole("button", { name: /Do not swim: Test shore/ }).waitFor();
  await has(page, "Ended");
  assert.equal(await top(), before);
  assert.equal(await count(page, "New tea"), 0);
  await page.getByRole("button", { name: "Show new information" }).click();
  await has(page, "New tea");
  assert.equal(await count(page, "Far tea"), 0);
});
test("Featured and Start here change live, with one height and no repeats", async (t) => {
  const { fake, page } = await setup(t, (s) => { s.listings.find((p) => p.id === "cafe").name = "Test cafe with a very long name that needs more than one line"; });
  await page.locator("main").dispatchEvent("pointerdown");
  await page.waitForTimeout(300);
  const heading = page.getByRole("heading", { name: "What do you feel like?" });
  const top = () => heading.evaluate((e) => e.getBoundingClientRect().top);
  const lower = page.locator("section", { has: page.locator("#places") });
  await has(page, "Start here");
  const before = await top();
  assert.equal(await lower.getByText("Test cafe").count(), 1);
  const cafe = fake.state.listings.find((p) => p.id === "cafe");
  cafe.featured = true;
  fake.push();
  await page.getByRole("heading", { name: "Featured" }).waitFor();
  assert.equal(await top(), before);
  assert.equal(await page.locator(".row-wide .photo-card").count(), 1);
  assert.equal(await lower.getByText("Test cafe").count(), 0);
  assert.equal(await page.getByRole("button", { name: "Show new information" }).count(), 0);
  cafe.featured = false;
  fake.push();
  await has(page, "Start here");
  assert.equal(await top(), before);
});
test("a place that is hidden while the page is open says so", async (t) => {
  const { fake, page } = await setup(t);
  await page.locator("main").dispatchEvent("pointerdown");
  await page.waitForTimeout(200);
  fake.push({ listings: fake.state.listings.filter((p) => p.id !== "market") });
  await has(page, "No longer listed");
  await tab(page, "More");
  await tab(page, "Explore");
  await page.locator(".row-wide").waitFor();
  assert.equal(await count(page, "No longer listed"), 0);
});
test("location allowed: near places first, offers by radius, nothing sent or saved", async (t) => {
  const { page } = await setup(t, null, { geolocation: { latitude: 6.0305, longitude: 80.2169, accuracy: 10 }, permissions: ["geolocation"] });
  const sent = [];
  page.on("request", (r) => sent.push(r.url() + r.postData()));
  assert.equal(await count(page, /away$/), 0);
  await askForLocation(page);
  await page.getByRole("heading", { name: "Near you", exact: true }).waitFor();
  await has(page, "Offers near you");
  await has(page, "Less than 100 m away");
  assert.deepEqual([await count(page, "Near tea"), await count(page, "Far tea")], [1, 0]);
  const kept = await page.evaluate(() => JSON.stringify(localStorage));
  assert.ok(![...sent, kept].some((text) => text.includes("6.0305")));
});
// A browser position that answers only when the test says so.
const slowPosition = () => {
  window.asked = [];
  navigator.geolocation.getCurrentPosition = (ok, bad, options) => window.asked.push({ ok, bad, options });
};
const answer = (page, i, accuracy) => page.evaluate(([n, a]) => {
  const { ok, bad } = window.asked[n];
  if (a) ok({ timestamp: Date.now(), coords: { latitude: 6.0305, longitude: 80.2169, accuracy: a } });
  else bad({ code: 3, message: "Timeout expired" });
}, [i, accuracy]);
const asked = (page, n) => page.waitForFunction((k) => window.asked.length === k, n);
test("a slow search keeps the page usable, can be cancelled, and can be tried again", async (t) => {
  const { page } = await setup(t);
  await page.evaluate(slowPosition);
  await askForLocation(page);
  await has(page, "Finding you…");
  await page.getByRole("button", { name: "Keep browsing" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByRole("button", { name: /^Finding you…/ }).waitFor();
  await page.getByRole("button", { name: /^Still looking….*Cancel/ }).click();
  await page.getByRole("button", { name: /Show what is near you/ }).waitFor();
  await answer(page, 0, 10); // too late
  await page.waitForTimeout(200);
  assert.equal(await page.getByRole("heading", { name: "Near you", exact: true }).count(), 0);
  await askForLocation(page);
  await asked(page, 2);
  await answer(page, 1);
  await asked(page, 3);
  await answer(page, 2);
  await has(page, "Try near a window or outside, and check that Location Accuracy is on.");
  await page.getByRole("button", { name: "Not now" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await has(page, "More to explore");
  await page.getByRole("button", { name: /^We could not find you.*Try again/ }).click();
  await asked(page, 4);
  await answer(page, 3, 20);
  await page.getByRole("heading", { name: "Near you", exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => window.asked.map((a) => a.options.enableHighAccuracy)), [false, false, true, false]);
});
test("a poor position shows no distances and no near offers", async (t) => {
  const { page } = await setup(t, null, { geolocation: { latitude: 6.0305, longitude: 80.2169, accuracy: 900 }, permissions: ["geolocation"] });
  await askForLocation(page);
  await has(page, "Approximate location");
  await has(page, "Offers in Galle today");
  assert.deepEqual([await count(page, /away$/), await count(page, "Offers near you"), await count(page, "Far tea")], [0, 0, 1]);
});
test("location refused or far away: the page without location", async (t) => {
  const refused = await setup(t);
  await askForLocation(refused.page);
  await has(refused.page, "Location is off");
  await refused.page.getByRole("button", { name: "Not now" }).click();
  await has(refused.page, "More to explore");
  const far = await setup(t, null, { geolocation: { latitude: 6.927, longitude: 79.861 }, permissions: ["geolocation"] });
  await askForLocation(far.page);
  await has(far.page, "You are more than 30 km from Galle");
  await far.page.getByRole("button", { name: "Not now" }).click();
  await has(far.page, "Offers in Galle today");
  assert.equal(await count(far.page, /away$/), 0);
});
});
