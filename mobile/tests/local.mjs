// The real local backend on a copy of its data, in a temporary folder, and a relay
// in front of it that can lose answers. The real data is only ever read.
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, request } from "node:http";
import { createServer as tcp } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../..", import.meta.url));
const real = root + ".local/council.sqlite";
export const ready = existsSync(root + "dist/index.html");
const freePort = () => new Promise((done) => {
  const s = tcp().listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => done(port)); });
});
export const realHash = () => (existsSync(real) ? createHash("sha256").update(readFileSync(real)).digest("hex") : "none");

export async function localBackend(change) {
  const folder = mkdtempSync(join(tmpdir(), "gallepulse-test-"));
  const file = join(folder, "council.sqlite");
  const before = realHash();
  if (existsSync(real)) {
    const db = new DatabaseSync(real, { readOnly: true });
    db.prepare("VACUUM INTO ?").run(file);
    db.close();
  }
  // Waits for its turn, because the server may be writing to the same copy.
  const use = (work) => {
    const db = new DatabaseSync(file, { timeout: 5000 });
    try { return work(db); } finally { db.close(); }
  };
  const data = () => use((db) => JSON.parse(db.prepare("SELECT content FROM catalogue WHERE id=1").get().content));
  const edit = (work) => use((db) => {
    db.exec("BEGIN IMMEDIATE");
    const d = JSON.parse(db.prepare("SELECT content FROM catalogue WHERE id=1").get().content);
    work(d);
    d.revision++;
    db.prepare("UPDATE catalogue SET content=? WHERE id=1").run(JSON.stringify(d));
    db.exec("COMMIT");
  });
  const port = await freePort();
  const url = "http://127.0.0.1:" + port;
  const server = spawn(process.execPath, ["node_modules/vite/bin/vite.js", "preview", "--config", "backend.config.mjs", "--port", String(port)], {
    cwd: root, env: { ...process.env, GP_TEST_DB: file }, stdio: "ignore",
  });
  const gone = new Promise((done) => server.once("exit", done));
  for (let i = 0; i < 100 && !(await fetch(url + "/api/state").then((r) => r.ok, () => false)); i++) await new Promise((r) => setTimeout(r, 200));
  // The clock stands at a time when every demo event is still ahead.
  edit((d) => {
    d.demoAnchorMs = Date.parse("2026-12-29T16:10:00+05:30");
    d.paused = true;
    change?.(d);
  });
  return {
    url, port, file, data, edit,
    tickets: (holder) => data().tickets.filter((t) => t.holder === holder),
    async stop() {
      server.kill();
      await gone;
      rmSync(folder, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 });
      if (existsSync(folder)) throw Error("The temporary data is still there: " + folder);
      if (realHash() !== before) throw Error("The real data changed during the test.");
    },
  };
}
/* `mode` for bookings: "ok", "lose" (the server saves, the answer never arrives),
   "hold" (it saves, and the answer waits) or "down" (nothing gets through). */
export async function relay(target) {
  const open = new Set();
  const it = { mode: "ok", my: "ok", sent: [], answers: [], held: [] };
  const server = createServer((req, res) => {
    const booking = req.url === "/api/bookings" && req.method === "POST";
    if (it.mode === "down") return req.socket.destroy();
    if (req.url === "/api/my" && it.my !== "ok" && req.method === "GET") {
      res.writeHead(it.my === "fail" ? 500 : 200, { "Content-Type": "application/json", "Access-Control-Allow-Origin": req.headers.origin ?? "*" });
      return res.end(it.my === "fail" ? '{"error":"server_error","message":"Test"}' : JSON.stringify({ generation: 0, revision: 9e6, name: "", tickets: [], alerts: [], enquiries: [], reviews: [] }));
    }
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => {
      const body = Buffer.concat(chunks);
      if (booking) it.sent.push(JSON.parse(body));
      const out = request({ host: "127.0.0.1", port: target.port, path: req.url, method: req.method, headers: { ...req.headers, host: "127.0.0.1:" + target.port } }, (answer) => {
        const pass = () => {
          res.writeHead(answer.statusCode, answer.headers);
          answer.pipe(res);
        };
        if (!booking) return pass();
        it.answers.push(answer.statusCode);
        if (it.mode === "lose") return req.socket.destroy();
        if (it.mode === "hold") return it.held.push(pass);
        pass();
      });
      out.on("error", () => res.destroy());
      res.on("close", () => out.destroy());
      out.end(body);
    });
  });
  server.on("connection", (s) => { open.add(s); s.on("close", () => open.delete(s)); });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  it.url = "http://127.0.0.1:" + server.address().port;
  it.cut = () => { it.mode = "down"; for (const s of open) s.destroy(); };
  it.stop = () => { it.cut(); return new Promise((r) => server.close(r)); };
  return it;
}
