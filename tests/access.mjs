import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";

const base = "http://127.0.0.1:8796";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const account = async (index, file) => {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await page.goto(base + "/admin");
    await page
      .locator(".keyGate input")
      .fill(readFileSync(".test/audit/" + file, "utf8").trim());
    await page.getByRole("button", { name: "Unlock office" }).click();
    await page.locator(".persona").waitFor();
    assert.equal(await page.locator(".persona").count(), 1);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    assert.equal(
      await page.evaluate(() => sessionStorage.getItem("gp.staff")),
      String(index),
    );
    return page;
  };
  const admin = await account(0, "devkey"),
    editor = await account(1, "editor");
  const id = await admin.evaluate(async () => {
    const c = document.createElement("canvas");
    c.width = 52;
    c.height = 45;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#047789";
    ctx.fillRect(0, 0, 52, 45);
    const body = await new Promise((done) => c.toBlob(done, "image/webp"));
    const r = await fetch("/api/photos", { method: "POST", body });
    return (await r.json()).id;
  });
  assert.match(id, /^upload-[a-f0-9]{64}$/);
  const results = await editor.evaluate(async (id) => {
    const headers = {
      "x-gp-view": "office",
      "content-type": "application/json",
    };
    const data = await (await fetch("/api/state", { headers })).json();
    const attempt = async (staff) =>
      (
        await fetch("/api/commit", {
          method: "POST",
          headers,
          body: JSON.stringify({
            staff,
            data,
            revision: data.revision,
            generation: data.generation,
            actionId: crypto.randomUUID(),
          }),
        })
      ).status;
    data.users[1].role = "Administrator";
    return [
      await attempt("0"),
      await attempt("1"),
      (await fetch("/api/photos/" + id, { method: "DELETE" })).status,
    ];
  }, id);
  assert.deepEqual(results, [403, 403, 403]);
  await admin
    .getByRole("button", { name: "Edit Galle Lighthouse", exact: true })
    .first()
    .click();
  const tile = admin
    .locator(".libraryTile")
    .filter({ has: admin.locator('img[src$="' + id + '"]') });
  await admin.locator("summary").filter({ hasText: "Saved uploads" }).click();
  await tile.getByText("Delete", { exact: true }).click();
  await admin
    .locator("dialog.officeConfirm")
    .getByText("Delete upload")
    .click();
  await tile.waitFor({ state: "detached" });
  assert.equal(
    await admin.evaluate(
      async (id) => (await fetch("/api/photos/" + id)).status,
      id,
    ),
    404,
  );
  console.log(
    "Separate identities, role enforcement, confirmed deletion and storage passed.",
  );
} finally {
  await browser.close();
}
