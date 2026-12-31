import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1366, height: 768 },
    reducedMotion: "no-preference",
  });
  p.setDefaultTimeout(6500);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  await p.goto(new URL("../dist/GallePulse.html", import.meta.url).href);
  await p.locator(".tideIntro").waitFor({ state: "detached" });
  await p.locator(".hero .primary").hover();
  await p.waitForTimeout(350);
  assert.equal(await p.locator(".playScene").count(), 0);
  assert.equal(await p.locator(".hero .reel").count(), 1);
  assert.equal(
    await p.locator(".scenePicker,.hero .coast,.hero .fort").count(),
    0,
  );
  assert.match(
    await p.locator(".hero .caption").innerText(),
    /Galle Lighthouse/,
  );
  await p.evaluate(() => scrollTo({ top: 360, behavior: "instant" }));
  await p.waitForFunction(
    () =>
      parseFloat(
        document
          .querySelector(".approach")
          .style.getPropertyValue("--progress"),
      ) > 0.09,
  );
  await p.evaluate(() => scrollTo({ top: 0, behavior: "instant" }));
  await p.waitForFunction(
    () =>
      document
        .querySelector(".approach")
        .style.getPropertyValue("--progress") === "0",
  );
  await p.locator(".current .approachStill").waitFor();
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.reload();
  await p.locator(".hero").waitFor();
  assert.equal(await p.locator(".tideIntro").count(), 0);
  assert.deepEqual(errors, []);
  console.log(
    "Offline hero scrolling, reversal, single scene and reduced motion passed",
  );
} finally {
  await b.close();
}
