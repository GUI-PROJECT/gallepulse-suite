import { chromium } from "playwright";
import { DatabaseSync } from "node:sqlite";
import { photosRequest } from "../photoStore.mjs";
import { validGallery } from "../src/photoRefs.js";
import assert from "node:assert/strict";

const db = new DatabaseSync(":memory:");
db.exec("CREATE TABLE pictures(id TEXT PRIMARY KEY,body BLOB NOT NULL)");
const sql = (q, ...args) =>
  db
    .prepare(q)
    .all(
      ...args.map((v) => (v instanceof ArrayBuffer ? new Uint8Array(v) : v)),
    );
const listings = [];
function call(staff, id, body, remove = false) {
  const route = id ? "photos/" + id : "photos";
  const request = new Request(
    "https://example.com/api/" + route,
    remove
      ? { method: "DELETE" }
      : body
        ? { method: "POST", headers: { "content-type": "image/webp" }, body }
        : undefined,
  );
  return photosRequest({
    request,
    route,
    staff,
    admin: staff,
    sql,
    read: () => ({ listings, proposals: [] }),
    json: (v, status = 200) => Response.json(v, { status }),
  });
}
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  await p.setContent('<input type="file">');
  for (const path of [
    "../gallepulse-admin/desktop/icon.png",
    "../gallepulse-web/public/images/32.jpg",
  ]) {
    await p.locator("input").setInputFiles(path);
    const bytes = Buffer.from(
      await p.evaluate(async () => {
        const bitmap = await createImageBitmap(
          document.querySelector("input").files[0],
        );
        const c = document.createElement("canvas");
        c.width = bitmap.width;
        c.height = bitmap.height;
        c.getContext("2d").drawImage(bitmap, 0, 0);
        return c.toDataURL("image/webp", 0.91).split(",")[1];
      }),
      "base64",
    );
    const result = await call(true, null, bytes);
    assert.equal(result.status, 200);
    const { id } = await result.json();
    assert.equal((await (await call(true, null, bytes)).json()).id, id);
    assert.equal((await call(false, null, bytes)).status, 401);
    assert.equal((await call(true, null, bytes.subarray(0, 50))).status, 422);
    const p1 = { img: id, other: 1, images: [id, 1], status: "draft" };
    assert.equal(validGallery(p1), false);
    assert.ok(
      validGallery(
        p1,
        (key) => sql("SELECT 1 FROM pictures WHERE id=?", key).length,
      ),
    );
    listings.push(p1);
    assert.equal((await call(true, id, null, true)).status, 409);
    assert.equal((await call(false, id, null, true)).status, 403);
    assert.equal((await call(false, id)).status, 404);
    p1.status = "published";
    assert.deepEqual(
      Buffer.from(await (await call(false, id)).arrayBuffer()),
      bytes,
    );
    p1.status = "hidden";
    assert.equal((await call(false, id)).status, 404);
    assert.equal((await call(true, id)).status, 200);
    console.log(path, "round trip, deduplication and visibility passed");
  }
  assert.equal((await (await call(true)).json()).length, 2);
} finally {
  await b.close();
  db.close();
}
