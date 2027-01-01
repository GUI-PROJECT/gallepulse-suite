// Makes src/photos/*.webp from the Web's photos: node scripts/photos.mjs
// Needs Chrome. Photos 65, 81 and 82 do not show Galle and are never copied.
// The photos named in src/photos/credits.json were chosen by hand and are left alone.
import { chromium } from "playwright";
import { readFileSync, writeFileSync } from "node:fs";
import credits from "../../src/photos.json" with { type: "json" };
import { notGalle } from "../src/data/gallery.js";

const web = new URL("../../public/", import.meta.url);
const out = new URL("../src/photos/", import.meta.url);
const list = Object.keys(credits).filter((id) => !notGalle.has(+id)).map((id) => [id, `images/${id}.jpg`]);
list.push(["night", "lighthouse-night.jpg"]);
const chrome = await chromium.launch({ channel: "chrome" });
const page = await chrome.newPage();
let total = 0;
for (const [name, file] of list) {
  const source = "data:image/jpeg;base64," + readFileSync(new URL(file, web)).toString("base64");
  const text = await page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.min(1080, image.naturalWidth);
    canvas.height = Math.round((image.naturalHeight * canvas.width) / image.naturalWidth);
    const pen = canvas.getContext("2d");
    pen.imageSmoothingQuality = "high";
    pen.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/webp", 0.8);
  }, source);
  const bytes = Buffer.from(text.split(",")[1], "base64");
  writeFileSync(new URL(name + ".webp", out), bytes);
  total += bytes.length;
}
await chrome.close();
console.log(`${list.length} photos, ${(total / 1e6).toFixed(2)} MB`);
