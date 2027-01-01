// Starts the development app and a real Chrome. Playwright comes from the main
// folder's packages, so run `npm install` there first.
import { createServer } from "vite";
import { chromium } from "playwright";
import { fileURLToPath } from "node:url";

export async function start({ backend } = {}) {
  // Without a named backend /api leads nowhere. The usual port may hold real data.
  process.env.GALLEPULSE_BACKEND = backend ?? "http://127.0.0.1:9";
  process.env.NODE_ENV = "development";
  const server = await createServer({
    root: fileURLToPath(new URL("..", import.meta.url)),
    server: { host: "127.0.0.1", port: 0, strictPort: false, hmr: false, watch: null },
    cacheDir: "node_modules/.vite-test", // never disturbs a running dev server
    logLevel: "silent",
  });
  await server.listen();
  const base = "http://127.0.0.1:" + server.httpServer.address().port;
  const chrome = await chromium.launch({ channel: "chrome" });
  return {
    base,
    async page(options = {}) {
      const context = await chrome.newContext({
        viewport: { width: 360, height: 640 }, hasTouch: true, isMobile: true, ...options,
      });
      const page = await context.newPage();
      page.setDefaultTimeout(15000);
      return page;
    },
    async stop() {
      await chrome.close();
      await server.close();
    },
  };
}
export const tab = (page, name) => page.locator(".tabs").getByRole("button", { name }).click();
export const title = (page, text) =>
  page.waitForFunction((t) => document.querySelector("h1")?.textContent === t, text);
