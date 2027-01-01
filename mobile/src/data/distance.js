import { anchors, locationUrl, metres } from "../../../src/geo.js";

const point = (c) => Array.isArray(c) && c.length === 2 && c.every(Number.isFinite);
/* Farther than this from Galle Fort, distances do not help anyone. */
export const isFar = (coords) => metres(coords, anchors["galle-fort"]) > 30000;
/* Metres to a place, or null when its position is not known. */
export const metresTo = (place, coords) => (coords && point(place?.coords) ? metres(place.coords, coords) : null);

export function distanceText(m) {
  if (m == null) return "";
  if (m < 75) return "Less than 100 m away";
  if (m < 975) return `About ${Math.round(m / 50) * 50} m away`;
  return `About ${m < 9950 ? (m / 1000).toFixed(1).replace(".0", "") : Math.round(m / 1000)} km away`;
}
// An offer reaches a few dozen metres, so a rough position cannot decide it.
export const roughAbove = 150;
/* Worse than this, a distance would only look exact. Unknown counts as worse. */
export const isRough = (accuracy) => !(accuracy <= 500);
export const inRadius = (offer, coords) => {
  const m = metresTo(offer.listing, coords);
  return m != null && m <= offer.radius;
};

/* The phone's own map app on Android, a map page in a browser. */
export function directionsTo(place, native = !!globalThis.Capacitor?.isNativePlatform?.()) {
  if (!native) return locationUrl(place);
  const at = point(place.coords) ? place.coords.join(",") : "0,0";
  const name = encodeURIComponent(place.name + (point(place.coords) ? "" : ", Galle, Sri Lanka"));
  return point(place.coords) ? `geo:${at}?q=${at}(${name})` : `geo:0,0?q=${name}`;
}
/* Says so when the map pin is not the real door. */
export const placeNote = (place) =>
  !point(place.coords) ? "Exact place not confirmed" : place.precision === "Area only" ? "The pin shows the street only" : "";
