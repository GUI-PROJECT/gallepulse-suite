import { isUpload } from "../../../src/photoRefs";
import { serverBase } from "./server";
export { photoLabel } from "../../../src/photoRefs";

/* The full address of any listing image: a Web photo number or an Admin upload. */
export const photoURL = (id) =>
  isUpload(id) ? `${serverBase()}/api/photos/${id}` : Number.isInteger(id) ? `${serverBase()}/images/${id}.jpg` : null;
