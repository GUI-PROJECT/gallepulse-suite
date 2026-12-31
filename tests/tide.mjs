import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir("review", { recursive: true });
const url = process.argv[2] || "http://127.0.0.1:5176/web";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390]) {
    const p = await b.newPage({
      viewport: { width, height: width === 390 ? 844 : 800 },
      hasTouch: width === 390,
      reducedMotion: "no-preference",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 260));
    });
    p.setDefaultTimeout(9000);
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.locator(".tideIntro").waitFor();
    await p.waitForTimeout(530);
    await p.screenshot({ path: "review/intro-" + width + ".jpg", quality: 92 });
    if (width === 390 && (await p.locator(".tideIntro:not(.depart)").count()))
      await p
        .locator(".tideIntro button")
        .tap({ timeout: 1100 })
        .catch(async (e) => {
          if (await p.locator(".tideIntro").count()) throw e;
        });
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p.waitForFunction(
      () => document.querySelector(".current .approachStill")?.naturalWidth > 0,
    );
    if (width === 390) await p.touchscreen.tap(260, 240);
    else {
      await p.mouse.move(700, 360);
      await p.mouse.move(990, 395, { steps: 8 });
    }
    await p.waitForSelector(".scenery canvas:not([hidden])");
    await p.screenshot({ path: "review/wake-" + width + ".jpg", quality: 90 });
    await p.waitForSelector(".scenery canvas[hidden]", { state: "attached" });
    assert.equal(await p.locator(".hero .reel").count(), 1);
    assert.equal(
      await p.locator(".scenePicker,.hero .coast,.hero .fort").count(),
      0,
    );
    assert.match(
      await p.locator(".hero .caption").innerText(),
      /Galle Lighthouse/,
    );
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.reload();
    await p.locator(".hero").waitFor();
    assert.equal(await p.locator(".tideIntro,canvas.tideSurface").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "Passed Three.js intro, wake, decay, scene, reduced motion",
      width,
    );
    await p.close();
  }
} finally {
  await b.close();
}
