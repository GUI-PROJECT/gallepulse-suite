// The real local server (councilServer.mjs) with an in-memory database, and the
// real Admin. Needs the Web build: run `npm run build` in the main folder first.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { spawn } from "node:child_process";
import { start } from "./browser.mjs";

const root = fileURLToPath(new URL("../..", import.meta.url));
test("a sea level changed in Admin reaches the app", { skip: !existsSync(root + "dist/index.html") && "no Web build" }, async () => {
  const url = "http://127.0.0.1:5188";
  // Its own process: councilServer.mjs reads dist/ from the current folder.
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--config", "backend.config.mjs", "--port", "5188"], {
    cwd: root, env: { ...process.env, GP_TEST_DB: "memory" }, stdio: "ignore",
  });
  for (let i = 0; i < 60 && !(await fetch(url + "/api/state").then((r) => r.ok, () => false)); i++)
    await new Promise((r) => setTimeout(r, 200));
  const app = await start({ backend: url });
  try {
    const direct = await app.page();
    await direct.addInitScript((u) => localStorage.setItem("CapacitorStorage.server", u), url);
    const proxied = await app.page();
    const admin = await app.page({ viewport: { width: 1280, height: 900 }, isMobile: false, hasTouch: false });
    await Promise.all([direct.goto(app.base + "/"), proxied.goto(app.base + "/"), admin.goto(url + "/admin")]);
    const real = await (await fetch(url + "/api/state")).json();
    for (const page of [direct, proxied]) {
      await page.getByText(real.listings.find((p) => p.status === "published" && p.type !== "events").name).first().waitFor();
      await page.locator(".sea-line").click();
      assert.equal(await page.locator(".sea-status").count(), real.sea.length);
      assert.equal(await page.locator(".stop").count(), 0);
      await page.getByRole("button", { name: "Close", exact: true }).click();
      await page.locator("dialog").waitFor({ state: "detached" });
      await page.locator('.photo-card').first().scrollIntoViewIfNeeded();
      await page.locator('.photo-card .photo[data-state="ready"]').first().waitFor();
    }
    await admin.getByRole("button", { name: "Sign in", exact: true }).first().click();
    await admin.getByText("Local server", { exact: true }).waitFor();
    await admin.locator("aside").getByRole("button", { name: "Coastal alerts", exact: true }).click();
    await admin.getByLabel("Risk").first().selectOption("Red");
    await admin.getByRole("button", { name: "Update reading", exact: true }).first().click();
    for (const page of [direct, proxied]) await page.locator(".sea-line.stop").waitFor({ timeout: 6000 });
    assert.match(await direct.locator(".sea-line.stop").innerText(), /Do not swim/);
    await direct.locator(".sea-line.stop").scrollIntoViewIfNeeded();
    if (process.env.GP_SHOT) await direct.screenshot({ path: process.env.GP_SHOT });
    // The same server, but asked by the APK's page address.
    for (const [origin, allowed] of [["https://localhost", "https://localhost"], ["https://example.com", null]]) {
      const reply = await fetch(url + "/api/state", { headers: { Origin: origin } });
      assert.equal(reply.headers.get("access-control-allow-origin"), allowed);
    }
    server.kill();
    for (const page of [direct, proxied]) await page.getByText(/^Offline\. Updated/).waitFor({ timeout: 12000 });
    assert.equal(await proxied.locator(".sea-line.stop").count(), 1, "saved advice stays");
  } finally {
    await app.stop();
    server.kill();
  }
});
