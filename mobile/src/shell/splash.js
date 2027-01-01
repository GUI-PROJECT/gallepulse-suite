import { Capacitor } from "@capacitor/core";
import { SplashScreen } from "@capacitor/splash-screen";
import { useData } from "../data/store";

// The splash leaves when saved data, live data or the offline screen is drawn.
// capacitor.config.json ends it after 3 seconds in every case.
export function hideSplash() {
  if (!Capacitor.isNativePlatform()) return;
  const drawn = () => requestAnimationFrame(() => requestAnimationFrame(() => SplashScreen.hide().catch(() => {})));
  if (useData.getState().phase !== "loading") return drawn();
  const stop = useData.subscribe((s) => {
    if (s.phase === "loading") return;
    stop();
    drawn();
  });
}
