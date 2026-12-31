import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  channel: "chrome",
  args: ["--enable-unsafe-swiftshader"],
});
const url = process.argv[2] || "http://127.0.0.1:5180/admin";
try {
  const errors = [];
  for (const colorScheme of ["light", "dark"]) {
    const p = await browser.newPage({
      colorScheme,
      viewport: { width: 1280, height: 800 },
    });
    p.setDefaultTimeout(7000);
    p.on("console", (m) => {
      if (m.type() === "error") console.log(m.text().slice(0, 200));
    });
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await p.goto(url);
    await click("Sign in");
    const canvas = p.locator(".harbour canvas.ready");
    await canvas.waitFor();
    await click("Rotate lighthouse");
    await click("Pause harbour motion");
    const box = await canvas.boundingBox();
    await p.mouse.move(box.x + box.width * 0.73, box.y + 60);
    await p.mouse.down();
    await p.mouse.move(box.x + box.width * 0.84, box.y + 95, { steps: 6 });
    await p.mouse.up();
    await click("Resume harbour motion");
    const n = await p.locator(".sideScroll button").count();
    for (let i = 0; i < n; i++) {
      await p.locator(".sideScroll button").nth(i).click();
      await p.waitForTimeout(420);
      const view = await p.locator("h1").innerText();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        view,
      );
      if (view === "Reports & log") {
        await p
          .locator(".ringPlot canvas.ready")
          .waitFor()
          .catch(async (e) => {
            console.log(
              errors,
              await p.evaluate(() => [
                document.querySelector(".ringPlot")?.outerHTML,
                document.querySelector(".ringPlot")?.getBoundingClientRect(),
                scrollY,
              ]),
            );
            throw e;
          });
        await p.locator(".reportKey").first().hover();
        await p.getByLabel("Report chart").selectOption("Peak hours");
        await p
          .locator(".ringPlot canvas.ready")
          .waitFor()
          .catch(async (e) => {
            console.log(
              errors,
              await p.evaluate(() => [
                document.querySelector(".ringPlot")?.outerHTML,
                document.querySelector(".ringPlot")?.getBoundingClientRect(),
                scrollY,
              ]),
            );
            throw e;
          });
      }
    }
    console.log(colorScheme, n, "views, rotation, pause and chart passed");
    await p.close();
  }
  const f = await browser.newPage({
    viewport: { width: 360, height: 780 },
    reducedMotion: "reduce",
    hasTouch: true,
    isMobile: true,
  });
  await f.addInitScript(() => {
    const original = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name === "webgl2" ? null : original.call(this, name, ...args);
    };
  });
  await f.goto(url);
  await f.getByRole("button", { name: "Sign in", exact: true }).tap();
  await f.locator(".harbourClock").waitFor();
  assert.equal(await f.locator(".harbourControls").count(), 0);
  await f.getByRole("button", { name: "Toggle navigation" }).tap();
  await f.locator("aside").getByText("Reports & log").tap();
  await f.locator(".reportKey").first().waitFor();
  assert.deepEqual(errors, []);
  console.log("Touch, reduced motion and no-WebGL fallback passed");
} finally {
  await browser.close();
}
