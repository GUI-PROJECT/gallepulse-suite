// What the map shows, and which pins join. No storage or network here.
import { isListed } from "./find.js";
import { metresTo } from "./distance.js";
import { slotsOf } from "./when.js";

const onMap = (p) => Array.isArray(p.coords) && p.coords.length === 2 && p.coords.every(Number.isFinite);
/* Published places and the events that are not over yet. */
export const mapPlaces = (listings, type, ms) =>
  listings.filter((p) => isListed(p) && (!type || p.type === type) && (p.type !== "events" || slotsOf(p, ms).some((s) => s.state !== "ended")));
export const pinned = (places) => places.filter(onMap);

const reach = 46; // two pins this near would cover each other
/* `toPoint` gives the pixel of a position. The picked place and every beach keep
   their own pin, so a sea level is never hidden inside a number. */
export function groupPins(places, toPoint, picked) {
  const all = places.map((p) => ({ id: p.id, type: p.type, ...toPoint(p.coords) }));
  const beaches = all.filter((p) => p.type === "beaches");
  const single = (p) => p.id === picked || p.type === "beaches";
  const groups = [];
  for (const p of all.filter((x) => !single(x))) {
    // A beach says its sea level in words, so others near it stand just below.
    const beach = beaches.find((b) => Math.abs(b.x - p.x) < 72 && Math.abs(b.y - p.y) < reach);
    const at = beach ? { x: beach.x, y: beach.y + reach } : p;
    const near = groups.find((g) => Math.hypot(g.x - at.x, g.y - at.y) < reach);
    if (near) near.ids.push(p.id);
    else groups.push({ x: at.x, y: at.y, ids: [p.id] });
  }
  return [...groups, ...all.filter(single).map(({ x, y, id }) => ({ x, y, ids: [id] }))];
}
/* True when moving closer can never pull these apart. */
export const sameSpot = (places) => places.every((p) => metresTo(p, places[0].coords) < 30);
