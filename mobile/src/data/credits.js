// One credit for every picture in the app. The numbered ones come from the Web's
// photos.json, the named ones from src/photos/credits.json.
import web from "../../../src/photos.json" with { type: "json" };
import named from "../photos/credits.json" with { type: "json" };
import { notGalle } from "./gallery.js";

const titleOf = (page) => decodeURIComponent(page.split("/File:")[1] ?? "").replaceAll("_", " ").replace(/\.\w+$/, "");
const numbered = Object.entries(web).filter(([id]) => !notGalle.has(+id)).map(([id, p]) => ({
  file: id, name: p.label, title: titleOf(p.src), author: p.author, source: p.src, licence: p.lic, licenceLink: p.url, changes: "resized",
}));
export const listingCredits = named.filter((c) => c.listing);
export const otherCredits = [...named.filter((c) => !c.listing), ...numbered];
export const photoCredits = [...listingCredits, ...otherCredits];
/* Share-alike licences pass on to our edited version. */
export const shareAlike = (c) => c.licence.startsWith("CC BY-SA");

/* `date` is the day of the data, printed by scripts/map.mjs. */
export const mapCredit = {
  name: "© OpenStreetMap contributors", source: "https://www.openstreetmap.org/copyright",
  licence: "ODbL 1.0", licenceLink: "https://opendatacommons.org/licenses/odbl/1-0/", date: "2027-01-01",
};
export const ownArtwork = [
  { name: "GallePulse logo", files: ["src/shell/Logo.jsx"] },
  { name: "App icon and opening screen", files: ["res/drawable/ic_launcher_foreground.xml", "res/drawable/splash.xml"] },
  { name: "Panel for a missing photo", files: ["src/ui/kinds.jsx"] },
];
