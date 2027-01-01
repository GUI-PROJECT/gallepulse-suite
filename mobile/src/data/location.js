import { create } from "zustand";
import { Capacitor } from "@capacitor/core";
import { Geolocation } from "@capacitor/geolocation";
import { isFar } from "./distance";

// The position stays in memory until the app closes. It is never saved or sent.
// status: off, asking, on, far, denied, failed
export const useLocation = create(() => ({ status: "off", coords: null, accuracy: 0, at: 0 }));
const set = useLocation.setState;
const fresh = 5 * 60000;
let working;

async function read() {
  if (Capacitor.isNativePlatform()) {
    const answer = await Geolocation.requestPermissions();
    if (![answer.location, answer.coarseLocation].includes("granted")) return set({ status: "denied", coords: null });
  }
  const { coords } = await Geolocation.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000, maximumAge: 30000 });
  const here = [coords.latitude, coords.longitude];
  set({ status: isFar(here) ? "far" : "on", coords: isFar(here) ? null : here, accuracy: coords.accuracy ?? 0, at: Date.now() });
}
/* Call this only after the visitor taps something that needs it. */
export function locate() {
  if (useLocation.getState().status !== "on") set({ status: "asking" });
  return (working ??= read()
    .catch((error) => {
      // A short failure keeps the last position. A refusal removes it.
      const refused = error.code === 1 || /denied/i.test(error.message);
      if (refused) set({ status: "denied", coords: null });
      else if (!useLocation.getState().coords) set({ status: "failed" });
    })
    .finally(() => (working = null)));
}
// Coming back to the app after a walk. Nothing runs while the app is hidden.
document.addEventListener("visibilitychange", () => {
  const { status, at } = useLocation.getState();
  if (!document.hidden && status === "on" && Date.now() - at > fresh) locate();
});
