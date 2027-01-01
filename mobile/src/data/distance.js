import { anchors, metres } from "../../../src/geo.js";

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
export const inRadius = (offer, coords) => {
  const m = metresTo(offer.listing, coords);
  return m != null && m <= offer.radius;
};
