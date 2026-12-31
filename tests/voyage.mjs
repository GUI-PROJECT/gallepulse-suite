import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
await mkdir("review", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
const url = process.argv[2] || "http://127.0.0.1:5176/web";
try {
  for (const width of [1280, 390]) {
    const phone = width === 390,
      errors = [];
    const p = await b.newPage({
      viewport: { width, height: phone ? 844 : 820 },
      hasTouch: phone,
    });
    p.setDefaultTimeout(10500);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 300));
    });
    const snap = async (name) =>
      p.screenshot({
        path: "review/" + name + "-" + width + ".jpg",
        quality: 93,
      });
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.locator(".tideIntro .chartSheet canvas").waitFor();
    await p.waitForTimeout(1160);
    await snap("arrival");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p
      .locator("footer")
      .evaluate((e) => e.scrollIntoView({ behavior: "instant" }));
    await p.getByRole("button", { name: "Fort aerial" }).click();
    const film = p.locator("footer .fortWindow video");
    await p.waitForFunction(() => {
      const v = document.querySelector("footer .fortWindow video");
      return v.muted && !v.paused && !v.controls && v.currentTime > 0.2;
    });
    await p.waitForTimeout(700);
    await snap("fort-aerial");
    assert.equal(
      await p
        .locator("footer")
        .getByText(/Pause motion|Resume motion/)
        .count(),
      0,
    );
    await p.getByRole("button", { name: "Lighthouse", exact: true }).click();
    await p.waitForTimeout(1200);
    assert.ok(await film.evaluate((v) => v.paused));
    await snap("lighthouse");
    await p.getByRole("button", { name: "Fort aerial" }).click();
    await p.evaluate(() =>
      scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
    );
    await p.waitForTimeout(700);
    await snap("footer");
    await p.getByText("About & credits", { exact: true }).click();
    await p.getByRole("button", { name: "Close", exact: true }).click();
    await p.getByRole("button", { name: "Back to top" }).click();
    await p.waitForFunction(() => scrollY < 2);
    await p.emulateMedia({ reducedMotion: "reduce" });
    for (const [w, h] of [
      [320, 650],
      [360, 740],
      [768, 1024],
      [844, 390],
      [1280, 800],
    ]) {
      await p.setViewportSize({ width: w, height: h });
      await p.evaluate(() =>
        scrollTo({ top: document.body.scrollHeight, behavior: "instant" }),
      );
      await p.waitForTimeout(100);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        w + " overflow",
      );
      assert.ok(
        await p
          .locator(".siteIndex a,.siteIndex button,.colophon button")
          .evaluateAll((items) =>
            items.every((el) => el.getBoundingClientRect().right <= innerWidth),
          ),
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      width,
      "drone playback, lighthouse photo, footer, credit dialog, back to top and five widths passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
