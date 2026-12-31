import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("review", { recursive: true });
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1350, 390]) {
    const touch = width === 390;
    const page = await browser.newPage({
      viewport: { width, height: touch ? 844 : 780 },
      hasTouch: touch,
    });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on("console", (msg) => {
      if (
        msg.type() === "warning" &&
        /INVALID_OPERATION|INVALID_VALUE|texSubImage/i.test(msg.text())
      )
        errors.push(msg.text());
    });
    page.on("pageerror", (err) => errors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") errors.push(msg.text().slice(0, 240));
    });
    await page.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await page.locator(".category").first().waitFor();
    await page.keyboard.press("Escape");
    await page.locator(".discover").evaluate((el) =>
      window.scrollTo({
        top: el.getBoundingClientRect().top + scrollY - 86,
        behavior: "instant",
      }),
    );
    await page.waitForTimeout(500);
    const labelsInside = () =>
      page.locator('[data-order="0"] .category').evaluateAll((tiles) =>
        tiles.every((t) => {
          const rect = t.getBoundingClientRect();
          return [".catlabel h3", ".categoryIcon"].every((k) => {
            const label = t.querySelector(k).getBoundingClientRect();
            return (
              label.top >= rect.top &&
              label.bottom <= rect.bottom &&
              label.left >= rect.left &&
              label.right <= rect.right
            );
          });
        }),
      );
    assert.ok(await labelsInside());
    const tile = page.locator(".category").first();
    assert.equal(
      await page
        .locator("header")
        .evaluate((el) => el.getBoundingClientRect().top),
      0,
    );
    await page
      .locator(".spotlight")
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    await page.waitForFunction(() => {
      const v = document.querySelector(".featurePhoto video");
      return (
        v.autoplay &&
        v.loop &&
        v.playsInline &&
        v.muted &&
        !v.controls &&
        !v.paused &&
        v.currentTime > 0.2
      );
    });
    assert.equal(
      await page
        .locator("header")
        .evaluate((el) => el.getBoundingClientRect().top),
      0,
    );
    await page
      .locator(".stairRail")
      .evaluate((el) => el.scrollIntoView({ behavior: "instant" }));
    // Re-enter at the first step. Scrolling the sticky child into view from
    // the next section lands on the fourth step.
    await page.waitForSelector('.categories [data-order="0"] a[href$="/attractions"]');
    await page.waitForTimeout(1040);
    if (touch) {
      await page.getByLabel("Next category").tap();
      await page.waitForSelector(
        '.categories [data-order="0"] a[href$="/beaches"]',
      );
      await page.getByLabel("Previous category").tap();
      await page.waitForTimeout(1050);
    }
    if (!touch) {
      for (let i of [2, 3, 1, 0]) {
        await page.locator(".choices button").nth(i).click();
        await page.waitForTimeout(990);
        const el = page.locator(".category").nth(i);
        const rect = await el.boundingBox();
        await page.mouse.move(
          rect.x + rect.width * 0.85,
          rect.y + rect.height * 0.26,
        );
        await el.locator("canvas.depthLens").waitFor();
        await page.mouse.move(
          rect.x + rect.width * 0.62,
          rect.y + rect.height * 0.41,
          { steps: 8 },
        );
        await page.waitForTimeout(110);
        assert.equal(await page.locator(".depthLens").count(), 1);
        assert.ok(await labelsInside());
      }
    }
    await page.screenshot({
      path: "review/cards-" + width + ".jpg",
      quality: 94,
    });
    await page.waitForTimeout(650);
    if (touch) await tile.tap();
    else await tile.click();
    await page.waitForSelector(".sub .card");
    await page.waitForFunction(
      () => !document.documentElement.classList.contains("diving"),
    );
    const card = page.locator(".sub .card").first();
    if (!touch) await card.hover({ position: { x: 50, y: 140 } });
    await page.waitForTimeout(540);
    await page.screenshot({
      path: "review/listings-" + width + ".jpg",
      quality: 92,
    });
    const save = card.locator(".save");
    if (touch) await save.tap();
    else await save.click();
    assert.equal(await save.getAttribute("aria-pressed"), "true");
    const link = card.locator("a");
    if (touch) await link.tap();
    else await link.click();
    await page.waitForSelector(".gallery");
    await page.waitForFunction(
      () => !document.documentElement.classList.contains("diving"),
    );
    assert.equal(await page.locator("h1").innerText(), "Galle Lighthouse");
    assert.deepEqual(errors, []);
    console.log(
      "Passed category layers, navigation, save and gallery at",
      width,
    );
    await page.close();
  }
} finally {
  await browser.close();
}
