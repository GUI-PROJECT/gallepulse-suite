// Database-free cross-client rehearsal. Host both apps at one loopback origin.
import { createServer, preview } from "vite";
import path from "node:path";
const web = await preview({
  root: path.resolve("../gallepulse-web"),
  configFile: false,
  preview: { port: 4198, host: "127.0.0.1", strictPort: true },
});
const proxy = Object.fromEntries(
  ["/web", "/assets", "^/[^/]+\\.(mp4|jpg|webm)$"].map((prefix) => [
    prefix,
    "http://127.0.0.1:4198",
  ]),
);
try {
  const server = await createServer({
    root: path.resolve("../gallepulse-admin"),
    server: { host: "127.0.0.1", strictPort: true, port: 5176, proxy },
  });
  await server.listen();
  server.printUrls();
  for (const signal of ["SIGTERM", "SIGINT"])
    process.once(signal, async () => {
      await server.close();
      await web.close();
      process.exit(0);
    });
} catch (e) {
  await web.close();
  throw e;
}
