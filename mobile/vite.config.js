import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { createReadStream, existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { themeFor, themeKey } from "./src/theme/rule.js";

const tokens = readFileSync(new URL("./src/theme/tokens.css", import.meta.url), "utf8");

// Release builds may only talk to an HTTPS server.
const releaseServer = {
  name: "release-server",
  apply: "build",
  configResolved({ mode, env, logger }) {
    if (mode === "debug") return;
    const address = env.VITE_API_BASE_URL;
    if (!address) logger.warn("VITE_API_BASE_URL is not set. This build has no server to talk to.");
    else if (!address.startsWith("https://")) throw Error("A release build needs an https:// VITE_API_BASE_URL.");
  },
};
const [day, night] = [...tokens.matchAll(/--bg: (#\w+);/g)].map((m) => m[1]);

// Sets the theme before the first paint, from the same rule the app uses.
const firstPaint = {
  name: "first-paint",
  transformIndexHtml: () => [
    {
      tag: "script",
      injectTo: "head-prepend",
      children: `${themeFor.toString()}
let choice; try { choice = localStorage.getItem("${themeKey}"); } catch {}
document.documentElement.dataset.theme = themeFor(choice, Date.now());
if (!CSS.supports("color", "color-mix(in lab, red, red)")) location.replace("/webview.html");`,
    },
    {
      tag: "style",
      injectTo: "head-prepend",
      children: `html{background:${day}}html[data-theme=night]{background:${night}}`,
    },
  ],
};

// Development only: the Web's listing photos, without copying them.
const webPhotos = {
  name: "web-photos",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use((req, res, next) => {
      const name = /^\/images\/(\d+\.jpg)$/.exec(req.url)?.[1];
      const file = name && fileURLToPath(new URL("../public/images/" + name, import.meta.url));
      if (!file || !existsSync(file)) return next();
      res.setHeader("Content-Type", "image/jpeg");
      createReadStream(file).pipe(res);
    });
  },
};

// Development only: /api goes to the local backend, so the phone sees one
// address and the backend needs no CORS change.
const target = process.env.GALLEPULSE_BACKEND || "http://127.0.0.1:5180";
const sameOrigin = (proxy) => {
  const fix = (request) => {
    if (request.getHeader("origin")) request.setHeader("origin", target);
  };
  proxy.on("proxyReq", fix);
  proxy.on("proxyReqWs", fix);
  // When the backend stops, end the phone's live line too, so it notices.
  proxy.on("proxyRes", (answer, _request, response) => answer.on("close", () => response.destroy()));
};

export default defineConfig(({ command, mode }) => ({
  // True in development and in the debug APK (`vite build --mode debug`).
  define: { __DEBUG__: JSON.stringify(command === "serve" || mode === "debug") },
  plugins: [releaseServer, firstPaint, webPhotos, react(), tailwindcss()],
  resolve: { dedupe: ["react", "react-dom", "zustand"] },
  server: {
    port: 5190,
    strictPort: true,
    fs: { allow: [".", "../src"] },
    proxy: { "/api": { target, changeOrigin: true, ws: true, configure: sameOrigin } },
  },
  preview: { port: 5191, strictPort: true },
  build: { target: "chrome111", assetsInlineLimit: 0 },
}));
