import { after, before, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync, readdirSync, rmSync, statSync } from "node:fs";
import { extname } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { fakeServer } from "./fake.mjs";

const root = new URL("../", import.meta.url);
const folder = fileURLToPath(root);
const read = (path) => readFileSync(new URL(path, root), "utf8");
const main = "android/app/src/main/";
const builds = { release: "node_modules/.test-release", debug: "node_modules/.test-debug" };
const files = (dir) => readdirSync(new URL(dir, root), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => f.parentPath + "/" + f.name);

before(() => {
  const vite = fileURLToPath(new URL("node_modules/vite/bin/vite.js", root));
  for (const [mode, out] of Object.entries(builds))
    execFileSync(process.execPath, [vite, "build", "--mode", mode === "debug" ? "debug" : "production", "--outDir", out, "--emptyOutDir", "--logLevel", "error"],
      { cwd: folder, env: { ...process.env, NODE_ENV: "production", VITE_API_BASE_URL: mode === "debug" ? "" : "https://hosted.test" } });
});
after(() => { for (const out of Object.values(builds)) rmSync(new URL(out, root), { recursive: true, force: true }); });

test("plain HTTP is allowed only in the debug build and only to 127.0.0.1", () => {
  const release = read(main + "res/xml/network_security_config.xml");
  const debug = read("android/app/src/debug/res/xml/network_security_config.xml");
  assert.ok(!release.includes('cleartextTrafficPermitted="true"'));
  assert.match(release, /<base-config cleartextTrafficPermitted="false"/);
  assert.deepEqual([...debug.matchAll(/<domain [^>]*>([^<]+)</g)].map((m) => m[1]), ["127.0.0.1"]);
  assert.match(debug, /<base-config cleartextTrafficPermitted="false"/);
  const manifest = read(main + "AndroidManifest.xml");
  assert.match(manifest, /networkSecurityConfig="@xml\/network_security_config"/);
  assert.ok(!/usesCleartextTraffic="true"/.test(manifest));
  const config = JSON.parse(read("capacitor.config.json"));
  assert.equal(config.android.allowMixedContent, false);
  assert.equal(config.server.cleartext, undefined);
  assert.equal(config.server.url, undefined);
});
test("a release build refuses a plain HTTP server", () => {
  const vite = fileURLToPath(new URL("node_modules/vite/bin/vite.js", root));
  const run = spawnSync(process.execPath, [vite, "build", "--outDir", "node_modules/.test-http"], {
    cwd: folder, encoding: "utf8", env: { ...process.env, NODE_ENV: "production", VITE_API_BASE_URL: "http://example.com" },
  });
  assert.notEqual(run.status, 0);
  assert.match(run.stderr + run.stdout, /https/);
});
test("backup is off, only internet and location are asked for, and the token is never logged", () => {
  const manifest = read(main + "AndroidManifest.xml");
  assert.match(manifest, /allowBackup="false"/);
  assert.match(manifest, /dataExtractionRules=/);
  assert.deepEqual([...manifest.matchAll(/uses-permission android:name="([^"]+)"/g)].map((m) => m[1]), ["INTERNET", "ACCESS_COARSE_LOCATION", "ACCESS_FINE_LOCATION"].map((n) => "android.permission." + n));
  assert.equal(JSON.parse(read("capacitor.config.json")).loggingBehavior, "none");
});
test("splash and window colours match the page", () => {
  const css = read("src/theme/tokens.css");
  const [day, night] = [...css.matchAll(/--bg: (#\w{6})/g)].map((m) => m[1].toUpperCase());
  const colour = (file, name) => read(main + file).match(new RegExp(`name="${name}">(#\\w+)`))[1];
  assert.deepEqual([colour("res/values/colors.xml", "page"), colour("res/values/colors.xml", "page_day")], [day, day]);
  assert.deepEqual([colour("res/values-night/colors.xml", "page"), colour("res/values/colors.xml", "page_night")], [night, night]);
});
test("git ignores keys, local settings and build output", () => {
  const paths = ["android/local.properties", "android/app/release.jks", "android/my.keystore", "android/keystore.properties", "android/app/build/outputs/apk/debug/app-debug.apk",
    "android/.gradle/x", "android/build/x", "android/app/src/main/assets/public/index.html", "dist/index.html", "app.aab"];
  const ignored = execFileSync("git", ["check-ignore", ...paths], { cwd: folder, encoding: "utf8" }).trim().split(/\r?\n/);
  assert.deepEqual(ignored, paths);
});
test("the release build has no 3D, video, sample data or developer pages, and stays small", () => {
  const list = files(builds.release);
  assert.deepEqual(list.filter((f) => /\.(mp4|glb|gltf|jpe?g|png|map)$/.test(f)), []);
  const text = list.filter((f) => /\.(js|html|css)$/.test(f)).map((f) => readFileSync(f, "utf8")).join("\n");
  const seeds = readFileSync(new URL("../src/seeds.js", root), "utf8");
  const names = [...seeds.matchAll(/^ {4}"([^"]{6,40})",\r?\n {4}"(?:attractions|beaches|food|hotels|events)"/gm)].map((m) => m[1]);
  assert.ok(names.length > 10);
  // Photo credits and the street names of the map may name a place.
  const credits = readFileSync(new URL("../src/photos.json", root), "utf8") + read("src/photos/credits.json") + read("src/map/galle.json");
  for (const word of [...names.filter((n) => !credits.includes(n)), "WebGLRenderer", "Nila Silva", "Examples only", "New address", "127.0.0.1:5180"])
    assert.ok(!text.includes(word), "found " + word);
  // The map's data has its own limit.
  const isMap = (f) => /[\\/]galle-[\w-]+\.js$/.test(f), isPhoto = (f) => f.endsWith(".webp");
  const size = (test) => list.filter(test).reduce((n, f) => n + statSync(f).size, 0);
  assert.equal(list.filter(isMap).length, 1);
  assert.ok(size(isMap) < 1.5e6);
  assert.ok(size((f) => !isMap(f) && !isPhoto(f)) < 1e6);
  assert.ok(size(isPhoto) < 6e6);
});
test("the app's https://localhost page may call the local server on 127.0.0.1", async () => {
  const fake = await fakeServer();
  // Chrome asks people before a page may use 127.0.0.1. Android WebView has no such
  // question, so it is off here. CORS and mixed content rules are still checked.
  const chrome = await chromium.launch({ channel: "chrome", args: ["--disable-features=LocalNetworkAccessChecks"] });
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
  try {
    const page = await chrome.newPage();
    const asked = [];
    page.on("request", (r) => asked.push(r.url()));
    await page.route("https://localhost/**", (r) => {
      const path = new URL(r.request().url()).pathname;
      const file = path === "/" ? "/index.html" : path;
      return r.fulfill({ contentType: types[extname(file)], body: readFileSync(new URL(builds.debug + file, root)) });
    });
    await page.addInitScript((url) => localStorage.setItem("CapacitorStorage.server", url), fake.url);
    await page.goto("https://localhost/");
    await page.getByText("Test lighthouse").first().waitFor();
    await page.waitForTimeout(500);
    assert.equal(fake.streams.size, 1, "live updates too");
    assert.equal(fake.devices, 1);
    assert.deepEqual(asked.filter((u) => u.includes(":5180")), [], "nothing is asked before the address is known");
    // An old WebView gets the update page instead of a broken one.
    const old = await chrome.newPage();
    await old.addInitScript(() => { CSS.supports = () => false; });
    await old.route("https://localhost/**", (r) => {
      const path = new URL(r.request().url()).pathname;
      const file = path === "/" ? "/index.html" : path;
      return r.fulfill({ contentType: types[extname(file)], body: readFileSync(new URL(builds.debug + file, root)) });
    });
    await old.goto("https://localhost/");
    await old.getByText("Please update Android System WebView").waitFor();
  } finally {
    await chrome.close();
    await fake.stop();
  }
});
