import { isUpload } from "../../../src/photoRefs";
import { notGalle } from "./gallery";
import { serverBase } from "./server";
export { photoLabel } from "../../../src/photoRefs";

// The Web's Galle photos, made smaller by scripts/photos.mjs. They are in the app,
// so they also show without internet.
const files = import.meta.glob("../photos/*.webp", { eager: true, query: "?url", import: "default" });
const inside = (id) => files[`../photos/${id}.webp`];

/* The address of a photo in the app, an Admin upload or a newer Web photo. */
export const photoURL = (id) =>
  isUpload(id)
    ? `${serverBase()}/api/photos/${id}`
    : inside(id) ?? (Number.isInteger(id) && !notGalle.has(id) ? `${serverBase()}/images/${id}.jpg` : null);
