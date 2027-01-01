import { preview } from "vite";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
process.env.GP_RECOVERY = process.argv[2];
const server = await preview({
  configFile: "backend.config.mjs",
  preview: { port: 5182, strictPort: true },
});
try {
  const base = "http://127.0.0.1:5182/api/";
  const db = new DatabaseSync(process.env.GP_RECOVERY, { readOnly: true });
  const expected = JSON.parse(
    db.prepare("SELECT content FROM catalogue").get().content,
  );
  const actual = await (
    await fetch(base + "state", { headers: { "x-gp-view": "office" } })
  ).json();
  assert.deepEqual(actual, expected);
  assert.equal((await fetch(base + "commit", { method: "POST" })).status, 403);
  const images = db.prepare("SELECT id,body FROM pictures").all();
  for (const row of images)
    assert.equal(
      row.id,
      "upload-" + createHash("sha256").update(row.body).digest("hex"),
    );
  db.close();
  console.log(
    "Recovery preview read-only, revision",
    actual.revision,
    "verified images",
    images.length,
  );
} finally {
  await server.close();
}
