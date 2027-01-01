// Explicit opt-in: publishes the two existing lighthouse photographs, then removes the test copies.
import { _electron, chromium } from "playwright";
import path from "node:path";
import fs from "node:fs";
import assert from "node:assert/strict";
if (!process.argv.includes("--live"))
  throw Error("Run with --live during a demo maintenance window.");
const base = "https://gallepulse-suite.appex-property-developers.workers.dev";
const profile = fs.mkdtempSync(path.resolve(".test-desktop-"));
const browsers = [],
  errors = [];
let app, office, ids;
const click = (p, name) =>
  p.getByRole("button", { name, exact: true }).first().click();
const edit = () => click(office, "Edit Galle Lighthouse");
const state = () =>
  office.evaluate(async () =>
    (await fetch("/api/state", { headers: { "x-gp-view": "office" } })).json(),
  );

async function start() {
  app = await _electron.launch({
    executablePath: path.resolve(
      process.env.GP_EXE ||
        "../gallepulse-admin/release/win-unpacked/GallePulse Council.exe",
    ),
    args: ["--user-data-dir=" + profile],
    timeout: 60000,
  });
  office = await app.firstWindow();
  office.setDefaultTimeout(45000);
  office.on("pageerror", (e) => errors.push(e.message));
  await office.locator(".keyGate input,.staffLogin").first().waitFor();
  if (await office.locator(".keyGate input").count()) {
    await office
      .locator(".keyGate input")
      .fill(fs.readFileSync(".local/office-key.txt", "utf8").trim());
    await click(office, "Unlock office");
  }
  await click(office, "Sign in");
  await office.locator(".harbour canvas.ready").waitFor();
}
async function publish() {
  await click(office, "Publish");
  await click(office, "Publish now");
  await office.locator(".sheet").waitFor({ state: "detached" });
}
async function check(page, keys) {
  await page.waitForFunction((keys) => {
    const images = [...document.querySelectorAll(".galleryPlane img")];
    return (
      images.length === keys.length &&
      images.every(
        (img, i) =>
          img.dataset.photo === String(keys[i]) &&
          img.complete &&
          img.naturalWidth > 0,
      )
    );
  }, keys);
}
try {
  await start();
  const before = await state();
  const original = before.listings.find((p) => p.id === "galle-lighthouse");
  assert.deepEqual(original.images || [original.img, original.other], [32, 1]);
  assert.ok(
    !before.proposals.some((p) => p.id === original.id),
    "Leave an existing draft untouched",
  );
  const visitors = await Promise.all(
    ["chrome", "msedge"].map(async (channel, i) => {
      const b = await chromium.launch({ channel });
      browsers.push(b);
      const page = await b.newPage({
        viewport: { width: i ? 390 : 1280, height: 850 },
        isMobile: !!i,
        hasTouch: !!i,
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(45000);
      page.on("pageerror", (e) => errors.push(e.message));
      await page.goto(base + "/web/place/galle-lighthouse", {
        waitUntil: "domcontentloaded",
      });
      await check(page, [32, 1]);
      return page;
    }),
  );
  const [web, mobile] = visitors;
  const status = async (url) =>
    web.evaluate(async (url) => (await fetch(url)).status, url);
  assert.equal(await status("/api/photos"), 401);
  assert.equal(
    await web.evaluate(
      async () =>
        (await fetch("/api/photos", { method: "POST", body: "invalid" }))
          .status,
    ),
    401,
  );
  assert.equal(
    await office.evaluate(
      async () =>
        (
          await fetch("/api/photos", {
            method: "POST",
            headers: { "Content-Type": "image/webp" },
            body: "invalid",
          })
        ).status,
    ),
    422,
  );
  console.log("Upload access and invalid data checks passed");
  await edit();
  const input = office.locator("input[type=file]");
  await input.setInputFiles({
    name: "bad.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("not a photo"),
  });
  await office.getByText("This image cannot be decoded.").waitFor();
  await input.setInputFiles([
    "../gallepulse-web/public/images/32.jpg",
    "../gallepulse-web/public/images/1.jpg",
  ]);
  await office
    .getByText(/Saved to the office library/)
    .or(office.locator('.editGrid [role="alert"]'))
    .first()
    .waitFor();
  if (await office.locator('.editGrid [role="alert"]').count())
    throw Error(
      await office.locator('.editGrid [role="alert"]').first().innerText(),
    );
  const uploaded = office.locator('.coverStrip img[src^="/api/photos/"]');
  ids = await uploaded.evaluateAll((imgs) =>
    imgs.map((img) => img.src.split("/").pop()),
  );
  assert.equal(ids.length, 2);
  await click(office, "Save draft");
  await office.locator(".sheet").waitFor({ state: "detached" });
  await check(web, [32, 1]);
  for (const id of ids) assert.equal(await status("/api/photos/" + id), 404);
  console.log("Multi-upload, private draft and direct URL privacy passed");
  await app.close();
  await start();
  await edit();
  await office.waitForFunction(
    () =>
      [
        ...document.querySelectorAll('.coverStrip img[src^="/api/photos/"]'),
      ].filter((i) => i.naturalWidth).length === 2,
  );
  console.log("Saved draft survived Electron restart");
  await publish();
  await Promise.all(visitors.map((page) => check(page, [...ids, 32, 1])));
  await click(mobile, "Next photo");
  await mobile
    .locator(
      '.galleryPlane[aria-hidden=false] img[data-photo="' + ids[1] + '"]',
    )
    .waitFor();
  await web.reload({ waitUntil: "domcontentloaded" });
  await check(web, [...ids, 32, 1]);
  console.log("Chrome, mobile Edge, gallery navigation and reload passed");
  await edit();
  for (let i = 0; i < 2; i++) await click(office, "Remove uploaded photo 1");
  await publish();
  await Promise.all(visitors.map((page) => check(page, [32, 1])));
  for (const id of ids) assert.equal(await status("/api/photos/" + id), 404);
  const library = await office.evaluate(async () =>
    (await fetch("/api/photos")).json(),
  );
  assert.ok(ids.every((id) => library.includes(id)));
  console.log("Original cover restored, uploaded copies private and reusable");
  await click(office, "Sign out");
  await office.locator(".keyGate input").waitFor();
  assert.deepEqual(errors, []);
} finally {
  await app?.close();
  for (const b of browsers) await b.close();
  fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5 });
}
