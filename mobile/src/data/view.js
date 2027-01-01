import { useEffect, useState } from "react";
import { derive, stamp } from "../../../src/office";
import { useData } from "./store";

/* The public data at this minute: ended sea advice becomes "Unknown" by itself. */
export function usePublic() {
  const state = useData((s) => s.state);
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 15000);
    return () => clearInterval(timer);
  }, []);
  return state && derive(structuredClone(state));
}
const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
const shortDay = (text) => Number(text.slice(8, 10)) + " " + months[Number(text.slice(5, 7)) - 1];
/* 14:20 today, or 31 Dec, 14:20. Always Galle time. */
export function galleTime(ms, today = Date.now()) {
  const text = stamp(ms);
  const time = text.slice(11);
  return text.slice(0, 10) === stamp(today).slice(0, 10) ? time : shortDay(text) + ", " + time;
}
export const galleDay = (date) => shortDay(date);
export const priceText = (p) =>
  p.price === "Free" ? "Free" : "LKR " + p.price + (p.type === "hotels" ? " / night" : "");
export const typeNames = {
  attractions: "Attractions", beaches: "Beaches", food: "Food & cafés", hotels: "Hotels & stays", events: "Events",
};
