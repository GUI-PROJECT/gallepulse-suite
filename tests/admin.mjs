import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const ctx = await b.newContext({
  viewport: { width: 1366, height: 850 },
  deviceScaleFactor: 0.75,
  reducedMotion: "reduce",
});
const admin = await ctx.newPage(),
  web = await ctx.newPage(),
  url = process.argv[2] || "http://127.0.0.1:5176";
let errors = [];
for (const p of [admin, web]) {
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  p.on("dialog", (d) => d.accept());
  p.setDefaultTimeout(4200);
}
const btn = (name) =>
  admin.getByRole("button", { name, exact: true }).first().click();
const side = (name) =>
  admin.locator("aside").getByText(name, { exact: true }).first().click();
const snap = async (name, p = admin) => {
  await p.waitForTimeout(320);
  await p.screenshot({ path: "review/office-" + name + ".jpg", quality: 92 });
};
try {
  await admin.goto(url + "/admin");
  await admin.locator(".staffLogin").waitFor();
  await snap("login");
  await btn("Sign in");
  await snap("dashboard");
  await web.goto(url + "/web/food");
  await web.locator(".card").first().waitFor();
  await side("Locations");
  await btn("Edit Galle Lighthouse");
  await snap("edit");
  assert.ok(
    (await admin.locator(".geoLink").first().getAttribute("href")).includes(
      "6.0245517",
    ),
  );
  await btn("Close editor");
  await side("Restaurants");
  await btn("Add restaurant");
  await admin.getByLabel("Listing name").fill("Pearl Café");
  await admin.getByLabel("Area or address").fill("Pedlar Street");
  await admin
    .getByLabel("Description")
    .fill("A sample café for the council demo.");
  await admin.locator(".ground").click({ position: { x: 150, y: 120 } });
  await btn("Save draft");
  await admin.locator("dialog").waitFor({ state: "detached" });
  assert.equal(await web.getByText("Pearl Café").count(), 0);
  await btn("Edit Pearl Café");
  await btn("Publish");
  await btn("Publish now");
  await web
    .getByText("Pearl Café", { exact: true })
    .first()
    .waitFor({ timeout: 1000 });
  await web.getByText("Pearl Café", { exact: true }).first().click();
  await web.locator(".geoLink").waitFor();
  await web
    .locator(".mapbox")
    .evaluate((e) => e.scrollIntoView({ block: "center" }));
  await snap("map", web);
  await admin
    .locator("tr")
    .filter({ hasText: "Pearl Café" })
    .getByText("Hide")
    .click();
  await btn("Apply change");
  await web.getByText("Place unavailable").waitFor({ timeout: 1000 });
  console.log("Draft, publish, map and hide passed");
  await side("Tickets");
  await btn("Issue ticket");
  await admin.getByText(/T-1004 ·/).waitFor();
  await snap("pass");
  await btn("Simulate scan");
  await admin.getByText(/T-1004 · used/).waitFor();
  await btn("Simulate scan");
  await admin.getByText(/Already used/).waitFor();
  await admin.getByLabel("Quantity").fill("50");
  await btn("Issue ticket");
  await admin.getByText(/available seats/).waitFor();
  await web.goto(url + "/web/events");
  await side("Coastal alerts");
  await admin.getByLabel("Risk").first().selectOption("Red");
  await btn("Update reading");
  await web
    .locator(".card")
    .filter({ hasText: "Flag Rock Jumpers" })
    .getByText(/Suspended/)
    .waitFor({ timeout: 1000 });
  console.log("Ticket checks, suspension and sync passed");
  await side("Demo controls");
  await btn("Simulate incoming SOS");
  await admin.locator(".warn").first().click();
  await btn("Acknowledge");
  await btn("Dispatch");
  await admin.getByLabel("Closing note").fill("Demo complete");
  await btn("Resolve");
  for (const s of [
    "Enquiries",
    "Events",
    "Reviews",
    "Beacons & offers",
    "Staff roles",
    "Reports & log",
    "Hotels",
    "All listings",
    "Overview",
  ])
    await side(s);
  await btn("Sign out");
  await admin.locator(".persona").last().click();
  await btn("Sign in");
  assert.equal(await admin.getByText("SOS queue").count(), 0);
  await btn("Edit Galle Lighthouse");
  assert.equal(await admin.getByText("Publish", { exact: true }).count(), 0);
  assert.deepEqual(errors, []);
  console.log("Admin tests passed");
} catch (e) {
  await snap("error");
  throw e;
} finally {
  await b.close();
}
