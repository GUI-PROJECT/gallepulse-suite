// Start either backend with fresh data for an API test. `closing` collects the shutdown steps.
import { preview } from "vite";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import path from "node:path";

export async function startBackend(
  target,
  port,
  temp,
  closing,
  database = "memory",
) {
  if (target === "local") {
    process.env.GP_TEST_DB = database;
    const server = await preview({
      configFile: "backend.config.mjs",
      preview: { port, strictPort: true },
    });
    closing.push(() => {
      server.httpServer.closeAllConnections();
      return server.close();
    });
    return { base: "http://127.0.0.1:" + port };
  }
  const base = "http://localhost:" + port;
  const busy = await fetch(base).then(
    () => true,
    () => false,
  );
  if (busy) throw Error("Port " + port + " is already in use");
  const officeKey = randomBytes(32).toString("hex");
  const child = spawn(
    `npx --yes wrangler@4.173.1 dev --ip 127.0.0.1 --port ${port} --inspector-port 0 --show-interactive-dev-session=false ` +
      `--var OFFICE_KEY:${officeKey} --persist-to "${path.join(temp, "state")}"`,
    {
      shell: true,
      detached: process.platform !== "win32",
      env: { ...process.env, WRANGLER_SEND_METRICS: "false", CI: "1" },
    },
  );
  let log = "";
  for (const s of [child.stdout, child.stderr]) s.on("data", (d) => (log += d));
  const stop = () => {
    try {
      if (process.platform === "win32")
        execFileSync("taskkill", ["/pid", child.pid, "/T", "/F"], {
          stdio: "ignore",
        });
      else process.kill(-child.pid);
    } catch {}
  };
  // An uncaught error skips the normal shutdown.
  process.once("exit", stop);
  const closed = new Promise((done) => child.once("close", done));
  closing.push(() => {
    process.off("exit", stop);
    stop();
    return closed;
  });
  for (let i = 0; i < 160 && child.exitCode === null; i++) {
    const ready = await fetch(base + "/api/state").then(
      (r) => r.ok,
      () => false,
    );
    if (ready) return { base, officeKey };
    await new Promise((r) => setTimeout(r, 500));
  }
  throw Error("Worker did not start\n" + log);
}
