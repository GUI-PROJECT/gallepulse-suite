import { galleryIds, isUpload } from "../../../src/photoRefs.js";
import credits from "../photos/credits.json" with { type: "json" };

// Photos of Tamil Nadu and Colombo. They must never stand for a place in Galle.
export const notGalle = new Set([65, 81, 82]);

const chosen = new Map(credits.filter((c) => c.listing).map((c) => [c.listing, c]));
const named = new Map(credits.map((c) => [c.file, c]));
export const creditOf = (id) => named.get(id);

/* Every photo of a listing that may be shown, the main one first. May be empty.
   A better photo stands in only for the one wrong photo it was chosen for. When
   Admin changes that photo or adds an upload, Admin's photos are used. */
export function galleryOf(place) {
  const own = [...new Set(galleryIds(place))].filter((id) => isUpload(id) || (Number.isInteger(id) && !notGalle.has(id)));
  const better = chosen.get(place.id);
  if (!better) return own;
  const uploads = own.filter(isUpload);
  if (uploads.length) return [...uploads, ...own.filter((id) => !isUpload(id) && id !== better.replaces)];
  return place.img === better.replaces ? [better.file] : own;
}

// The photos that really show the listing. Uploads come from the staff, so they count too.
const exact = {
  "galle-lighthouse": [32, 1], "galle-fort": [36, 43, 40, 42, 89, 91, 93], "unawatuna-beach": [54, 49],
  "maritime-museum": [56], "galle-clock-tower": [42, 36],
};
export const isIllustrative = (place, id) => !isUpload(id) && !exact[place.id]?.includes(id);

/* Places with a photo that is not on the page yet come first. */
export function freshFirst(places, used = []) {
  const seen = new Set(used);
  const fresh = [], rest = [];
  for (const place of places) {
    const id = galleryOf(place).find((photo) => !seen.has(photo));
    seen.add(id);
    (id === undefined ? rest : fresh).push(place);
  }
  return [...fresh, ...rest];
}
/* One photo for each place, without the same picture twice where that is possible. */
export function leadPhotos(places, used = []) {
  const seen = new Set(used);
  return new Map(places.map((place) => {
    const all = galleryOf(place);
    const id = all.find((photo) => !seen.has(photo)) ?? all[0];
    seen.add(id);
    return [place.id, id];
  }));
}
