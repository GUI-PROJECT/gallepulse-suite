import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, height] of [
    [390, 844],
    [1366, 820],
    [320, 568],
    [844, 390],
  ]) {
    const p = await browser.newPage({
      viewport: { width, height },
      hasTouch: width < 900,
      colorScheme: width === 390 ? "dark" : "light",
      deviceScaleFactor: width > 800 ? 0.58 : 1,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    assert.equal(await p.locator(".compassRail").count(), 2);
    for (const i of [0, 1]) {
      const rail = p.locator(".compassRail").nth(i);
      const [top, step, n] = await rail.evaluate((el) => [
        scrollY +
          el.getBoundingClientRect().top -
          parseFloat(el.style.getPropertyValue("--rest")),
        parseFloat(el.style.getPropertyValue("--step")),
        el.querySelectorAll(".compassView").length,
      ]);
      console.log(width, i, n, step);
      assert.ok(step > 0);
      const card = rail.locator(".compassCard");
      const move = async (v) => {
        await p.evaluate(
          (y) => scrollTo({ top: y, behavior: "instant" }),
          top + step * v,
        );
        await p.waitForTimeout(590);
      };
      for (const v of [0, 0.48, 1, n - 1, 0]) {
        await move(v);
        const pos = await card.boundingBox();
        assert.ok(pos.y >= 65 && pos.y + pos.height <= height + 1);
        assert.equal(
          await card
            .locator(".compassPicks [aria-pressed=true]")
            .getAttribute("aria-label"),
          await card
            .locator(".compassPicks button")
            .nth(Math.round(v))
            .getAttribute("aria-label"),
        );
        if (v === 0.48) {
          const turns = await card
            .locator(".compassView")
            .first()
            .evaluate((el) =>
              [...el.querySelectorAll("img")].map(
                (img) => new DOMMatrix(getComputedStyle(img).transform).b,
              ),
            );
          if (!i) assert.ok(turns[1] * turns[2] < 0);
          else {
            assert.equal(turns.length, 1);
            const reveal = await card
              .locator(".compassView")
              .nth(1)
              .evaluate((el) => getComputedStyle(el).maskImage);
            assert.match(reveal, /radial-gradient/);
          }
        }
        if (v >= 0)
          await p.screenshot({
            path: "review/turn-" + width + "-" + i + "-" + v + ".jpg",
            quality: 88,
          });
      }
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForTimeout(200);
    assert.equal(await p.locator(".compassRail.pinned").count(), 0);
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await browser.close();
}
