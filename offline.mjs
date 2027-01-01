// Emit a file:// entry point alongside the normal Vite build. Keep dist together.
import { readFileSync, writeFileSync } from "node:fs";

import { build } from "vite";
// file:// cannot fetch ES module chunks. Inline a second production build
// in memory, leaving the network build split by feature.
const { output } = await build({
  mode: "offline",
  logLevel: "error",
  build: {
    write: false,
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
});
const asset = (name) => output.find((item) => item.fileName === name);
const document = asset("index.html").source;
const js = document.match(/src="\/(assets\/[^"]+\.js)"/)[1];
const css = document.match(/href="\/(assets\/[^"]+\.css)"/)[1];
// Embed the deck and flight textures. file:// images cannot be sampled directly by WebGL.
const deckImages = Object.fromEntries(
  [32, 54, 66, 82, 91, 36, 11].map((id) => [
    id,
    "data:image/jpeg;base64," +
      readFileSync("dist/images/" + id + ".jpg").toString("base64"),
  ]),
);
const towerImages = Object.fromEntries(
  [
    "day",
    "night",
    "study",
    "base",
    "rampart",
    "lantern",
    "fresnel",
    "window",
  ].map((time) => [
    time,
    "data:image/jpeg;base64," +
      readFileSync("dist/lighthouse-" + time + ".jpg").toString("base64"),
  ]),
);
const offline = document
  .replace(/<script type="module"[^>]+><\/script>/, "")
  .replace(
    /<link rel="stylesheet"[^>]+>/,
    () =>
      "<style>" +
      asset(css).source.replaceAll("/assets/", "./assets/") +
      "</style>",
  )
  .replaceAll('href="/', 'href="./')
  .replaceAll('src="/', 'src="./')
  .replace(
    "</body>",
    () =>
      "<script>window.galleDeck=" +
      JSON.stringify(deckImages) +
      ";window.galleTowers=" +
      JSON.stringify(towerImages) +
      "</script>" +
      '<script type="module">' +
      asset(js).code.replaceAll("</script", "<\\/script") +
      "</script></body>",
  );
writeFileSync("dist/GallePulse.html", offline);

// Keep both entry points on one file origin for the offline walkthrough.
writeFileSync(
  "dist/GallePulse-Admin.html",
  '<!doctype html><meta charset="utf-8"><title>GallePulse staff</title><script>location.replace("./GallePulse.html#/admin")</script><a href="./GallePulse.html#/admin">Open council office</a>',
);
