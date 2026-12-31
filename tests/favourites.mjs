import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1366, 390, 320]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 320 ? 568 : 820 },
      colorScheme: width === 390 ? "dark" : "light",
      hasTouch: width < 500,
      deviceScaleFactor: width > 500 ? 0.6 : 1,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(6000);
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    const card = p.locator(".compassCard").first();
    await card.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    const shot = async (name) =>
      p.screenshot({ path: "review/fav" + width + name + ".jpg", quality: 90 });
    await p.waitForTimeout(1600);
    await shot("start");
    const picks = card.locator(".compassPicks button");
    assert.equal(await picks.count(), 4);
    await card.getByLabel("Next favourite").click();
    await p.waitForTimeout(280);
    await shot("turn");
    await p.waitForTimeout(1200);
    await shot("next");
    assert.equal(await picks.nth(1).getAttribute("aria-pressed"), "true");
    await p.keyboard.press("ArrowRight");
    await p.waitForTimeout(850);
    assert.equal(await picks.nth(2).getAttribute("aria-pressed"), "true");
    if (width < 500) {
      const r = await card.boundingBox();
      const session = await p.context().newCDPSession(p);
      for (const [type, x] of [
        ["touchStart", 0.8],
        ["touchMove", 0.55],
        ["touchMove", 0.25],
        ["touchEnd", 0],
      ]) {
        await session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: x
            ? [{ x: r.x + r.width * x, y: r.y + r.height * 0.45 }]
            : [],
        });
      }
      await p.waitForTimeout(850);
      assert.equal(await picks.last().getAttribute("aria-pressed"), "true");
    } else await picks.last().click();
    await p.waitForTimeout(1400);
    await shot("last");
    await card.locator(".save").click();
    assert.equal(
      await card.locator(".save").getAttribute("aria-pressed"),
      "true",
    );
    const dest = await card.locator(".compassLink").getAttribute("href");
    await p.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await p.waitForTimeout(1200);
    await shot("bottom");
    assert.equal(
      await p
        .locator("footer")
        .getByText(/Pause motion|Resume motion/)
        .count(),
      0,
    );
    await p.locator(".fortReturn").click();
    await p.waitForTimeout(1200);
    assert.ok(
      await p
        .locator(".angleButtons")
        .evaluate(
          (el) =>
            el.getBoundingClientRect().bottom < innerHeight &&
            el.getBoundingClientRect().top > 0,
        ),
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await card.locator(".compassLink").click();
    await p.locator(".gallery").waitFor();
    assert.ok(p.url().endsWith(dest));
    assert.deepEqual(errors, []);
    console.log(width, "passed");
    await p.close();
  }
} finally {
  await browser.close();
}
