import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, mode] of [
    [1366, 768, "light"],
    [390, 844, "dark"],
    [320, 568, "light"],
    [844, 390, "dark"],
    [1440, 900, "dark"],
    [390, 844, "light"],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      colorScheme: mode,
      deviceScaleFactor: width > 700 ? 0.55 : 1,
      hasTouch: width < 900,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      const gain = AudioContext.prototype.createGain;
      AudioContext.prototype.createGain = function () {
        const g = gain.call(this);
        window.surf = g;
        return g;
      };
    });
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p.waitForTimeout(690);
    const shot = (n) =>
      p.screenshot({ path: ".test/" + mode + width + n + ".jpg", quality: 90 });
    await shot("single");
    for (const selector of [".down", ".controls .caption"]) {
      const bounds = await p.locator(selector).boundingBox();
      assert.ok(
        bounds.x >= 0 && bounds.x + bounds.width <= width,
        selector + " outside viewport " + width,
      );
    }
    await p.keyboard.press("Shift");
    const go = async (f) => {
      await p.evaluate((f) => {
        const r = document.querySelector(".beachRun");
        scrollTo({
          top:
            scrollY +
            r.getBoundingClientRect().top -
            innerHeight +
            f * Math.min(r.offsetHeight, innerHeight * 0.78),
          behavior: "instant",
        });
      }, f);
      await p.waitForTimeout(900);
    };
    await go(0.03);
    await shot("wide");
    const links = p.locator(".siteIndex>div").first();
    const alpha = () =>
      links.evaluate((el) => Number(getComputedStyle(el).opacity));
    const a = await alpha();
    await go(0.46);
    const b = await alpha();
    await go(1.7);
    await shot("end");
    const c = await alpha();
    const read = () =>
      p.evaluate(() => [
        window.surf?.gain.value,
        document.documentElement.scrollWidth,
        Math.round(
          document.querySelector(".siteIndex").getBoundingClientRect().top,
        ),
      ]);
    console.log(width, mode, [a, b, c], await read(), errors);
    assert.ok(a < 0.01 && b > 0.1 && b < 0.95 && c > 0.99);
    assert.ok((await read())[0] > 0.05 && (await read())[1] === width);
    await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
    await p.waitForTimeout(1550);
    assert.ok((await read())[0] < 0.005);
    assert.deepEqual(errors, []);
    assert.equal(await p.locator(".surfSound,.scenePicker").count(), 0);
    await p.close();
  }
} finally {
  await browser.close();
}
