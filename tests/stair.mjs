import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390, 360, 768]) {
    const p = await b.newPage({
      viewport: { width, height: width === 360 ? 720 : 820 },
    });
    await p.goto(new URL("../dist/GallePulse.html", import.meta.url).href);
    const rail = p.locator(".stairRail");
    await rail.waitFor();
    await p.keyboard.press("Escape");
    await p.waitForTimeout(660);
    const [start, length, height] = await rail.evaluate((el) => [
      scrollY +
        el.getBoundingClientRect().top -
        parseFloat(el.style.getPropertyValue("--top")),
      parseFloat(el.style.getPropertyValue("--travel")),
      el.firstElementChild.offsetHeight,
    ]);
    console.log(width, start, length, height);
    assert.ok(length > 0);
    for (const i of [0, 1, 2, 3, 2, 1, 0]) {
      await p.evaluate(
        (top) => scrollTo({ top, behavior: "instant" }),
        start + (length * i) / 3,
      );
      await p
        .locator(".choices button")
        .nth(i)
        .evaluate((el) => el.getAttribute("aria-pressed"));
      await p.waitForFunction(
        (i) =>
          document
            .querySelectorAll(".choices button")
            [i].getAttribute("aria-pressed") === "true",
        i,
        { timeout: 2200 },
      );
      if (i === 0 || i === 3) {
        await p.waitForTimeout(1100);
        await p.screenshot({
          path: "review/stair-" + width + "-" + i + ".jpg",
          quality: 90,
        });
      }
    }
    await p.close();
  }
} finally {
  await b.close();
}
