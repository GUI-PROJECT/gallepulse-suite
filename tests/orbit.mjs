import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390, 360, 768]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 360 ? 720 : 820 },
      hasTouch: width < 800,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    const rail = p.locator(".storyRail");
    await rail.waitFor();
    await p.keyboard.press("Escape");
    await p.waitForTimeout(950);
    const [start, length] = await rail.evaluate((el) => [
      scrollY +
        el.getBoundingClientRect().top -
        parseFloat(getComputedStyle(el).getPropertyValue("--inset")),
      parseFloat(getComputedStyle(el).getPropertyValue("--distance")),
    ]);
    console.log(width, start, length);
    assert.ok(length > 0);
    const panel = p.locator(".spotlight");
    const go = (y) =>
      p.evaluate((top) => scrollTo({ top, behavior: "instant" }), y);
    let height;
    for (const i of [0, 1, 2, 1, 0]) {
      await go(start + (length * i) / 2);
      await p.waitForSelector('.spotlight[data-pick="' + i + '"]', {
        timeout: 2400,
      });
      await p.waitForTimeout(180);
      const rect = await panel.boundingBox();
      console.log(i, rect.y, rect.height);
      if (!height) height = rect.height;
      assert.ok(Math.abs(height - rect.height) < 2);
      assert.ok(rect.y >= 68 && rect.y + rect.height <= 821);
      if (i === 1 && width !== 360) {
        await p.waitForTimeout(930);
        await p.screenshot({
          path: "review/picks-" + width + ".jpg",
          quality: 89,
        });
      }
    }
    await p.locator(".storyNav button").last().click();
    await p.waitForTimeout(1100);
    assert.equal(await panel.getAttribute("data-pick"), "2");
    await go(start + length + 240);
    await p.waitForTimeout(160);
    assert.ok((await panel.boundingBox()).y < 68);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForTimeout(150);
    assert.equal(await rail.getAttribute("class"), "storyRail");
    await p.locator(".storyNav button").first().click();
    assert.equal(await panel.getAttribute("data-pick"), "0");
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
