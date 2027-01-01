import { create } from "zustand";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { isFar, isRough } from "./distance";
import { finder, problemOf } from "./position";

// The position stays in memory until the app closes. It is never saved or sent.
// status: off, asking, on, far, failed, denied, disabled, declined, offline
// rough: the position is too uncertain for distances
const nothing = { coords: null, accuracy: 0, at: 0, rough: false };
export const useLocation = create(() => ({ status: "off", slow: false, ...nothing }));
const set = useLocation.setState;
const fresh = 5 * 60000;
let current;

/* For callers with their own options. SOS must never use a 5-minute-old position,
   so it must call this with its own tries. See position.js. */
export const findPosition = finder(Geolocation, () => Capacitor.isNativePlatform());

/* Call this only after the visitor taps something that needs it. */
export async function locate() {
  if (useLocation.getState().status !== "on") set({ status: "asking", slow: false });
  current = findPosition(undefined, () => set({ slow: true }));
  try {
    const { coords, accuracy, at } = await current.result;
    set(isFar(coords) ? { status: "far", ...nothing } : { status: "on", coords, accuracy, at, rough: isRough(accuracy) });
  } catch (error) {
    const problem = problemOf(error);
    if (problem === "cancelled") return;
    // A short failure keeps the last position. A refusal removes it.
    if (problem !== "failed" || !useLocation.getState().coords) set({ status: problem, ...nothing });
  }
}
export function cancelLocate() {
  current?.cancel();
  if (useLocation.getState().status === "asking") set({ status: "off" });
}
// Coming back to the app after a walk. Nothing runs while the app is hidden.
document.addEventListener("visibilitychange", () => {
  const { status, at } = useLocation.getState();
  if (!document.hidden && status === "on" && Date.now() - at > fresh) locate();
});
