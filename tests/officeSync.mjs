import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  ctx.setDefaultTimeout(8000);
  const w = await ctx.newPage(),
    p = await ctx.newPage();
  const errors = [];
  for (const tab of [w, p]) tab.on("pageerror", (e) => errors.push(e.message));
  const u = process.argv[2] || "http://127.0.0.1:5176";
  await Promise.all([
    w.goto(u + "/web/place/galle-lighthouse"),
    p.goto(u + "/admin"),
  ]);
  const click = (name) => p.getByRole("button", { name, exact: true }).click();
  await click("Sign in");
  await click("Edit Galle Lighthouse");
  await p.getByLabel("Listing name").fill("Galle Lighthouse Test");
  await click("Publish");
  await click("Publish now");
  await w
    .getByRole("heading", { name: "Galle Lighthouse Test", exact: true })
    .waitFor();
  await p
    .getByText(/Visitor site updated/)
    .first()
    .waitFor();
  console.log("Visitor rendered change and office received acknowledgement");
  await click("Edit Galle Lighthouse Test");
  await click("Delete");
  await click("Delete listing");
  await w.getByText("Place unavailable").waitFor();
  await p.getByRole("button", { name: /Undo deletion/ }).click();
  await w
    .getByRole("heading", { name: "Galle Lighthouse Test", exact: true })
    .waitFor();
  console.log("Delete and undo passed");
  await click("Beacons & offers");
  await p.locator("select[name=place]").selectOption("galle-lighthouse");
  await p.locator("input[name=start]").fill("15:00");
  await p.locator("input[name=end]").fill("17:00");
  await p.locator("input[name=message]").fill("Sunset tour demo");
  await click("Add offer");
  await p.getByText(/already has an offer/).waitFor();
  console.log("Overlap rejected");
  await p
    .locator(".line")
    .filter({ hasText: "Discover lighthouse history" })
    .getByRole("button", { name: "Stop" })
    .click();
  await p
    .getByText("Discover lighthouse history", { exact: true })
    .waitFor({ state: "detached" });
  await click("Add offer");
  await w.getByText("Sunset tour demo", { exact: true }).waitFor();
  await p
    .locator(".line")
    .filter({ hasText: "Sunset tour demo" })
    .getByRole("button", { name: "Stop" })
    .click();
  await w
    .getByText("Sunset tour demo", { exact: true })
    .waitFor({ state: "detached" });
  console.log("Visitor detail live offer and removal passed");
  await click("Sign out");
  assert.equal(await p.locator(".staffLogin").count(), 1);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
