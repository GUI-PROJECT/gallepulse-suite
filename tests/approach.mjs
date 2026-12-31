import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
const url = process.argv[2] || "http://127.0.0.1:5176/web";
try {
  for (const width of [1440, 390, 320]) {
    const p = await b.newPage({
      viewport: {
        width,
        height: width === 1440 ? 860 : width === 390 ? 844 : 568,
      },
      deviceScaleFactor: width > 800 ? 0.6 : 1,
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on("pageerror", (e) => {
      console.log(e.message);
      errors.push(e.message);
    });
    p.on("console", (msg) => {
      if (msg.type() === "error" && /WebGL|Shader Error/.test(msg.text()))
        errors.push(msg.text());
    });
    const shot = (n) =>
      p.screenshot({
        path: "review/approach-" + width + n + ".jpg",
        quality: 91,
      });
    await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.locator(".tideIntro").waitFor();
    assert.equal(await p.locator(".tideIntro .tideSurface").count(), 0);
    await p.waitForTimeout(570);
    await shot("load");
    await p.locator(".tideIntro").waitFor({ state: "detached" });
    await p.waitForTimeout(720);
    await shot("start");
    const run = await p
      .locator(".approach")
      .evaluate((el) => parseFloat(el.style.getPropertyValue("--run")));
    console.log(width, run);
    assert.ok(run > 0);
    async function move(t) {
      await p.evaluate(
        (y) => scrollTo({ top: y, behavior: "instant" }),
        t * run,
      );
      await p.waitForTimeout(230);
    }
    await move(0.57);
    assert.ok(
      Math.abs(
        await p
          .locator(".hero")
          .evaluate((el) => el.getBoundingClientRect().top),
      ) < 1,
    );
    await p.locator(".flight.ready, .lighthouse-study video.decoded").waitFor();
    await shot("middle");
    await move(0.88);
    await p.waitForFunction(
      () =>
        Number(
          document
            .querySelector(".approach")
            .style.getPropertyValue("--progress"),
        ) > 0.87,
    );
    await shot("lantern");
    await move(0.45);
    await p.waitForFunction(
      () =>
        Number(
          document
            .querySelector(".approach")
            .style.getPropertyValue("--progress"),
        ) < 0.47,
    );
    await move(1);
    await shot("end");
    await move(0);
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
    await p.waitForTimeout(150);
    assert.equal(
      await p
        .locator(".approach")
        .evaluate((el) => el.style.getPropertyValue("--run")),
      "0px",
    );
    assert.deepEqual(errors, []);
    await p.close();
  }
} finally {
  await b.close();
}
