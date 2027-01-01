import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const src = new URL("../src/", import.meta.url);
const css = readFileSync(new URL("theme/tokens.css", src), "utf8");
const block = (start) => {
  const from = css.indexOf(start);
  const body = css.slice(from, css.indexOf("}", from));
  return Object.fromEntries(
    [...body.matchAll(/--([\w-]+): (#[0-9a-f]{6,8});/g)].map((m) => [m[1], m[2]]),
  );
};
const day = block(":root {");
const palettes = { day, night: { ...day, ...block(':root[data-theme="night"] {') } };

const channels = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
// A see-through colour is judged on white, the worst photo behind light words.
const solid = (hex) => {
  const alpha = hex.length === 9 ? parseInt(hex.slice(7), 16) / 255 : 1;
  return channels(hex).map((c) => c * alpha + 255 * (1 - alpha));
};
const light = (hex) => {
  const [r, g, b] = solid(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a, b) => {
  const [hi, lo] = [light(a), light(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const pages = ["bg", "surface", "mist"];
const text = [
  ...pages.flatMap((p) => ["ink", "muted", "accent", "danger"].map((t) => [t, p])),
  ...["primary", "sos", "lower", "care", "stop", "panel"].map((p) => ["on-" + p, p]),
  ...["scrim", "plate"].flatMap((p) => [["on-photo", p], ["gold", p]]),
];
const shapes = pages.flatMap((p) => ["edge", "accent", "primary", "sos-edge", "star"].map((t) => [t, p]));

for (const [name, palette] of Object.entries(palettes))
  test(`${name}: words 4.5:1, borders and focus 3:1`, () => {
    const weak = [];
    for (const [list, least] of [[text, 4.5], [shapes, 3]])
      for (const [front, back] of list) {
        assert.ok(palette[front] && palette[back], `missing ${front} or ${back}`);
        const value = ratio(palette[front], palette[back]);
        if (value < least) weak.push(`${front} on ${back} ${value.toFixed(2)}`);
      }
    assert.deepEqual(weak, []);
  });

test("colour values live only in tokens.css", () => {
  const found = readdirSync(src, { recursive: true })
    .filter((f) => /\.(css|jsx?)$/.test(f) && !f.endsWith("tokens.css"))
    .filter((f) => /#[0-9a-f]{3,8}\b|rgba?\(|hsla?\(/i.test(readFileSync(new URL(f.replaceAll("\\", "/"), src), "utf8")));
  assert.deepEqual(found, []);
});
