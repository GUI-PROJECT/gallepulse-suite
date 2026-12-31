import { chromium } from "playwright";
import { preview } from "vite";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir(".test", { recursive: true });
const server = await preview({
  preview: { host: "127.0.0.1", port: 4199, strictPort: true },
});
let browser;
try {
  browser = await chromium.launch({ channel: "chrome" });
  const page = await browser.newPage();
  page.setDefaultTimeout(3500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (!r.url().startsWith("http://127.0.0.1:4199/")) errors.push(r.url());
  });
  const visit = async (path) => {
    await page.goto("http://127.0.0.1:4199/web" + path);
    await page.locator("main").waitFor();
    await page.evaluate(() => document.fonts.ready);
  };
  const click = (selector) => page.locator(selector).first().click();
  const button = (name) =>
    page.getByRole("button", { name, exact: true }).first().click();
  for (const width of [360, 768, 1280]) {
    await page.setViewportSize({ width, height: width === 768 ? 1024 : 800 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of [
      "",
      "/explore",
      "/food",
      "/hotels",
      "/attractions",
      "/beaches",
      "/events",
      "/place/galle-lighthouse",
      "/map",
      "/contact",
    ]) {
      await visit(path);
      assert.ok(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        width + " " + path,
      );
      if (["", "/map", "/place/galle-lighthouse"].includes(path))
        await page.screenshot({
          path: ".test/" + width + path.replaceAll("/", "-") + ".jpg",
          quality: 85,
        });
    }
    console.log("10 routes fit", width);
  }
  await visit("");
  assert.equal(await page.locator(".hero .reel").count(), 1);
  assert.equal(
    await page.locator(".scenePicker,.hero .coast,.hero .fort").count(),
    0,
  );
  assert.match(
    await page.locator(".hero .caption").innerText(),
    /Galle Lighthouse/,
  );
  await page.locator("input").fill("Lloyd");
  await click(".results a");
  assert.equal(await page.locator("h1").innerText(), "Lloyd Tower");
  await button("Next photo");
  await button("Add to trip");
  await click(".detail .save");
  await page.reload();
  await button("Plan a trip");
  await page.getByRole("dialog").getByText("1. Lloyd Tower").waitFor();
  await button("Close");
  await click(".saved");
  await click("dialog .stop a");
  await visit("/food");
  await page.selectOption('[aria-label="All diets"]', "vegetarian");
  await page.getByLabel("Open now").check();
  assert.equal(await page.locator(".card").count(), 2);
  await click(".card a");
  await button("Back");
  await page.waitForURL(/diet=vegetarian&open=1/);
  await button("Map view");
  await page.locator(".mapbox").waitFor();
  await visit("/map");
  await click("button.pin");
  await click(".cluster a");
  await page.locator(".gallery").waitFor();
  await visit("/contact");
  await page.fill("[name=name]", "Test Visitor");
  await page.fill("[name=email]", "visitor@example.com");
  await page.fill("textarea", "Sample visitor enquiry");
  await button("Save enquiry");
  await page.getByRole("status").waitFor();
  assert.ok(
    await page.evaluate(() =>
      Object.keys(localStorage).some((k) =>
        k.startsWith("gallepulse.enquiry."),
      ),
    ),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Passed lighthouse hero, search, gallery, trip, saved, filters, history, maps, local enquiry and local-only request checks",
  );
} finally {
  await browser?.close();
  server.httpServer.close();
}

const offlineBrowser = await chromium.launch({ channel: "chrome" });
try {
  const p = await offlineBrowser.newPage({ reducedMotion: "no-preference" });
  p.setDefaultTimeout(3500);
  const failed = [];
  p.on("requestfailed", (r) => failed.push(r.url()));
  p.on("pageerror", (e) => failed.push(e.message));
  await p.goto(new URL("../dist/GallePulse.html", import.meta.url).href);
  await p.locator(".tideIntro").waitFor({ state: "detached", timeout: 9000 });
  assert.equal(await p.locator(".hero .reel").count(), 1);
  assert.equal(
    await p.locator(".scenePicker,.hero .coast,.hero .fort").count(),
    0,
  );
  assert.match(
    await p.locator(".hero .caption").innerText(),
    /Galle Lighthouse/,
  );
  await p
    .locator(".flight.ready, .lighthouse-study video.decoded")
    .waitFor({ timeout: 10000 });
  await p
    .locator(".stairRail")
    .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
  await p.locator(".categories a").first().click();
  await p.locator(".card a").first().click();
  await p.getByRole("button", { name: "Add to trip" }).click();
  await p.reload();
  await p.getByText("Remove from trip").waitFor();
  await p.evaluate(() => document.fonts.ready);
  assert.deepEqual(failed, []);
  console.log("Offline file navigation and reload passed");
} finally {
  await offlineBrowser.close();
}
