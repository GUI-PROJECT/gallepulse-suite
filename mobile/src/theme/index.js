import { create } from "zustand";
import { useEffect } from "react";
import { Capacitor, registerPlugin, SystemBars, SystemBarsStyle } from "@capacitor/core";
import { themeFor, themeKey } from "./rule";

const Look = registerPlugin("Look"); // LookPlugin.java
const root = document.documentElement;
const saved = () => {
  try {
    const value = localStorage.getItem(themeKey);
    return value === "day" || value === "night" ? value : "auto";
  } catch {
    return "auto";
  }
};
export const useTheme = create(() => ({
  choice: saved(),
  theme: root.dataset.theme,
}));

// A screen that must not change colour (booking, SOS) holds the theme.
const holds = new Set();
const typing = () =>
  !!document.activeElement?.matches(
    "textarea, select, [contenteditable], input:not([type=radio], [type=checkbox], [type=button])",
  );
let fading;
function paint(theme) {
  if (root.dataset.theme !== theme) {
    clearTimeout(fading);
    root.classList.add("theme-fade");
    root.dataset.theme = theme;
    fading = setTimeout(() => root.classList.remove("theme-fade"), 1050);
  }
  document
    .querySelector('meta[name="theme-color"]')
    .setAttribute("content", getComputedStyle(root).getPropertyValue("--bg"));
  useTheme.setState({ theme });
  if (!Capacitor.isNativePlatform()) return;
  // The window first: changing it can reset the status bar icons.
  Look.set({ choice: useTheme.getState().choice })
    .catch(() => {})
    .then(() => SystemBars.setStyle({ style: theme === "night" ? SystemBarsStyle.Dark : SystemBarsStyle.Light }))
    .catch(() => {});
}
function check() {
  const theme = themeFor(useTheme.getState().choice, Date.now());
  if (theme !== root.dataset.theme && !holds.size && !typing()) paint(theme);
}
export function chooseTheme(choice) {
  try {
    if (choice === "auto") localStorage.removeItem(themeKey);
    else localStorage.setItem(themeKey, choice);
  } catch {
    // The choice still works until the app closes.
  }
  useTheme.setState({ choice });
  paint(themeFor(choice, Date.now()));
}
export function useThemeHold(active = true) {
  useEffect(() => {
    if (!active) return;
    const hold = {};
    holds.add(hold);
    return () => {
      holds.delete(hold);
      check();
    };
  }, [active]);
}
export function startTheme() {
  paint(root.dataset.theme);
  setInterval(check, 20000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) check();
  });
  // Runs after the field has really lost focus.
  document.addEventListener("focusout", () => setTimeout(check));
}
