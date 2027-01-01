// Explicit opt-in because this test briefly changes a live listing and sends a sample enquiry.
import { chromium, _electron } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
if (!process.argv.includes("--live"))
  throw Error("Use --live during a demo maintenance window");
const host = "https://gallepulse-suite.appex-property-developers.workers.dev";
const profile = fs.mkdtempSync(path.resolve(".test-desktop-"));
const app = await _electron.launch({
  executablePath: path.resolve(
    process.env.GP_EXE ||
      "../gallepulse-admin/release/win-unpacked/GallePulse Council.exe",
  ),
  args: ["--user-data-dir=" + profile],
  timeout: 60000,
});
const browsers = [];
const name = "Galle Lighthouse · Fort";
let original,
  a,
  edited = false;
const click = (page, label) =>
  page
    .getByRole("button", { name: label, exact: true })
    .first()
    .click({ timeout: 40000 });
async function publish(from, to) {
  await click(a, "Edit " + from);
  await a.getByLabel("Listing name").fill(to);
  await click(a, "Publish");
  await click(a, "Publish now");
}
try {
  a = await app.firstWindow();
  a.setDefaultTimeout(45000);
  await a.locator(".keyGate input").waitFor();
  await a.locator("#officeBoot").waitFor({ state: "detached" });
  await a
    .locator(".keyGate input")
    .fill(fs.readFileSync(".local/office-key.txt", "utf8").trim());
  await click(a, "Unlock office");
  await click(a, "Sign in");
  await a.locator(".harbour canvas.ready").waitFor();
  await click(a, "Rotate lighthouse");
  console.log("Office unlocked, 3D dashboard ready", a.url());
  const state = () =>
    a.evaluate(async () =>
      (
        await fetch("/api/state", { headers: { "x-gp-view": "office" } })
      ).json(),
    );
  const before = await state();
  original = before.listings.find((p) => p.id === "galle-lighthouse").name;
  assert.equal(original, "Galle Lighthouse");
  const errors = [],
    messages = [];
  const visitors = await Promise.all(
    ["chrome", "msedge"].map(async (channel, i) => {
      const b = await chromium.launch({ channel });
      browsers.push(b);
      const p = await b.newPage({
        reducedMotion: "reduce",
        viewport: { width: i ? 390 : 1280, height: 844 },
        isMobile: !!i,
        hasTouch: !!i,
      });
      p.setDefaultTimeout(42000);
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("websocket", (ws) =>
        ws.on("framereceived", ({ payload }) =>
          messages.push([channel, String(payload)]),
        ),
      );
      await p.goto(host + "/web/place/galle-lighthouse", {
        waitUntil: "domcontentloaded",
        timeout: 65000,
      });
      await p.getByRole("heading", { name: original, exact: true }).waitFor();
      return p;
    }),
  );
  const [web, phone] = visitors;
  const status = await web.evaluate(
    async () =>
      await Promise.all(
        ["state", "commit"].map(
          async (route) =>
            (
              await fetch("/api/" + route, {
                method: route === "state" ? "GET" : "POST",
                headers: {
                  "x-gp-view": "office",
                  "Content-Type": "application/json",
                },
              })
            ).status,
        ),
      ),
  );
  assert.deepEqual(status, [401, 401]);
  console.log(
    "Independent Chrome and mobile Edge ready, unauthenticated staff access denied",
    messages,
  );
  const see = async (p, title) =>
    p.getByRole("heading", { name: title, exact: true }).waitFor();
  const start = Date.now();
  await publish(original, name);
  edited = true;
  await Promise.all(
    visitors.map(async (p) => {
      await see(p, name);
      console.log(
        "Live change",
        p.viewportSize().width,
        Date.now() - start,
        "ms",
      );
    }),
  );
  console.log("Stream notices", messages);
  await phone.context().setOffline(true);
  await publish(name, original);
  await see(web, original);
  edited = false;
  await phone.context().setOffline(false);
  await see(phone, original);
  console.log("Reconnect passed");
  await phone.reload({ waitUntil: "domcontentloaded" });
  await see(phone, original);
  await click(a.locator("aside"), "Enquiries");
  await phone.goto(host + "/web/contact", { waitUntil: "domcontentloaded" });
  const msg = "Sample opening hours enquiry " + Date.now();
  for (const [k, v] of Object.entries({
    name: "Sample visitor",
    email: "sample@example.com",
    message: msg,
  }))
    await phone.locator("main [name=" + k + "]").fill(v);
  await click(phone, "Save enquiry");
  const item = a.locator("form").filter({ hasText: msg });
  await item.getByLabel("Sample reply").fill("Sample response");
  await click(item, "Mark handled");
  await a.getByLabel("Enquiry status").selectOption("handled");
  await item.getByText("Sample response").waitFor();
  const publicState = await web.evaluate(async () =>
    (await fetch("/api/state")).json(),
  );
  assert.ok(
    [
      "users",
      "history",
      "proposals",
      "inbox",
      "tickets",
      "aliases",
      "alerts",
    ].every((k) => !publicState[k].length),
  );
  assert.ok(!JSON.stringify(publicState).includes(msg));
  console.log("Phone to council and visitor privacy passed");
  await click(a, "Sign out");
  await a.locator(".keyGate input").waitFor();
  assert.deepEqual(errors, []);
} finally {
  if (edited && a) {
    await a.reload({ waitUntil: "domcontentloaded" });
    if (
      await a
        .getByRole("button", { name: "Edit " + name, exact: true })
        .waitFor({ timeout: 15000 })
        .then(
          () => true,
          () => false,
        )
    ) {
      await publish(name, original);
      await a
        .getByRole("button", { name: "Edit " + original, exact: true })
        .waitFor();
    }
  }
  for (const b of browsers) await b.close();
  await app.close();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 4 });
}
