import assert from "node:assert/strict";
import { chromium } from "playwright";
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1280, 390]) {
    const p = await browser.newPage({
      colorScheme: "light",
      viewport: { width, height: 820 },
      deviceScaleFactor: width > 800 ? 0.55 : 1,
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(
      process.argv[2] ||
        new URL("../dist/GallePulse.html", import.meta.url).href,
    );
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p.evaluate(() =>
      scrollTo({
        top: document.documentElement.scrollHeight,
        behavior: "instant",
      }),
    );
    for (const mode of ["day", "night"]) {
      if (mode === "night") await p.getByLabel("Switch to dark mode").click();
      await p.waitForFunction((mode) => {
        const videos = [...document.querySelectorAll(".breakers video")];
        const active = videos.find((v) =>
          v.currentSrc.includes("surf-" + mode),
        );
        return (
          active &&
          !active.paused &&
          active.muted &&
          active.currentTime > 0.2 &&
          videos.every((v) => v === active || v.paused)
        );
      }, mode);
      await p.waitForTimeout(1000);
      assert.ok(
        await p.evaluate(
          () =>
            Math.abs(
              document.querySelector("footer").getBoundingClientRect().bottom -
                innerHeight,
            ) < 1 && document.documentElement.scrollWidth === innerWidth,
        ),
      );
      await p.screenshot({ path: "review/shore-" + mode + width + ".jpg" });
    }
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.waitForFunction(() =>
      Array.from(document.querySelectorAll(".breakers video")).every(
        (v) => v.paused,
      ),
    );
    assert.deepEqual(errors, []);
    await p.close();
    console.log(width, "surf passed");
  }
} finally {
  await browser.close();
}
