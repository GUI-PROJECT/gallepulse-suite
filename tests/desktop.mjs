import { _electron } from "playwright";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
const exe = path.resolve(
  process.argv[2] || "release/win-unpacked/GallePulse Council.exe",
);
const profile = fs.mkdtempSync(path.resolve(".test-desktop-"));
{
  const app = await _electron.launch({
    executablePath: exe,
    args: ["--user-data-dir=" + profile, "--offline-demo"],
    timeout: 45000,
  });
  try {
    const a = await app.firstWindow();
    const base = "gallepulse://office";
    const errors = [];
    const watch = (p) => {
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(30000);
    };
    watch(a);

    const btn = (p, name) =>
      p.getByRole("button", { name, exact: true }).first().click();
    await a.locator("#officeBoot").waitFor({ state: "detached" });
    await btn(a, "Sign in");
    assert.equal(a.url().split("#")[0], base + "/admin");
    assert.equal(await a.evaluate(() => typeof window.require), "undefined");
    console.log(
      "Signed in",
      a.url(),
      await app.evaluate(({ app }) => app.getGPUFeatureStatus().webgl),
    );
    await a.locator(".harbour canvas.ready").waitFor({ timeout: 12000 });
    await btn(a, "Rotate lighthouse");
    await btn(a, "Pause harbour motion");
    await btn(a, "Resume harbour motion");
    const [w] = await Promise.all([
      app.waitForEvent("window"),
      a.getByRole("link", { name: "Visitor site" }).first().click(),
    ]);
    watch(w);
    await w.waitForURL(base + "/web");
    await w.goto(base + "/web/place/galle-lighthouse", {
      waitUntil: "domcontentloaded",
    });
    const heading = (name) =>
      w.getByRole("heading", { name, exact: true }).waitFor();
    await heading("Galle Lighthouse");
    await btn(a, "Edit Galle Lighthouse");
    await a.getByLabel("Listing name").fill("Electron lighthouse check");
    await btn(a, "Publish");
    await btn(a, "Publish now");
    await heading("Electron lighthouse check");
    await w.reload({ waitUntil: "domcontentloaded" });
    await heading("Electron lighthouse check");
    await btn(a.locator("aside"), "Demo controls");
    await btn(a, "Reset demo");
    await btn(a, "Reset all windows");
    await heading("Galle Lighthouse");
    console.log("Visitor window, publish, reload and reset passed");
    await btn(a.locator("aside"), "Enquiries");
    await w.goto(base + "/web/contact", { waitUntil: "domcontentloaded" });
    for (const [k, v] of Object.entries({
      name: "Sample Guest",
      email: "guest@example.com",
      message: "Desktop visitor test message",
    })) {
      await w.locator("main [name=" + k + "]").fill(v);
    }
    await btn(w, "Save enquiry");
    const item = a
      .locator("form")
      .filter({ hasText: "Desktop visitor test message" });
    await item.getByLabel("Sample reply").fill("Council sample reply");
    await btn(item, "Mark handled");
    await a.getByLabel("Enquiry status").selectOption("handled");
    await item.getByText("Council sample reply").waitFor();
    console.log("Visitor enquiry and handling passed");
    await w.close();
    await a.bringToFront();
    const count = await a.locator(".sideScroll button").count();
    assert.ok(count >= 16);
    for (let i = 0; i < count; i++) {
      await a.locator(".sideScroll button").nth(i).click();
      await a.waitForTimeout(450);
      const view = await a.locator("h1").innerText();
      assert.ok(
        await a.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        view,
      );
      if (view === "Reports & log") {
        await a.bringToFront();
        await a.locator(".ringPlot").waitFor();
        await a
          .locator(".ringPlot")
          .evaluate((el) =>
            el.scrollIntoView({ block: "center", behavior: "instant" }),
          );
        await a.locator(".ringPlot canvas.ready").waitFor();
        await a.getByLabel("Report chart").selectOption("Peak hours");
      }
    }
    console.log(count, "views passed");
    assert.deepEqual(errors, []);
  } catch (e) {
    console.log(
      await app
        .windows()[0]
        ?.locator("body")
        .innerText({ timeout: 1500 })
        .then((t) => t.slice(0, 450))
        .catch(() => ""),
    );
    throw e;
  } finally {
    await app.close();
  }
}
fs.rmSync(profile, { recursive: true, force: true, maxRetries: 4 });
