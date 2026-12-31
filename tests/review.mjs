import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const b = await chromium.launch({ channel: "chrome" });
try {
  await mkdir("review", { recursive: true });
  for (const [width, height] of [
    [360, 740],
    [768, 1024],
    [1280, 800],
  ]) {
    const p = await b.newPage({
      viewport: { width, height },
      reducedMotion: "reduce",
      colorScheme: "light",
    });
    p.setDefaultTimeout(4500);
    const url =
      new URL("../dist/GallePulse.html", import.meta.url).href + "#/web";
    const capture = async (name) => {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all([...document.images].map((i) => i.decode()));
      });
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await p.screenshot({
        path: "review/" + name + "-" + width + ".jpg",
        quality: 91,
      });
    };
    await p.goto(url);
    await p.locator(".hero").waitFor();
    await capture("home");
    if (width === 360) {
      const menu = p.getByRole("button", { name: "Menu", exact: true });
      await menu.press("Enter");
      await p.waitForSelector("nav.mobile a:focus");
      await p.keyboard.press("Escape");
      await p.waitForSelector(".hamb:focus");
    }
    await p.goto(url + "/food");
    await p.locator(".card").first().waitFor();
    assert.equal(await p.locator(".card").count(), 10);
    assert.ok(
      await p
        .locator(".facts")
        .first()
        .evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight),
    );
    await capture("food");
    const input = p.getByLabel("Search Galle");
    await input.fill("Pedlar");
    await input.press("Enter");
    await p.waitForURL(/q=Pedlar/);
    const link = p.locator(".card a").first();
    await link.focus();
    await p.keyboard.press("Enter");
    await p.locator(".gallery").waitFor();
    await p.locator(".mapbox").waitFor();
    await capture("cafe");
    await p.locator(".back").press("Enter");
    await p.waitForURL(/food.*q=Pedlar/);
    assert.equal(await p.getByLabel("Search Galle").inputValue(), "Pedlar");
    console.log(
      width,
      "café search, keyboard activation, embedded map and Back passed",
    );
    await p.close();
  }
} finally {
  await b.close();
}
