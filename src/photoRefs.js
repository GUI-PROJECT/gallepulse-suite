import photos from "./photos.json" with { type: "json" };
import { apiURL } from "./api.js";

export const isUpload = (id) =>
  typeof id === "string" && /^upload-[a-f0-9]{64}$/.test(id);
export const photoURL = (id) =>
  isUpload(id)
    ? apiURL("photos/" + id)
    : (globalThis.location?.protocol === "file:" ? "./" : "/") +
      "images/" +
      id +
      ".jpg";
export const photoLabel = (id, fallback = "Council photograph") =>
  photos[id]?.label || fallback;
export const galleryIds = (p) => p.images ?? [p.img, p.other];
export function validGallery(p, stored = () => false) {
  const gallery = galleryIds(p);
  if (!Array.isArray(gallery) || !gallery.length || gallery.length > 100)
    return false;
  if (gallery[0] !== p.img || (gallery[1] ?? gallery[0]) !== p.other)
    return false;
  return gallery.every((id) =>
    Number.isInteger(id)
      ? Object.hasOwn(photos, id)
      : isUpload(id) && stored(id),
  );
}
