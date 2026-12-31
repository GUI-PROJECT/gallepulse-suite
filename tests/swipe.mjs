import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [390, 1280]) {
    const p = await browser.newPage({
      viewport: { width, height: 800 },
      hasTouch: true,
    });
    p.setDefaultTimeout(6000);
    p.on("pageerror", console.error);
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await p.locator(".discover").waitFor();
    await p.keyboard.press("Escape");
    await p
      .locator(".discover")
      .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await p.waitForTimeout(500);
    const current = p.locator('.categories [data-order="0"] a');
    const rect = await current.boundingBox();
    const x = rect.x + rect.width * 0.65,
      y = rect.y + rect.height * 0.45;
    if (width < 500) {
      const session = await p.context().newCDPSession(p);
      const send = (type, x) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x ? [{ x, y }] : [],
        });
      await send("touchStart", x);
      for (let i = 1; i <= 7; i++) await send("touchMove", x - i * 16);
      await send("touchEnd");
    } else {
      await p.mouse.move(x, y);
      await p.mouse.down();
      await p.mouse.move(x - 145, y, { steps: 10 });
      await p.mouse.up();
    }
    await p.waitForTimeout(1050);
    assert.match(await current.getAttribute("href"), /beaches/);
    await current.focus();
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(1100);
    assert.match(await current.getAttribute("href"), /food/);
    assert.ok(await current.evaluate((el) => el === document.activeElement));
    await p.keyboard.press("Enter");
    await p.waitForSelector(".sub .card");
    await p.waitForTimeout(980);
    await p.evaluate(() => window.scrollTo({ top: 700, behavior: "instant" }));
    assert.equal(
      await p
        .locator("header")
        .evaluate((e) => Math.round(e.getBoundingClientRect().top)),
      0,
    );
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    console.log("Passed swipe/drag, keyboard, sticky listing header", width);
    await p.close();
  }
} finally {
  await browser.close();
}
