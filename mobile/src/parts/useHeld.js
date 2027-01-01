import { useEffect, useLayoutEffect, useRef, useState } from "react";

const settle = 4000;
const sign = (view) => JSON.stringify(view);
const keysOf = (view) => Object.entries(view).flatMap(([part, list]) => (Array.isArray(list) ? list.map((v) => (part === "order" ? "places" : part) + v) : []));
/* Keeps the order of a page still while someone reads it. `view` holds only names
   of things, so their details stay live. It is replaced when the page opens, in its
   first seconds before any touch, when `mode` changes, or when `show` is called. */
export function useHeld(view, mode) {
  const [held, hold] = useState(null);
  const touched = useRef(false);
  const born = useRef(0);
  useEffect(() => {
    born.current = Date.now();
    const main = document.querySelector("main");
    const touch = () => (touched.current = true);
    const signs = ["pointerdown", "wheel", "keydown"];
    signs.forEach((s) => main.addEventListener(s, touch, { passive: true }));
    return () => signs.forEach((s) => main.removeEventListener(s, touch));
  }, []);
  const text = view && sign(view);
  const calm = held && held.mode === mode && (touched.current || (born.current && Date.now() - born.current > settle));
  useLayoutEffect(() => {
    if (text && !calm) hold({ mode, text, view: JSON.parse(text) });
  }, [text, mode, calm]);
  const old = new Set(held ? keysOf(held.view) : []);
  return {
    held: held?.view ?? view,
    isNew: !!view && !!held && keysOf({ ...view, order: null }).some((k) => !old.has(k)),
    show: () => hold({ mode, text, view }),
  };
}
