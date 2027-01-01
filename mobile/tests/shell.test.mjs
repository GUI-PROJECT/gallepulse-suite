import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { start, tab, title } from "./browser.mjs";

let app;
before(async () => { app = await start(); });
after(() => app.stop());
const open = async (path, options) => {
  const page = await app.page(options);
  await page.goto(app.base + path);
  return page;
};
const theme = (page) => page.evaluate(() => document.documentElement.dataset.theme);
const sunset = new Date("2027-01-01T17:59:30+05:30");

test("the header SOS hides only on the SOS screen and nothing moves", async () => {
  for (const big of [false, true]) {
    const page = await open("/map");
    if (big) await page.addStyleTag({ content: "html{font-size:200%}" });
    const sos = page.locator(".sos-button");
    const height = () => page.locator(".top").evaluate((e) => e.getBoundingClientRect().height);
    await title(page, "Around Galle");
    await page.evaluate(() => document.fonts.ready);
    const before = await height();
    await sos.click();
    await title(page, "Need help now?");
    assert.equal(await sos.isVisible(), false);
    assert.equal(await page.getByRole("button", { name: "SOS" }).count(), 0);
    assert.equal(await page.getByRole("button", { name: "Back" }).isVisible(), true);
    assert.equal(await height(), before);
    await page.getByRole("button", { name: "Back" }).click();
    await title(page, "Around Galle");
    assert.equal(await sos.isVisible(), true);
    assert.equal(await height(), before);
  }
  const page = await open("/dev/kit");
  await page.getByRole("button", { name: "Show the error screen" }).click();
  await page.waitForSelector(".failed");
  assert.equal(await page.locator(".sos-button").isVisible(), true);
});
test("SOS calls open the dialler numbers", async () => {
  const page = await open("/sos");
  assert.deepEqual(
    await page.locator("a.call").evaluateAll((l) => l.map((a) => a.href + " " + a.textContent)),
    ["tel:119 Call 119 Police", "tel:1990 Call 1990 Ambulance"],
  );
});
test("Back closes a sheet, goes up, returns to Explore, then leaves", async () => {
  const page = await app.page();
  await page.goto("about:blank");
  await page.goto(app.base + "/");
  await tab(page, "More");
  await page.getByRole("button", { name: "Design kit" }).click();
  await title(page, "Design kit");
  await page.getByRole("button", { name: "Open a sheet" }).click();
  await page.waitForSelector("dialog[open]");
  await page.goBack();
  await page.waitForSelector("dialog", { state: "detached" });
  await title(page, "Design kit");
  await page.goBack();
  await title(page, "More");
  await page.goBack();
  await page.locator("h1", { hasText: "Good " }).waitFor();
  await page.goBack();
  await page.waitForURL("about:blank");
});
test("each tab remembers its page and scroll", async () => {
  const page = await open("/more");
  await page.getByRole("button", { name: "Photo credits" }).click();
  await title(page, "Photo credits");
  await page.evaluate(() => { document.querySelector("main").scrollTop = 500; });
  await page.waitForTimeout(150);
  await tab(page, "Map");
  await title(page, "Around Galle");
  await tab(page, "More");
  await title(page, "Photo credits");
  assert.equal(await page.evaluate(() => document.querySelector("main").scrollTop), 500);
});
test("an error shows Try again and it works", async () => {
  const page = await open("/dev/kit");
  await page.getByRole("button", { name: "Show the error screen" }).click();
  await page.waitForSelector(".failed");
  assert.equal(await page.locator(".tabs").isVisible(), true);
  await page.getByRole("button", { name: "Try again" }).click();
  await title(page, "Design kit");
});
test("18:00 in Galle fades to Night in any phone time zone", async () => {
  for (const timezoneId of ["America/Los_Angeles", "Asia/Colombo"]) {
    const page = await app.page({ timezoneId });
    await page.clock.install({ time: sunset });
    await page.goto(app.base + "/");
    assert.equal(await theme(page), "day");
    await page.clock.runFor(60000);
    assert.equal(await theme(page), "night");
  }
});
test("SOS and typing hold the theme until they end", async () => {
  const page = await app.page();
  await page.clock.install({ time: sunset });
  await page.goto(app.base + "/sos");
  await title(page, "Need help now?");
  await page.clock.runFor(60000);
  assert.equal(await theme(page), "day");
  await page.getByRole("button", { name: "Back" }).click();
  await page.clock.runFor(100);
  assert.equal(await theme(page), "night");
  const typing = await app.page();
  await typing.clock.install({ time: sunset });
  await typing.goto(app.base + "/dev/kit");
  await typing.locator(".field").focus();
  await typing.clock.runFor(60000);
  assert.equal(await theme(typing), "day");
  await typing.locator(".field").blur();
  await typing.clock.runFor(100);
  assert.equal(await theme(typing), "night");
});
test("the Night colour is set before any app code runs", async () => {
  const page = await app.page();
  await page.route(/main\.jsx/, () => {});
  await page.clock.install({ time: new Date("2027-01-01T22:00:00+05:30") });
  await page.goto(app.base + "/", { waitUntil: "commit" });
  await page.waitForSelector("#root", { state: "attached" });
  assert.equal(
    await page.evaluate(() => getComputedStyle(document.documentElement).backgroundColor),
    "rgb(11, 28, 33)",
  );
});
test("the bottom bar hides when the page gets shorter for a keyboard", async () => {
  const page = await open("/dev/kit");
  await page.locator(".field").focus();
  await page.setViewportSize({ width: 360, height: 340 });
  await page.waitForSelector(".tabs", { state: "hidden" });
  await page.setViewportSize({ width: 360, height: 640 });
  await page.waitForSelector(".tabs", { state: "visible" });
});
