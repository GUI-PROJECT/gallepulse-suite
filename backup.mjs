import { mkdirSync, readFileSync, renameSync, existsSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { createHash } from "node:crypto";
import { validGallery } from "./src/photoRefs.js";
const local = process.argv.includes("--rehearsal");
const origin = local
  ? "http://127.0.0.1:8796"
  : "https://gallepulse-suite.appex-property-developers.workers.dev";
const secret = readFileSync(
  local ? ".test/audit/devkey" : ".local/office-key.txt",
  "utf8",
).trim();
let cookie = "";
async function api(route, body) {
  const response = await fetch(origin + "/api/" + route, {
    method: body === undefined ? "GET" : "POST",
    body,
    headers: { origin, cookie, "x-gp-view": "office" },
    redirect: "error",
    signal: AbortSignal.timeout(30000),
  });
  if (!response.ok) throw Error(route + " returned " + response.status);
  return response;
}
const login = await api("login", secret);
cookie = login.headers.get("set-cookie").split(";")[0];
try {
  const get = async (route) => (await api(route)).json();
  const response = await api("state");
  const data = await response.json();
  if (
    data.users[response.headers.get("x-gp-staff")]?.role !== "Administrator" ||
    data.schemaVersion !== 2
  )
    throw Error("Administrator and catalogue v2 required.");
  const ids = await get("photos");
  mkdirSync(".local/backups", { recursive: true });
  const name =
    ".local/backups/" +
    (local ? "test" : "office") +
    "-" +
    Date.now() +
    ".sqlite";
  if (existsSync(name) || existsSync(name + ".partial"))
    throw Error("Choose a new snapshot.");
  const db = new DatabaseSync(name + ".partial");
  try {
    db.exec(
      "BEGIN; CREATE TABLE catalogue(id INTEGER PRIMARY KEY,content TEXT NOT NULL); CREATE TABLE pictures(id TEXT PRIMARY KEY,body BLOB NOT NULL)",
    );
    db.prepare("INSERT INTO catalogue VALUES(1,?)").run(JSON.stringify(data));
    for (const id of ids) {
      const bytes = Buffer.from(
        await (await api("photos/" + id)).arrayBuffer(),
      );
      if ("upload-" + createHash("sha256").update(bytes).digest("hex") !== id)
        throw Error("Damaged photo.");
      db.prepare("INSERT INTO pictures VALUES(?,?)").run(id, bytes);
    }
    const final = await get("state");
    if (
      data.revision !== final.revision ||
      data.generation !== final.generation ||
      JSON.stringify(ids) !== JSON.stringify(await get("photos"))
    )
      throw Error("Office changed during backup. Retry.");
    if (
      ![...data.listings, ...data.proposals].every((row) =>
        validGallery(row, (id) =>
          db.prepare("SELECT 1 FROM pictures WHERE id=?").get(id),
        ),
      )
    )
      throw Error("Missing gallery image.");
    db.exec("COMMIT");
    if (db.prepare("PRAGMA integrity_check").get().integrity_check !== "ok")
      throw Error("Database check failed.");
  } finally {
    db.close();
  }
  renameSync(name + ".partial", name);
  console.log(name, "verified revision", data.revision, "photos", ids.length);
} finally {
  await api("logout", "");
}
