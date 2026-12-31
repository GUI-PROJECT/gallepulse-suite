import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { Sun, Moon } from "lucide-react";

export default function ThemeSwitch() {
  const root = document.documentElement;
  const [theme, setTheme] = useState(root.dataset.theme);
  const dark = theme === "dark";
  function apply(value) {
    root.dataset.theme = value;
    document.querySelector('meta[name="theme-color"]').content =
      value === "dark" ? "#0b1c21" : "#fbf8f2";
    setTheme(value);
  }
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function follow() {
      let choice;
      try {
        choice = localStorage.getItem("gallepulse.theme");
      } catch {}
      apply(
        choice === "dark" || choice === "light"
          ? choice
          : media.matches
            ? "dark"
            : "light",
      );
    }
    follow();
    window.addEventListener("storage", follow);
    media.addEventListener("change", follow);
    return () => {
      window.removeEventListener("storage", follow);
      media.removeEventListener("change", follow);
    };
  }, []);
  function toggle(event) {
    const next = dark ? "light" : "dark";
    try {
      localStorage.setItem("gallepulse.theme", next);
    } catch {}
    if (
      !document.startViewTransition ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      apply(next);
      return;
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const x = rect.x + rect.width / 2,
      y = rect.y + rect.height / 2;
    const r = Math.hypot(
      Math.max(x, innerWidth - x),
      Math.max(y, innerHeight - y),
    );
    root.style.setProperty("--reveal-center", x + "px " + y + "px");
    root.style.setProperty("--reveal-radius", Math.ceil(r) + "px");
    root.classList.add("changing-theme");
    const tx = document.startViewTransition(() => flushSync(() => apply(next)));
    tx.finished.finally(() => root.classList.remove("changing-theme"));
  }
  const label = dark ? "Switch to light mode" : "Switch to dark mode";
  return (
    <button className="mode" aria-label={label} title={label} onClick={toggle}>
      <Sun size={20} />
      <Moon size={20} />
    </button>
  );
}
