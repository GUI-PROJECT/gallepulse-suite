import { galleryIds, isUpload } from "../../../src/photoRefs.js";

// Photos of Tamil Nadu and Colombo. They must never stand for a place in Galle.
export const notGalle = new Set([65, 81, 82]);

/* Every photo of a listing that may be shown, the main one first. May be empty. */
export const galleryOf = (place) =>
  [...new Set(galleryIds(place))].filter((id) => isUpload(id) || (Number.isInteger(id) && !notGalle.has(id)));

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
