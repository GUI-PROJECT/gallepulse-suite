import assert from "node:assert/strict";
import { chromium } from "playwright";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const w of [1280, 390]) {
    const p = await b.newPage({
      viewport: { width: w, height: 820 },
      deviceScaleFactor: w > 700 ? 0.6 : 1,
      colorScheme: "light",
      hasTouch: w < 500,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(11000);
    const snap = async (name) =>
      p.screenshot({ path: "review/cinema-" + name + w + ".jpg", quality: 91 });
    await p.goto(process.argv[2] || "http://127.0.0.1:5176/web", {
      waitUntil: "domcontentloaded",
    });
    await p.locator(".chartSheet").waitFor();
    await p.waitForTimeout(490);
    await snap("liquid");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p
      .locator(".finalStop")
      .evaluate((e) =>
        e.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    const live = async (id) =>
      p.waitForFunction((id) => {
        const v = document.querySelector("footer .fortWindow video");
        return (
          v?.currentSrc.includes(id) &&
          v.currentTime > 0.15 &&
          !v.paused &&
          v.muted &&
          !v.controls
        );
      }, id);
    await p.waitForFunction(() =>
      [...document.querySelectorAll(".towerCamera img")].every(
        (img) => img.naturalWidth > 0,
      ),
    );
    await p.waitForTimeout(850);
    await p.waitForFunction(
      () => document.querySelector(".towerDepth").style.opacity === "1",
    );
    await snap("day");
    for (const theme of ["dark", "light"]) {
      await p.locator(".mode").click();
      await p.waitForSelector(
        "html:not(.changing-theme)[data-theme=" + theme + "]",
      );
      await p.waitForTimeout(450);
      const alpha = await p
        .locator(".towerNight")
        .evaluate((el) => getComputedStyle(el).opacity);
      assert.equal(alpha, theme === "dark" ? "1" : "0");
      if (theme === "dark") await snap("night");
    }
    await p.getByRole("button", { name: "Fort aerial" }).click();
    await live("aerial");
    const card = p.locator(".compassCard").first();
    await card.evaluate((e) =>
      e.scrollIntoView({ block: "center", behavior: "instant" }),
    );
    await p.waitForTimeout(420);
    if (w > 700) await card.hover();
    await p.waitForTimeout(620);
    await snap("cards");
    await card.locator(".compassLink").click();
    await p.locator(".gallery").waitFor();
    await p.waitForSelector("html:not(.diving)");
    await p.getByLabel("Next photo").click();
    await p.waitForTimeout(1140);
    await p
      .locator(".gallery")
      .evaluate((el) =>
        el.scrollIntoView({ block: "center", behavior: "instant" }),
      );
    await p.waitForTimeout(560);
    assert.ok(
      await p
        .locator(".gallery")
        .evaluate((el) => el.scrollTop === 0 && el.scrollLeft === 0),
    );
    await snap("detail");
    assert.match(await p.locator(".gallery small").innerText(), /^2/);
    await p.getByLabel("Previous photo").click();
    assert.match(await p.locator(".gallery small").innerText(), /^1/);
    assert.deepEqual(errors, []);
    console.log(w, "passed");
    await p.close();
  }
} finally {
  await b.close();
}
