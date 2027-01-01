import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const ctx = await browser.newContext({
  viewport: { width: 1280, height: 810 },
  deviceScaleFactor: 0.75,
  reducedMotion: "reduce",
  colorScheme: "dark",
});
const a = await ctx.newPage(),
  w = await ctx.newPage(),
  url = process.argv[2] || "http://127.0.0.1:5176";
const errors = [];
for (const p of [a, w]) {
  p.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  p.setDefaultTimeout(6000);
  p.on("dialog", (d) => d.accept());
}
const press = (s) =>
  a.getByRole("button", { name: s, exact: true }).first().click();
const nav = (s) =>
  a.locator("aside").getByText(s, { exact: true }).first().click();
try {
  await w.goto(url + "/web/events");
  await a.goto(url + "/admin");
  await press("Sign in");
  await a.locator(".stats").waitFor();
  await a.screenshot({ path: "review/office-dark.jpg", quality: 90 });
  await nav("Events");
  await press("Add event");
  await a.getByLabel("Event name").fill("Fort evening test");
  await a.getByLabel("Venue", { exact: true }).fill("Fort Ramparts");
  await a.getByLabel("Description").fill("A sample guided walk");
  await a.getByLabel("Latitude").fill("6.0245517");
  await a.getByLabel("Longitude").fill("80.219373");
  await press("Publish");
  await press("Publish now");
  await a.getByText(/Venue conflict/).waitFor();
  await a.getByLabel("Start 1").fill("19:00");
  await press("Publish");
  await press("Publish now");
  await w
    .getByText("Fort evening test", { exact: true })
    .first()
    .waitFor({ timeout: 1000 });
  await w.getByText("Fort evening test", { exact: true }).first().click();
  await w.locator(".geoLink").waitFor();
  assert.match(
    await w.locator(".geoLink").first().getAttribute("href"),
    /6.0245517%2C80.219373/,
  );
  await ctx.route("https://www.google.com/**", (r) =>
    r.fulfill({ status: 200, body: "Map destination test" }),
  );
  const popup = ctx.waitForEvent("page");
  await w.locator(".geoLink").first().click();
  const other = await popup;
  await other.waitForLoadState();
  assert.match(other.url(), /^https:\/\/www.google.com\/maps\/search/);
  await other.close();
  console.log("Event conflict, publication and Maps popup passed");
  await press("Sign out");
  await a.locator(".persona").last().click();
  await press("Sign in");
  await press("Edit Galle Lighthouse");
  await a.getByLabel("Listing name").fill("Test lighthouse proposal");
  await press("Submit for approval");
  await a.locator(".sheet").waitFor({ state: "detached" });
  await w.goto(url + "/web/place/galle-lighthouse");
  await w
    .getByRole("heading", { name: "Galle Lighthouse", exact: true })
    .waitFor();
  await press("Sign out");
  await press("Sign in");
  await press("Edit Test lighthouse proposal");
  await press("Approve & publish");
  await press("Publish now");
  await w
    .getByRole("heading", { name: "Test lighthouse proposal" })
    .waitFor({ timeout: 1000 });
  console.log("Editor proposal and administrator approval passed");
  const offline = new URL(
    "../../gallepulse-admin/dist/GallePulse-Admin.html",
    import.meta.url,
  ).href;
  await a.goto(offline).catch((e) => {
    if (!String(e).includes("ERR_ABORTED")) throw e;
  });
  await a.waitForURL(/GallePulse-Admin\.html/);
  await press("Sign in");
  await press("Edit Galle Lighthouse");
  await a.waitForFunction(
    () => document.querySelector(".ground img")?.naturalWidth > 0,
  );
  assert.deepEqual(errors, []);
  console.log("Offline admin and street map passed");
} catch (e) {
  await a.screenshot({ path: "review/council-error.jpg" }).catch(()=>{});
  throw e;
} finally {
  await browser.close();
}
