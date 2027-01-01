// Sample visible opaque text only. Review photographs, gradients and alpha layers visually.
import { chromium } from "playwright";
let failures = 0;
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const theme of ["light", "dark"]) {
    const p = await b.newPage({
      colorScheme: theme,
      viewport: { width: 360, height: 790 },
      reducedMotion: "reduce",
    });
    for (const page of [
      "web",
      "web/food",
      "web/map",
      "web/place/galle-lighthouse",
      "web/contact",
      "admin",
    ]) {
      if (page === "admin")
        await p.setViewportSize({ width: 1366, height: 840 });
      await p.goto("http://127.0.0.1:5180/" + page);
      if (page === "admin")
        await p.getByRole("button", { name: "Sign in", exact: true }).click();
      await p.waitForTimeout(650);
      const entries = await p.evaluate(() => {
        const rgb = (s) => s.match(/[0-9.]+/g)?.map(Number);
        const lum = (rgb) =>
          rgb
            .slice(0, 3)
            .map((c) => c / 255)
            .reduce(
              (a, x, i) =>
                a +
                [0.2126, 0.7152, 0.0722][i] *
                  (x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4),
              0,
            );
        const issues = new Set();
        for (const el of document.querySelectorAll("body *")) {
          if (
            ![...el.childNodes].some(
              (n) => n.nodeType === 3 && n.textContent.trim(),
            ) ||
            !el.getClientRects().length
          )
            continue;
          const css = getComputedStyle(el);
          if (css.visibility !== "visible" || !css.color.startsWith("rgb"))
            continue;
          let bg,
            skip = false;
          for (let e = el; e; e = e.parentElement) {
            let failures = 0;
            const b = getComputedStyle(e);
            if (b.backgroundImage !== "none" || b.opacity < 1) {
              skip = true;
              break;
            }
            const c = rgb(b.backgroundColor);
            if (c.length === 3 || c[3] === 1) {
              bg = c;
              break;
            }
            if (c[3] > 0) {
              skip = true;
              break;
            }
          }
          if (skip || !bg) continue;
          const fg = rgb(css.color);
          if (fg.length !== 3) continue;
          const [lo, hi] = [lum(fg), lum(bg)].sort((a, b) => a - b);
          const ratio = (hi + 0.05) / (lo + 0.05),
            size = parseFloat(css.fontSize);
          if (
            ratio <
            (size >= 24 || (size >= 18.66 && +css.fontWeight >= 700) ? 3 : 4.5)
          )
            issues.add(
              el.tagName +
                "." +
                el.className +
                " " +
                ratio.toFixed(2) +
                " " +
                css.color +
                " " +
                bg,
            );
        }
        return [...issues];
      });
      failures += entries.length;
      console.log(theme, page, JSON.stringify(entries.slice(0, 18)));
    }
    await p.close();
  }
} finally {
  await b.close();
}
if (failures) throw Error("Review solid-background contrast failures");
