import { create } from "zustand";
import { Capacitor } from "@capacitor/core";
import { Keyboard } from "@capacitor/keyboard";

export const useKeyboard = create(() => ({ shown: false }));
const set = (shown) => useKeyboard.setState({ shown });

export function startKeyboard() {
  if (Capacitor.isNativePlatform()) {
    Keyboard.addListener("keyboardWillShow", () => set(true));
    Keyboard.addListener("keyboardWillHide", () => set(false));
    return;
  }
  // A browser only tells us that the visible part of the page became shorter.
  const view = window.visualViewport;
  let tallest = view.height;
  let width = view.width;
  view.addEventListener("resize", () => {
    if (view.width !== width) {
      width = view.width;
      tallest = view.height;
    }
    tallest = Math.max(tallest, view.height);
    set(tallest - view.height > 150 && !!document.activeElement?.matches("input, textarea"));
  });
}
