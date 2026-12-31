import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const w of [1280, 390]) {
    const p = await b.newPage({
      viewport: { width: w, height: 820 },
      deviceScaleFactor: w === 1280 ? 0.55 : 1,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const snap = async (name) =>
      p.screenshot({
        path: "review/passage-" + name + w + ".jpg",
        quality: 90,
      });
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web", {
      waitUntil: "domcontentloaded",
    });
    p.setDefaultTimeout(6000);
    await p.locator(".chartSheet canvas").waitFor();
    await p.waitForTimeout(720);
    await snap("load");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    if (await p.locator(".hero .down").isVisible()) {
      await p.locator(".hero .down").click();
      await p.locator(".crossing").waitFor();
      await p.locator(".crossing").waitFor({ state: "detached" });
      assert.ok(await p.evaluate(() => scrollY > 200));
    } else
      await p
        .locator(".stairRail")
        .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await p.waitForTimeout(800);
    await snap("deck");
    await p.locator(".choices button").nth(1).click();
    await p.waitForTimeout(1090);
    await snap("next");
    await p.locator(".directory .textlink").click();
    await p.locator(".crossing").waitFor();
    await p.waitForTimeout(345);
    await snap("move");
    await p.locator(".sub").waitFor();
    await p.locator(".crossing").waitFor({ state: "detached" });
    await p.goBack();
    await p.locator(".crossing").waitFor();
    await p.locator(".discover").waitFor();
    await p.locator(".crossing").waitFor({ state: "detached" });
    await p.evaluate(() =>
      scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "instant",
      }),
    );
    await p.waitForSelector(".shoreline[data-landed]");
    await p.getByRole("button", { name: "Back to top" }).click();
    await p.locator(".crossing").waitFor();
    await p.locator(".crossing").waitFor({ state: "detached" });
    assert.ok(await p.evaluate(() => scrollY < 2));
    assert.deepEqual(errors, []);
    console.log(w, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
