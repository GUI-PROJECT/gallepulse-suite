import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  await p.goto(new URL("../dist/GallePulse.html", import.meta.url).href);
  const deck = p.locator(".categories");
  await deck.waitFor();
  await p.keyboard.press("Escape");
  await p.waitForTimeout(950);
  const rail = p.locator(".stairRail");
  const [top, travel] = await rail.evaluate((el) => [
    scrollY +
      el.getBoundingClientRect().top -
      parseFloat(el.style.getPropertyValue("--top")),
    parseFloat(el.style.getPropertyValue("--travel")),
  ]);
  const at = async (f) =>
    p.evaluate(
      (y) => scrollTo({ top: y, behavior: "instant" }),
      top + (travel * f) / 3,
    );
  const value = (prop) =>
    deck.evaluate(
      (el, n) => parseFloat(getComputedStyle(el).getPropertyValue(n)),
      prop,
    );
  await at(0.45);
  await p.waitForTimeout(780);
  const between = await value("--turn");
  assert.ok(between > 0 && between < 1);
  await at(0);
  await p.waitForTimeout(850);
  await p.getByLabel("Previous category").click();
  await p.waitForTimeout(220);
  const turn = await value("--turn");
  console.log("quarter turn in progress", turn);
  assert.ok(turn < 0 && turn > -1);
  await p.waitForTimeout(950);
  assert.equal(await value("--turn"), -1);
  await p.getByLabel("Next category").click();
  await p.waitForTimeout(1100);
  assert.equal(await value("--turn"), 0);
} finally {
  await b.close();
}
