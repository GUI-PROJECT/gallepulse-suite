import assert from "node:assert/strict";
import { chromium } from "playwright";
const base =
  process.argv[2] ||
  "https://gallepulse-suite.appex-property-developers.workers.dev";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const ctx = await browser.newContext({ reducedMotion: "reduce" }),
    a = await ctx.newPage(),
    w = await ctx.newPage(),
    other = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  for (const p of [a, w, other]) {
    p.setDefaultTimeout(18000);
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) console.log(r.status(), r.url().slice(0, 120));
    });
  }
  const btn = (page, name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  await a.goto(base + "/admin");
  await btn(a, "Sign in");
  await a.getByText("Private demo", { exact: true }).waitFor();
  const target = base + "/web/place/galle-lighthouse";
  await Promise.all([w.goto(target), other.goto(target)]);
  for (const p of [w, other])
    await p
      .getByRole("heading", { name: "Galle Lighthouse", exact: true })
      .waitFor();
  await btn(a, "Edit Galle Lighthouse");
  await a.getByLabel("Listing name").fill("Demo lighthouse audit");
  await btn(a, "Publish");
  const start = Date.now();
  await btn(a, "Publish now");
  await w
    .getByRole("heading", { name: "Demo lighthouse audit", exact: true })
    .waitFor();
  console.log("Hosted publication observed in", Date.now() - start, "ms");
  await w.reload();
  await w
    .getByRole("heading", { name: "Demo lighthouse audit", exact: true })
    .waitFor();
  await other.reload();
  await other
    .getByRole("heading", { name: "Galle Lighthouse", exact: true })
    .waitFor();
  await btn(a.locator("aside"), "Demo controls");
  await btn(a, "Reset demo");
  await btn(a, "Reset all windows");
  await w
    .getByRole("heading", { name: "Galle Lighthouse", exact: true })
    .waitFor();
  assert.deepEqual(errors, []);
  console.log("Persistence, browser isolation, reset passed");
} finally {
  await browser.close();
}
