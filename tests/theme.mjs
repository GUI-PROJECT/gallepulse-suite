import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
await mkdir(".test", { recursive: true });
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    colorScheme: "light",
    viewport: { width: 1440, height: 940 },
  });
  p.setDefaultTimeout(4500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  const home = new URL("../dist/GallePulse.html", import.meta.url).href;
  await p.goto(home);
  await p.getByLabel("Switch to dark mode").click();
  await p.waitForSelector('html[data-theme="dark"]:not(.changing-theme)');
  await p.reload();
  await p.waitForSelector('html[data-theme="dark"]');
  await p.waitForTimeout(1300);
  await p.screenshot({ path: ".test/night.jpg", quality: 94 });
  await p.locator(".spotlight").scrollIntoViewIfNeeded();
  await p.getByLabel("A morning in Unawatuna").click();
  await p.waitForTimeout(900);
  await p.screenshot({ path: ".test/story.jpg" });
  await p.locator(".story a").click();
  await p.locator(".gallery").waitFor();
  await p.getByLabel("Switch to light mode").click();
  await p.waitForSelector('html[data-theme="light"]:not(.changing-theme)');
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.getByLabel("Switch to dark mode").click();
  for (const width of [360, 768, 1280]) {
    await p.setViewportSize({ width, height: 830 });
    for (const path of [
      "",
      "/explore",
      "/attractions",
      "/beaches",
      "/food",
      "/hotels",
      "/map",
      "/contact",
      "/events",
      "/place/galle-fort",
    ]) {
      await p.goto(home + "#/web" + path);
      await p.waitForSelector("main");
      await p.evaluate(() => document.fonts.ready);
      assert.equal(await p.locator("html").getAttribute("data-theme"), "dark");
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        path + width,
      );
    }
  }
  assert.deepEqual(errors, []);
  console.log(
    "Passed offline theme switching, persistence, stories and 30 dark layouts",
  );
} finally {
  await b.close();
}
