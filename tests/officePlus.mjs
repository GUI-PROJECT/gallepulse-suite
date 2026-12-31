import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  ctx = await b.newContext({ viewport: { width: 1280, height: 850 } }),
  url = process.argv[2] || "http://127.0.0.1:5176";
ctx.setDefaultTimeout(7500);
const a = await ctx.newPage(),
  d = await ctx.newPage(),
  w = await ctx.newPage(),
  errors = [];
for (const p of [a, d, w]) p.on("pageerror", (e) => errors.push(e.message));
const btn = (p, name) => p.getByRole("button", { name, exact: true }).click();
const nav = (p, name) => btn(p.locator("aside"), name);
try {
  await Promise.all([
    a.goto(url + "/admin"),
    d.goto(url + "/admin"),
    w.goto(url + "/web/place/galle-lighthouse"),
  ]);
  await btn(a, "Sign in");
  await btn(d, "Sign in");
  await nav(d, "Demo controls");
  await a.bringToFront();
  await btn(a, "Add listing");
  await a.keyboard.press("Escape");
  await a.waitForFunction(
    () => document.activeElement?.innerText === "Add listing",
  );
  await a.keyboard.press("Control+k");
  await a.getByLabel("Command search").fill("Galle Lighthouse");
  await a.keyboard.press("Enter");
  await a.getByLabel("Listing name").fill("Unfinished draft");
  await btn(d, "Simulate incoming SOS");
  await a.locator(".sheet .warn").click();
  await btn(a, "Acknowledge");
  await a
    .getByText(/Officer · Amaya/)
    .first()
    .waitFor();
  await btn(a, "Dispatch");
  await a.getByLabel("Closing note").fill("Closed for test");
  await btn(a, "Resolve");
  await a.locator(".officePanel").waitFor({ state: "detached" });
  assert.equal(
    await a.getByLabel("Listing name").inputValue(),
    "Unfinished draft",
  );
  console.log("Focus, search and in-editor SOS passed");
  await btn(a, "Publish");
  await btn(d, "Reset demo");
  await btn(d, "Reset all windows");
  await a.waitForFunction(() => !document.querySelector("dialog"));
  await a.getByText("Office overview").waitFor();
  assert.equal(await w.getByText("Unfinished draft").count(), 0);
  const ok = await d.evaluate(async () => {
    const store = await import("/src/data.js");
    try {
      await store.updateCatalog(() => {}, { generation: 0 });
      return false;
    } catch (e) {
      if (!e.message.includes("reset")) throw e;
    }
    const rev = store.demo.revision;
    const actionId = crypto.randomUUID();
    await Promise.all(
      [0, 1].map(() => store.updateCatalog(() => {}, { actionId })),
    );
    return store.demo.revision === rev + 1;
  });
  assert.ok(ok);
  console.log("Reset invalidation and duplicate action checks passed");
  await nav(a, "Operations map");
  await a.getByLabel("Map selection").selectOption("galle-lighthouse");
  await btn(a, "Inspect");
  await a.getByLabel("Listing name").waitFor();
  await btn(a, "Close editor");
  await nav(a, "Events");
  await a.locator(".agenda summary").click();
  await a.locator(".month button").nth(28).click();
  await a.getByText("Rampart Walk", { exact: false }).first().waitFor();
  await nav(a, "Reviews");
  await a.getByLabel("Review status").selectOption("pending");
  await btn(a, "Approve");
  await w
    .getByText(/4.3 \(3\)/)
    .first()
    .waitFor();
  await nav(a, "Reports & log");
  await a.getByLabel("Report chart").selectOption("Staff activity");
  await a.locator(".series i").waitFor();
  const [csv] = await Promise.all([
    a.waitForEvent("download"),
    a.getByText("Export CSV").click(),
  ]);
  assert.ok(csv.suggestedFilename().endsWith(".csv"));
  await nav(a, "Tickets");
  await btn(a, "Print preview");
  await a.emulateMedia({ media: "print" });
  assert.ok(await a.locator(".pass svg").first().isVisible());
  await a.emulateMedia({ media: "screen" });
  console.log("Map, event calendar, reviews, export and pass preview passed");
  await a.setViewportSize({ width: 390, height: 844 });
  await a.locator(".mode").click();
  await a.waitForTimeout(800);
  for (const name of [
    "Overview",
    "All listings",
    "Operations map",
    "Reviews",
    "Tickets",
    "Reports & log",
    "Coastal alerts",
    "Demo controls",
  ]) {
    await btn(a, "Toggle navigation");
    await nav(a, name);
    await a.waitForTimeout(370);
    assert.equal(
      await a.evaluate(() => document.documentElement.scrollWidth),
      390,
      name,
    );
  }
  assert.deepEqual(errors, []);
  console.log("Narrow-screen navigation passed");
} finally {
  await b.close();
}
