// Booking against the real local backend, on a copy of its data. The tickets are
// always counted on the server, never in the app.
import { after, before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { start } from "./browser.mjs";
import { localBackend, ready, relay } from "./local.mjs";

const walk = "rampart-walk";
let app, desk;
const skip = !ready && "no Web build";
before(async () => {
  if (skip) return;
  [app, desk] = await Promise.all([start(), localBackend((d) => {
    const event = d.listings.find((p) => p.id === walk);
    Object.assign(event, { status: "published", capacity: 400, slots: ["16:25", "18:00"], sea: "0" });
    d.sea[0].level = "Green";
    // Each test that changes an event has its own.
    for (const id of ["last", "off", "red", "few"]) d.listings.push({ ...event, id, name: "Event " + id, capacity: id === "last" ? 1 : 5, slots: id === "few" ? ["16:25", "18:00"] : ["16:25"], area: "Hall " + id, sea: id === "red" ? "2" : "" });
  })]);
});
after(async () => {
  await app?.stop();
  await desk?.stop(); // also proves that the real data is unchanged
});
async function phone(t, { event = walk, net, options } = {}) {
  const line = net ?? (await relay(desk));
  const page = await app.page(options);
  await page.addInitScript((u) => localStorage.setItem("CapacitorStorage.server", u), line.url);
  await page.goto(app.base + "/place/" + event, { timeout: 45000 });
  await page.getByRole("button", { name: "Book", exact: true }).waitFor({ timeout: 30000 });
  t.after(async () => { await page.context().close().catch(() => {}); if (!net) await line.stop(); });
  return { page, line };
}
const sheet = (page) => page.getByRole("dialog");
const bookButton = (page) => sheet(page).getByRole("button", { name: "Book", exact: true });
async function fill(page, name, { slot = "16:25", people = 1 } = {}) {
  await page.getByRole("button", { name: "Book", exact: true }).click();
  const radio = sheet(page).getByRole("radio", { name: new RegExp(slot) });
  if (!(await radio.isChecked())) await sheet(page).locator(".slot", { hasText: slot }).click();
  for (let i = 1; i < people; i++) await sheet(page).getByRole("button", { name: "One more" }).click();
  await sheet(page).getByRole("button", { name: /^Next/ }).click();
  await sheet(page).getByLabel("Name for the ticket").fill(name);
}
const printed = (page) => page.getByRole("dialog", { name: "Your ticket" }).waitFor({ timeout: 40000 });
const checking = (page) => sheet(page).getByText("We are checking your booking").waitFor();
const saved = (page) => page.evaluate(() => JSON.parse(Object.entries(localStorage).find(([k]) => k.includes(".booking@"))?.[1] ?? "null"));
const same = (sent) => assert.equal(new Set(sent.map((s) => JSON.stringify(s))).size, 1, "every try has the same id and details");
const until = async (done) => { for (let i = 0; i < 150 && !(await done()); i++) await new Promise((r) => setTimeout(r, 100)); assert.ok(await done()); };

describe("booking", { skip, concurrency: 4 }, () => {
test("case 1: a double tap makes one ticket", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case one", { people: 2 });
  assert.equal(await page.getByText("Demo payment: no money is charged").count(), 1);
  // Two taps in the same moment, before the page can draw the locked button.
  await bookButton(page).evaluate((b) => { b.click(); b.click(); });
  await printed(page);
  assert.equal(desk.tickets("Case one").length, 1);
  assert.equal(line.sent.length, 1);
  assert.equal(desk.tickets("Case one")[0].quantity, 2);
  assert.equal(await saved(page), null);
});
test("case 2: the connection is lost after the server saved it", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case two");
  line.mode = "lose";
  await bookButton(page).click();
  await checking(page);
  assert.equal(desk.tickets("Case two").length, 1, "the server has it, the phone does not know");
  const field = sheet(page).getByLabel("Name for the ticket");
  assert.equal(await field.getAttribute("readonly"), "");
  assert.equal(await sheet(page).getByRole("button", { name: "Change" }).count(), 0);
  assert.equal((await saved(page)).body.requestId, line.sent[0].requestId);
  await until(() => line.sent.length >= 2);
  line.mode = "ok";
  await printed(page);
  same(line.sent);
  assert.equal(desk.tickets("Case two").length, 1);
});
test("case 3: the app is closed while sending, and finishes when it opens again", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case three", { people: 3 });
  line.mode = "hold";
  await bookButton(page).click();
  await until(() => line.answers.length === 1);
  const kept = await saved(page);
  assert.deepEqual(kept.body, line.sent[0], "saved on the phone before the answer");
  const context = page.context();
  await page.close();
  line.mode = "ok";
  const again = await context.newPage();
  await again.addInitScript((u) => localStorage.setItem("CapacitorStorage.server", u), line.url);
  await again.goto(app.base + "/", { timeout: 45000 });
  await printed(again);
  same(line.sent);
  assert.equal(line.sent.length, 2);
  assert.equal(desk.tickets("Case three").length, 1);
});
test("case 4: Try again pressed twice", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case four");
  line.mode = "lose";
  await bookButton(page).click();
  await checking(page);
  line.mode = "ok";
  await sheet(page).getByRole("button", { name: /Try again|Checking/ }).evaluate((b) => { b.click(); b.click(); });
  await printed(page);
  same(line.sent);
  assert.equal(desk.tickets("Case four").length, 1);
});
test("a server error, a proxy page and a wrong answer all stay unknown", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case five");
  const answers = [[500, '{"error":"server_error","message":"x"}'], [502, "<html>"], [200, '{"ok":true}']];
  let tries = 0;
  await page.route("**/api/bookings", (route) => {
    const next = route.request().method() === "POST" && answers[tries++];
    return next ? route.fulfill({ status: next[0], body: next[1], contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" } }) : route.continue();
  });
  await bookButton(page).click();
  await checking(page);
  await printed(page);
  assert.ok(tries >= 4);
  assert.equal(line.sent.length, 1);
  assert.equal(desk.tickets("Case five").length, 1);
});
test("a token refused while the answer is unknown never books again as a new device", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Case six");
  line.mode = "lose";
  await bookButton(page).click();
  await checking(page);
  await page.route("**/api/bookings", (route) => route.request().method() === "POST"
    ? route.fulfill({ status: 401, body: '{"error":"unauthorized","message":"Register again."}', contentType: "application/json", headers: { "Access-Control-Allow-Origin": "*" } }) : route.continue());
  await sheet(page).getByText("We could not check your booking").waitFor({ timeout: 15000 });
  assert.equal(desk.tickets("Case six").length, 1);
});
test("two phones book the last place", async (t) => {
  const [a, b] = await Promise.all([phone(t, { event: "last" }), phone(t, { event: "last" })]);
  await Promise.all([fill(a.page, "Last A"), fill(b.page, "Last B")]);
  await Promise.all([a, b].map(({ page }) => bookButton(page).evaluate((x) => x.click())));
  const ends = await Promise.all([a, b].map(({ page }) => Promise.race([
    printed(page).then(() => "ticket"), sheet(page).getByText("This time is full").waitFor({ timeout: 40000 }).then(() => "full"),
  ])));
  assert.deepEqual(ends.sort(), ["full", "ticket"]);
  assert.equal(desk.data().tickets.filter((x) => x.eventId === "last").length, 1);
  const loser = (await sheet(a.page).getByText("This time is full").count()) ? a : b;
  assert.match(await sheet(loser.page).getByLabel("Name for the ticket").inputValue(), /^Last [AB]$/, "the form is kept");
});
test("fewer places than asked, a new id for a new choice, and a started time", async (t) => {
  const { page, line } = await phone(t, { event: "few" });
  await fill(page, "Few", { people: 4 });
  // Someone else buys two just before. The stream is silent, so only the server knows.
  desk.edit((d) => d.tickets.unshift({ ...d.tickets[0], id: "T-x1", eventId: "few", slot: "16:25", quantity: 3, status: "active", holder: "Other", date: "2026-12-29", validFrom: 0, expiresAt: 9e15, name: "Event few", venue: "Hall few" }));
  await bookButton(page).click();
  await sheet(page).getByText("Only 2 places left").waitFor();
  assert.equal(desk.tickets("Few").length, 0);
  await sheet(page).getByRole("button", { name: "Change to 2" }).click();
  await bookButton(page).click();
  await printed(page);
  assert.equal(new Set(line.sent.map((s) => s.requestId)).size, 2);
  assert.deepEqual(desk.tickets("Few").map((x) => x.quantity), [2]);
  await sheet(page).getByRole("button", { name: "Close" }).last().click();
  await sheet(page).waitFor({ state: "detached" });
  await page.getByRole("button", { name: "Book", exact: true }).click();
  assert.equal(await sheet(page).getByRole("radio", { name: /16:25/ }).isDisabled(), true);
  await sheet(page).getByText("Full", { exact: true }).waitFor();
});
test("offline: the form stays, and nothing is sent", async (t) => {
  const { page, line } = await phone(t);
  await fill(page, "Offline");
  line.cut();
  await sheet(page).getByText("Booking needs the internet").waitFor({ timeout: 30000 });
  assert.equal(await bookButton(page).isDisabled(), true);
  assert.equal(await sheet(page).getByLabel("Name for the ticket").inputValue(), "Offline");
  assert.equal(line.sent.length, 0);
});
test("Admin cancels the event, and another sea spot turns Red, while the sheet is open", async (t) => {
  const [off, red] = await Promise.all([phone(t, { event: "off" }), phone(t, { event: "red" })]);
  await Promise.all([fill(off.page, "Off"), fill(red.page, "Red")]);
  const admin = await app.page({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
  t.after(() => admin.context().close());
  await admin.goto(desk.url + "/admin");
  await admin.getByRole("button", { name: "Sign in", exact: true }).first().click();
  await admin.getByText("Local server", { exact: true }).waitFor();
  const menu = (name) => admin.locator("aside").getByRole("button", { name, exact: true }).click();
  await menu("Coastal alerts");
  await admin.getByLabel("Risk").nth(2).selectOption("Red");
  await admin.getByRole("button", { name: "Update reading", exact: true }).nth(2).click();
  await sheet(red.page).getByText(/^(No booking, sea warning|This event is suspended)$/).waitFor();
  await sheet(red.page).getByText(/Do not swim at Jungle Beach/).waitFor();
  assert.equal(await bookButton(red.page).isDisabled(), true);
  assert.equal(await sheet(red.page).getByLabel("Name for the ticket").inputValue(), "Red");

  await menu("Events");
  const row = admin.locator("tr, article, li, .row").filter({ hasText: "Event off" }).last();
  await row.getByRole("button", { name: /cancel/i }).first().click();
  const confirm = admin.locator("dialog[open], [role=dialog], [role=alertdialog]").getByRole("button", { name: "Apply change" });
  await confirm.click();
  await sheet(off.page).getByText("This event is no longer listed").waitFor();
  assert.equal(await bookButton(off.page).isDisabled(), true);
  assert.equal(desk.tickets("Off").length + desk.tickets("Red").length, 0);
});
});
