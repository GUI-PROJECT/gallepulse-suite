import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height, theme] of [
    [320, 568, "light"],
    [1366, 820, "light"],
    [390, 844, "dark"],
    [1280, 800, "dark"],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      deviceScaleFactor: width > 900 ? 0.43 : 0.84,
      colorScheme: theme,
      hasTouch: width < 900,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await p.waitForSelector(".tideIntro", { state: "detached" });
    const [run, start, travel] = await p.evaluate(() => {
      let a = document.querySelector(".approach"),
        r = document.querySelector(".stairRail");
      return [
        parseFloat(a.style.getPropertyValue("--run")),
        r.getBoundingClientRect().top +
          scrollY -
          parseFloat(r.style.getPropertyValue("--top")),
        parseFloat(r.style.getPropertyValue("--travel")),
      ];
    });
    console.log(width, run, start, travel);
    const shot = async (n) =>
      p.screenshot({
        path: "review/arrival" + width + "-" + n + ".jpg",
        quality: 85,
      });
    const move = async (y) => {
      await p.evaluate((y) => scrollTo({ top: y, behavior: "instant" }), y);
      await p.waitForTimeout(720);
    };
    for (let x of [0.68, 0.735, 0.8, 0.92, 1]) {
      await move(x * run);
      await shot(x);
    }
    assert.ok(travel > 0);
    for (let x of [0.36, 0.65, 1, 2, 3, 0.36, 0]) {
      await move(start + (x * travel) / 3);
      const angle = await p
        .locator(".categories")
        .evaluate((el) =>
          parseFloat(getComputedStyle(el).getPropertyValue("--turn")),
        );
      console.log(x, angle);
      if (x % 1) assert.ok(angle > 0 && angle < 1);
      else assert.ok(Math.abs(angle - x) < 0.04);
      await shot("turn" + x);
    }
    await move(0.8 * run);
    await shot("reverse");
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
