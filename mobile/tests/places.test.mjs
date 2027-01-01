import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { start, tab } from "./browser.mjs";
import { fakeServer } from "./fake.mjs";

let app;
before(async () => { app = await start(); });
after(() => app.stop());

const place = (id, type, more) => ({
  id, name: "Test " + id, type, status: "published", img: 42, other: 43, images: [42, 43], area: "Fort", price: "900", hours: "08–18", description: "Words about it.", tags: "", coords: [6.0304, 80.2169], ...more,
});
const event = (id, more) => place(id, "events", { date: "2026-12-29", slots: ["15:00", "18:00"], duration: 30, capacity: 9, sea: "", placesLeft: { "15:00": 4, "18:00": 1 }, ...more });
async function setup(t, path = "/", change, options) {
  const fake = await fakeServer();
  fake.state.sea[0].name = "Unawatuna";
  fake.state.listings.push(
    place("beach", "beaches", { name: "Unawatuna Beach", price: "Free" }), place("cafe", "food", { tags: "Sri Lankan · Hoppers · Halal" }), place("late", "food", { hours: "Ask us", tags: "Tea room · Vegetarian" }),
    place("hotel", "hotels", { price: "22,000", hours: "00–24", room: "Double", available: true, tags: "4 stars · Pool" }), event("walk"), event("jump", { spectator: true }),
    ...Array.from({ length: 8 }, (_, i) => place("more" + i, "food", { tags: "Snacks" })),
  );
  fake.state.reviews = [{ id: "a", place: "cafe", stars: 5, comment: "Good food", status: "approved" }, { id: "b", place: "cafe", stars: 4, comment: "Nice", status: "approved" }];
  change?.(fake);
  const page = await app.page(options);
  await page.addInitScript((url) => localStorage.setItem("CapacitorStorage.server", url), fake.url);
  await page.goto(app.base + path);
  t.after(async () => {
    await page.context().close();
    if (!fake.down) await fake.stop();
  });
  return { fake, page };
}
const has = (page, text) => page.getByText(text).first().waitFor();
const button = (page, name) => page.getByRole("button", { name });
const count = (page, text) => page.getByText(text).count();
const name = (page, text) => page.locator("h1", { hasText: text }).waitFor();

describe("search and places", { concurrency: 4 }, () => {
test("search, filter, open a place and come back to the same list", async (t) => {
  const { page } = await setup(t);
  await button(page, "Search Galle").click();
  const field = page.getByRole("searchbox");
  await field.fill("  TEST ");
  await has(page, /^1\d places/);
  await button(page, "Filter").click();
  const sheet = page.getByRole("dialog");
  await sheet.getByRole("button", { name: "Food" }).click();
  assert.equal(await button(page, "4-star").count(), 0, "no hotel filter for food");
  await sheet.getByRole("button", { name: "Open now" }).click();
  await button(page, "Show 9 places").click();
  await has(page, "9 places · Food, Open now");
  assert.equal(await count(page, "Test late"), 0, "unclear hours are left out");
  await page.locator("main").evaluate((m) => { m.scrollTop = 500; });
  await page.waitForTimeout(200);
  await page.locator('[data-spot="found-more4"]').click();
  await name(page, "Test more4");
  await page.waitForTimeout(400);
  await page.goBack();
  await has(page, "9 places · Food, Open now");
  assert.equal(await field.inputValue(), "  TEST ");
  assert.equal(await page.locator("main").evaluate((m) => m.scrollTop), 500);
  await field.fill("zzz");
  await has(page, "Active filters: Food, Open now.");
  await button(page, "Clear filters").click();
  await has(page, /Check the spelling/);
  await button(page, "Empty the search").click();
  await page.locator(".recent .chip", { hasText: "zzz" }).waitFor();
  await page.reload();
  await page.locator(".recent .chip", { hasText: "TEST" }).waitFor();
  await button(page, "Clear").click();
  assert.equal(await count(page, "Last searches"), 0);
});
test("the distance filter asks for location only when it is tapped", async (t) => {
  const { page } = await setup(t, "/search", null, { geolocation: { latitude: 6.0305, longitude: 80.2169, accuracy: 10 }, permissions: ["geolocation"] });
  await button(page, "Filter").click();
  assert.equal(await count(page, /never saved/), 0);
  await button(page, "Within 500 m").click();
  await button(page, "Use my location").click();
  await page.locator('.chip[aria-pressed="true"]', { hasText: "Within 500 m" }).waitFor();
  await button(page, /^Show \d+ places$/).click();
  await has(page, /Within 500 m/);
  await has(page, /away$/);
});
test("food: cuisine, dietary words, reviews, heart and My Trip", async (t) => {
  const { fake, page } = await setup(t, "/place/cafe");
  for (const text of ["Sri Lankan", "Hoppers", "Halal", "Ask the restaurant about allergies.", "Illustrative photo", "1 / 2", "4.5", /from 2 guest reviews/, "Open now, until 18:00"]) await has(page, text);
  assert.match(await page.getByRole("link", { name: "Directions" }).getAttribute("href"), /maps/);
  await button(page, "Save Test cafe").click();
  await button(page, "Saved: Test cafe").waitFor();
  await page.reload();
  await button(page, "Saved: Test cafe").waitFor();
  await tab(page, "My Trip");
  assert.equal(await page.getByRole("radio", { name: "Saved 1" }).isChecked(), true);
  await has(page, "Test cafe");
  fake.push({ listings: fake.state.listings.filter((p) => p.id !== "cafe") });
  await has(page, "No longer listed");
  await has(page, "Test cafe");
  await button(page, "Saved: Test cafe").click();
  await has(page, "Nothing saved yet");
});
test("beach: the sea level is near the top, and Red stays above the button", async (t) => {
  const { fake, page } = await setup(t, "/place/beach");
  await has(page, "Lower risk");
  await has(page, /^Checked \d\d:\d\d/);
  assert.equal(await page.locator(".action .red-line").count(), 0);
  fake.state.sea[0].level = "Red";
  fake.push();
  await page.locator(".action .red-line", { hasText: "Do not swim" }).waitFor();
});
test("events: Book only when it can be booked, watching only, suspended", async (t) => {
  const { fake, page } = await setup(t, "/place/walk");
  for (const text of ["29 Dec", "1 place left", "Ended", "30 minutes"]) await has(page, text);
  await button(page, "Save Test walk").click();
  await button(page, "Saved: Test walk").waitFor();
  await page.getByRole("button", { name: "Book", exact: true }).waitFor();
  fake.state.listings.find((p) => p.id === "walk").status = "suspended";
  fake.push();
  await has(page, "This event is suspended");
  await has(page, "GallePulse has not given a reason.");
  await button(page, "Saved in My Trip").waitFor();
  assert.equal(await page.getByRole("button", { name: "Book", exact: true }).count(), 0);
  const jump = await setup(t, "/place/jump");
  await has(jump.page, "Watching only");
  assert.equal(await jump.page.getByText(/book/i).count(), 0);
  assert.equal(await count(jump.page, /places? left/), 0);
});
test("hotel: class in words, and the enquiry is confirmed by the server first", async (t) => {
  const { fake, page } = await setup(t, "/place/hotel");
  for (const text of ["4-star hotel", "Double room", "Rooms available", "Ask to confirm", "No reviews yet"]) await has(page, text);
  await button(page, "Send an enquiry").click();
  const send = button(page, "Send enquiry");
  assert.equal(await send.isDisabled(), true);
  await page.getByLabel("Your name").fill("Test visitor");
  await page.getByLabel("Your email").fill("visitor@example.com");
  await page.getByLabel("Your message").fill("Two nights for two people?");
  await send.click();
  await button(page, "Sending").waitFor();
  assert.equal(await button(page, "Sending").isDisabled(), true);
  assert.equal(await count(page, "Your enquiry was sent"), 0);
  await has(page, "Your enquiry was sent");
  assert.deepEqual(fake.enquiries.map((e) => [e.name, e.subject, e.message]), [["Test visitor", "Hotel: Test hotel", "Two nights for two people?"]]);
});
test("a lost answer keeps the text, and trying again saves one review", async (t) => {
  const { fake, page } = await setup(t, "/place/cafe");
  await button(page, "Write a review").click();
  await page.getByLabel("4 stars").click();
  await page.getByLabel("Your comment").fill("Lovely hoppers");
  fake.lose = true;
  await button(page, "Send review").click();
  await has(page, "Not sent");
  assert.equal(await count(page, /^Thank you/), 0);
  await button(page, "Close").click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByRole("button", { name: /review$/ }).last().click();
  assert.equal(await page.getByLabel("Your comment").inputValue(), "Lovely hoppers");
  fake.lose = false;
  await button(page, /Send review|Try again/).click();
  await has(page, "Thank you. It will appear after a check.");
  const ids = fake.sent.map((s) => s.id);
  assert.ok(ids.length >= 2);
  assert.equal(new Set(ids).size, 1);
  await page.getByRole("dialog").getByText("Close").click();
  await has(page, "Your review · Waiting for a check");
  await button(page, "Edit your review").click();
  await page.getByLabel("Your comment").fill("Even better");
  await button(page, "Send review").click();
  await has(page, /^Thank you/);
  assert.equal(new Set(fake.sent.map((s) => s.id)).size, 2, "new words get a new id");
});
test("a photo uploaded in Admin takes the place of the chosen one, live", async (t) => {
  const upload = "upload-" + "a".repeat(64);
  const { fake, page } = await setup(t, "/", (f) => f.state.listings.push(place("fort-house", "hotels", { img: 123, other: 43, images: [123, 43] })));
  const body = readFileSync(new URL("../src/photos/90.webp", import.meta.url));
  await page.route("**/api/photos/" + upload, (r) => r.fulfill({ contentType: "image/webp", body }));
  await page.goto(app.base + "/place/fort-house");
  await page.locator('.gallery [data-state="ready"] img[src*="fort-house"]').waitFor();
  await has(page, "Illustrative photo");
  Object.assign(fake.state.listings.at(-1), { img: upload, other: 123, images: [upload, 123, 43] });
  fake.push();
  await page.locator(`.gallery [data-state="ready"] img[src*="${upload}"]`).waitFor();
  assert.equal(await count(page, "Illustrative photo"), 0);
  assert.equal(await page.locator('.gallery img[src*="123"], .gallery img[src*="fort-house"]').count(), 0);
});
test("a place that is hidden while open, and the way back", async (t) => {
  const { fake, page } = await setup(t, "/place/cafe");
  await name(page, "Test cafe");
  fake.push({ listings: fake.state.listings.filter((p) => p.id !== "cafe") });
  await has(page, "This place is no longer listed");
  await button(page, "Back to Explore").click();
  await page.locator(".row-wide").waitFor();
});
test("the photo grows from the card, returns to it, and reduced motion is calm", async (t) => {
  for (const reducedMotion of ["no-preference", "reduce"]) {
    const { page } = await setup(t, "/", null, { reducedMotion });
    await page.evaluate(() => {
      window.moves = 0;
      const real = document.startViewTransition.bind(document);
      document.startViewTransition = (f) => { window.moves++; return real(f); };
    });
    await page.locator(".row-wide .photo-card").nth(1).click();
    await page.locator(".place-name").waitFor();
    await page.waitForTimeout(400);
    await page.goBack();
    await page.locator(".row-wide").waitFor();
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => window.moves), reducedMotion === "reduce" ? 0 : 2);
    assert.equal(await page.evaluate(() => [...document.querySelectorAll(".photo")].filter((p) => p.style.viewTransitionName).length), 0);
  }
});
test("200% text fits on a detail page", async (t) => {
  const { page } = await setup(t, "/place/hotel");
  await name(page, "Test hotel");
  await page.addStyleTag({ content: "html{font-size:200%}" });
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.querySelector("main").scrollWidth), 360);
});
});
