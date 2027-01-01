// Opens the development app to phones on the same Wi-Fi.
import { createServer } from "vite";
import { networkInterfaces } from "node:os";

const virtual = /vethernet|wsl|virtual|vmware|docker|tailscale|hamachi|vpn|loopback/i;
const addresses = Object.entries(networkInterfaces())
  .filter(([name]) => !virtual.test(name))
  .flatMap(([name, list]) => list.map((item) => ({ name, ...item })))
  .filter((a) => a.family === "IPv4" && !a.internal && !/^(169\.254|192\.168\.56)\./.test(a.address))
  .sort((a, b) => /wi-?fi|wlan/i.test(b.name) - /wi-?fi|wlan/i.test(a.name));

const server = await createServer({ server: { host: "0.0.0.0" } });
await server.listen();
const { port } = server.config.server;
const backend = server.config.server.proxy["/api"].target;
const ready = await fetch(backend + "/api/state", { signal: AbortSignal.timeout(3000) })
  .then((r) => r.ok, () => false);

console.log("\nOn your phone (same Wi-Fi), open:");
for (const a of addresses) console.log(`  http://${a.address}:${port}   (${a.name})`);
if (!addresses.length) console.log("  No Wi-Fi address found. Connect this PC to Wi-Fi.");
console.log(`\nLocal backend ${backend}: ${ready ? "connected" : "NOT running. In the main folder run: npm run backend"}`);
console.log("Stop with Ctrl+C.\n");
