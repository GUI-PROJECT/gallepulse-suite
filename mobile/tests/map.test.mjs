import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, statSync } from "node:fs";
import { groupPins, mapPlaces, sameSpot } from "../src/data/spots.js";
import { eventTimes, groupOf, nextUp, whyOff } from "../src/data/events.js";
import { mapCredit } from "../src/data/credits.js";
import { start, tab } from "./browser.mjs";
import { fakeServer } from "./fake.mjs";

const galle = (time, date = "2026-12-29") => Date.parse(`${date}T${time}:00+05:30`);
const place = (id, type, coords, more) => ({ id, name: "Test " + id, type, status: "published", img: 32, other: 1, images: [32], area: "Fort", price: "Free", hours: "08–18", tags: "", description: "", coords, ...more });
const event = (id, more) => place(id, "events", [6.0284, 80.2184], { date: "2026-12-29", slots: ["17:00"], duration: 30, capacity: 9, sea: "", placesLeft: { "17:00": 4 }, ...more });
const flat = ([y, x]) => ({ x, y });

test("the map data is small, dated and credited", () => {
  const file = new URL("../src/map/galle.json", import.meta.url);
  assert.ok(statSync(file).size < 1_500_000);
  const map = JSON.parse(readFileSync(file, "utf8"));
  assert.equal(map.date, mapCredit.date);
  for (const layer of ["land", "water", "green", "street", "main", "trunk", "wall", "building"]) assert.ok(map.layers[layer].length, layer);
});
test("close pins join, but beaches and the picked place stay alone", () => {
  const list = [place("a", "food", [100, 100]), place("b", "food", [110, 110]), place("c", "hotels", [300, 300]), place("sea", "beaches", [400, 400]), place("bar", "food", [400, 400])];
  const ids = (picked) => groupPins(list, flat, picked).map((g) => g.ids.join("+"));
  assert.deepEqual(ids(), ["a+b", "c", "bar", "sea"]);
  assert.deepEqual(ids("b"), ["a", "c", "bar", "b", "sea"]);
  assert.notEqual(groupPins(list, flat)[2].y, 400, "a place at the beach stands below its words");
  assert.ok(sameSpot([place("x", "food", [6.02, 80.21]), place("y", "food", [6.02, 80.21])]));
  assert.ok(!sameSpot([place("x", "food", [6.02, 80.21]), place("y", "food", [6.021, 80.21])]));
});
test("the map leaves out events that are over and places that are off", () => {
  const list = [event("on"), event("over", { slots: ["08:00"] }), event("off", { status: "suspended" }), place("shut", "food", [6, 80], { status: "suspended" })];
  assert.deepEqual(mapPlaces(list, "", galle("16:10")).map((p) => p.id), ["on", "off"]);
});
test("events: days, filters, booking and reasons", () => {
  const ms = galle("16:10"); // a Tuesday
  assert.deepEqual(["2026-12-29", "2026-12-30", "2026-12-31", "2027-01-03", "2027-01-04"].map((d) => groupOf(galle("09:00", d), ms)), ["Today", "Tomorrow", "This week", "This week", "Later"]);
  assert.equal(groupOf(galle("00:10", "2026-12-30"), galle("23:50")), "Tomorrow", "Galle days, not UTC days");
  const data = {
    sea: [{ name: "Test shore", level: "Red", reason: "Waves", expiry: galle("12:00") }],
    listings: [event("over", { slots: ["08:00"] }), event("free"), event("paid", { price: "900", slots: ["16:25"], placesLeft: { "16:25": 1 } }), event("full", { price: "900", placesLeft: { "17:00": 0 } }), event("watch", { spectator: true }), event("red", { sea: "0" }), event("off", { status: "suspended", sea: "0" })],
  };
  const ids = (filter, tickets) => eventTimes(data, tickets, filter, ms).map((s) => s.event.id);
  assert.deepEqual(ids("all"), ["paid", "free", "full", "off", "red", "watch"]);
  assert.deepEqual(ids("book"), ["paid", "free"]);
  assert.deepEqual(ids("free"), ["free", "off", "red", "watch"]);
  assert.deepEqual(ids("watch"), ["watch"]);
  assert.equal(nextUp(eventTimes(data, [], "all", ms)).event.id, "paid");
  assert.match(whyOff(data.listings.at(-1), data.sea[0]), /Waves.*Test shore/);
  const ticket = { eventId: "gone", eventStatus: "cancelled", name: "Gone", slot: "18:00", date: "2026-12-29", validFrom: galle("18:00"), expiresAt: galle("19:00"), price: "0" };
  const last = eventTimes(data, [ticket], "all", ms).at(-1);
  assert.deepEqual([last.event.name, last.now.words], ["Gone", "Cancelled"]);
});

test("map and events on a phone", async (t) => {
  const [app, fake] = await Promise.all([start(), fakeServer()]);
  t.after(async () => { await fake.stop(); await app.stop(); });
  fake.state.sea[1].name = "Old beach";
  fake.state.listings = [
    place("sand", "beaches", [6.0262, 80.2150], { name: "Old beach" }), place("inn", "hotels", [6.0262, 80.2200]),
    event("walk"), event("show", { spectator: true }),
  ];
  const page = await app.page({ permissions: ["geolocation"], geolocation: { latitude: 6.9, longitude: 79.86, accuracy: 20 } });
  const errors = [], outside = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => !/127\.0\.0\.1|^data:|^blob:/.test(r.url()) && outside.push(r.url()));
  await page.addInitScript((u) => localStorage.setItem("CapacitorStorage.server", u), fake.url);
  await page.goto(app.base + "/map");
  await page.getByRole("button", { name: "Old beach, sea: Update due" }).waitFor();
  assert.ok(await page.evaluate(() => {
    const c = document.querySelector(".map-ground"), d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
    const seen = new Set();
    for (let i = 0; i < d.length; i += 400) seen.add(d[i] + "," + d[i + 1] + "," + d[i + 2]);
    return seen.size > 8;
  }), "the map is drawn");
  assert.equal(await page.getByRole("link", { name: /OpenStreetMap contributors/ }).getAttribute("href"), "https://www.openstreetmap.org/copyright");

  await page.getByRole("button", { name: /^2 places here/ }).click();
  const sheet = page.getByRole("dialog", { name: "Events here" });
  await sheet.getByRole("button", { name: /Test walk/ }).click();
  await page.getByRole("region", { name: "Test walk" }).getByRole("link", { name: "Directions" }).waitFor();
  await page.getByRole("button", { name: "Close Test walk" }).click();

  // Nothing asks for the position before the tap. Colombo is too far away.
  assert.equal(await page.locator(".map-here").count(), 0);
  await page.getByRole("button", { name: "Locate me" }).click();
  await page.getByRole("button", { name: "Use my location" }).click();
  await page.getByText("You are more than 30 km from Galle").waitFor();
  await page.getByRole("button", { name: "Not now" }).click();
  await page.getByText("The map stays on Galle.").waitFor();

  await page.getByRole("button", { name: "Closer" }).click();
  await page.waitForTimeout(700);
  const spot = () => page.locator(".pin.sea").boundingBox().then((b) => [b.x, b.y].map(Math.round));
  const before = await spot();
  await tab(page, "Events");
  await page.getByText("4 places left").waitFor();
  fake.state.listings.find((p) => p.id === "walk").placesLeft["17:00"] = 2;
  fake.push();
  await page.getByText("2 places left").waitFor();
  await page.getByRole("button", { name: "Watching only", exact: true }).click();
  await page.getByText("Test walk").waitFor({ state: "detached" });
  await tab(page, "Map");
  await page.locator(".pin.sea").waitFor();
  await page.waitForTimeout(400); // the page slides in
  assert.deepEqual(await spot(), before, "the map stays where it was");

  await page.getByRole("button", { name: "Hotels", exact: true }).click();
  await page.getByRole("button", { name: "List", exact: true }).click();
  await page.getByText("1 place", { exact: true }).waitFor();
  await page.getByRole("button", { name: /Test inn/ }).click();
  await page.getByRole("heading", { name: "Test inn" }).waitFor();
  assert.deepEqual([errors, outside], [[], []]);
});
