// OSM feature anchors. See public/map-sources.md. Area pins do not identify a fictional business.
export const anchors = {
  "galle-lighthouse": [6.0245517, 80.219373],
  "galle-fort": [6.0304681, 80.216919],
  "flag-rock": [6.0237039, 80.2175489],
  "dutch-reformed-church": [6.0281746, 80.2171391],
  "maritime-museum": [6.0280299, 80.2178332],
  "galle-port": [6.0316083, 80.230025],
  "jungle-beach": [6.0119744, 80.2391711],
  rumassala: [6.0152758, 80.2386402],
  "unawatuna-beach": [6.008167, 80.2443682],
  "galle-clock-tower": [6.0300314, 80.2150684],
  "galle-main-post-office": [6.033537, 80.2176254],
  "galle-international-cricket-stadium": [6.0315601, 80.2159967],
};
const areas = {
  "Pedlar Street": [6.0261781, 80.217934],
  "Church Street": [6.0267078, 80.2177653],
  "Hospital Street": [6.0265162, 80.219416],
  "Lighthouse Street": [6.0245487, 80.2173293],
  "Rampart Street": [6.0288893, 80.2152627],
  "Parawa Street": [6.0259649, 80.2161904],
  "Fort Ramparts": [6.0264707, 80.2147178],
  "Old Town": [6.0283764, 80.2183919],
  Gate: anchors["galle-fort"],
  "Fort Gate": anchors["galle-fort"],
  "Flag Rock": anchors["flag-rock"],
  "Harbour Road": [6.0346572, 80.2280173],
  "Galle City": [6.0328139, 80.214955],
  "Main Street": [6.0342927, 80.2186959],
  Unawatuna: anchors["unawatuna-beach"],
};
export function seedLocation(p) {
  const coords = anchors[p.id] || areas[p.area];
  return {
    ...p,
    coords,
    precision: anchors[p.id]
      ? "Mapped feature"
      : coords
        ? "Area only"
        : "Unverified",
  };
}
export const validPoint = (c) =>
  Array.isArray(c) &&
  c.length === 2 &&
  c.every(Number.isFinite) &&
  c[0] >= 5.998 &&
  c[0] <= 6.052 &&
  c[1] >= 80.195 &&
  c[1] <= 80.265;
const sosZones = ["flag-rock", "unawatuna-beach", "jungle-beach"];
// An alert's GPS position when the Galle map covers it, otherwise the middle of its zone.
export const sosPin = (a) =>
  validPoint(a.coords)
    ? { coords: a.coords, gps: true }
    : { coords: anchors[sosZones[a.spot]] };
export const locationUrl = (p) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(
    validPoint(p.coords)
      ? p.coords.join(",")
      : p.name + ", Galle Fort, Sri Lanka",
  );
export function metres(a, b) {
  return Math.round(Math.hypot((a[0] - b[0]) * 111195, (a[1] - b[1]) * 110580));
}
export const assets = globalThis.location?.protocol === "file:" ? "./" : "/";
export const webHref = (path) =>
  (globalThis.location?.protocol === "file:" ? "#/web" : "/web") + path;
