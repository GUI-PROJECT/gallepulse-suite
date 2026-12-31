import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, mode] of [
    [1366, "light"],
    [390, "dark"],
    [390, "light"],
    [1280, "dark"],
  ]) {
    const p = await b.newPage({
      viewport: { width, height: 820 },
      colorScheme: mode,
      deviceScaleFactor: 1,
      hasTouch: width < 600,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(-500));
    });
    const shot = async (n) =>
      p.screenshot({
        path: "review/transit-" + mode + width + n + ".jpg",
        quality: 88,
      });
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web", {
      waitUntil: "domcontentloaded",
    });
    await p.waitForSelector(".signalSheet canvas");
    await p.waitForTimeout(480);
    await shot("intro");
    await p.waitForTimeout(610);
    await shot("full");
    await p.waitForSelector(".tideIntro", { state: "detached" });
    const panel = p.locator(".compassCard").nth(mode === "dark" ? 1 : 0);
    await panel.evaluate((el) =>
      el.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await p.waitForTimeout(650);
    await shot("stage");
    await panel.locator(".compassLink").click();
    await p.waitForSelector("html.diving");
    assert.equal(await p.locator(".crossing").count(), 0);
    await p.waitForTimeout(320);
    await shot("inside");
    await p.waitForSelector(".gallery");
    await p.waitForSelector("html:not(.diving)");
    await p.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await p.waitForTimeout(600);
    await p.locator("footer a").filter({ hasText: "Contact" }).click();
    await p.waitForSelector(".crossing canvas");
    await p.waitForTimeout(245);
    await shot("route");
    await p.waitForSelector(".crossing", { state: "detached" });
    await p.locator("textarea").waitFor();
    assert.deepEqual(errors, []);
    console.log(width, mode, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
