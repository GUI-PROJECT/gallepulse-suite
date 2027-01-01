// Search and filters. No storage or network here, so tests can check every rule.
import { metresTo } from "./distance.js";
import { openState, slotsOf } from "./when.js";

const typeWords = { attractions: "attractions", beaches: "beaches", food: "food cafés restaurants", hotels: "hotels stays", events: "events" };
/* Suspended events stay visible, because people may already plan to go. */
export const isListed = (place) => place?.status === "published" || (place?.type === "events" && place.status === "suspended");

const plain = (text) => text.toLowerCase().normalize("NFD").replace(/[’'\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim();
export const partsOf = (place) => (place.tags ?? "").split(/[·,]/).map((t) => t.trim()).filter(Boolean);
/* Every word must be somewhere. Cuisine, menu and dietary words are in the tags. */
export function matches(place, query) {
  const target = plain([place.name, place.aliases, place.area, place.tags, typeWords[place.type]].flat().filter(Boolean).join(" "));
  return plain(query).split(" ").every((word) => target.includes(word));
}
export const diets = ["Vegetarian", "Vegan", "Halal", "Gluten-free"];
export const isDiet = (part) => diets.find((d) => new RegExp(`(?<!\\b(non|not|no)[- ])\\b${d.replace("-", "[- ]")}\\b`, "i").test(part));
export const dietsOf = (place) => [...new Set(partsOf(place).map(isDiet).filter(Boolean))];
const starPart = /^([1-5]) stars?$/i;
export const isStars = (part) => starPart.test(part);
export const starsOf = (place) => +(place.type === "hotels" && partsOf(place).map((p) => starPart.exec(p)?.[1]).find(Boolean)) || null;
export const priceOf = (place) => (place.price === "Free" ? 0 : /^[\d,]+$/.test(place.price ?? "") ? +place.price.replaceAll(",", "") : null);

export const noFilters = { type: "", open: false, price: null, distance: null, diet: [], stars: [] };
/* Only the filters that mean something for the chosen category. */
export const filtersFor = (type) => ({
  open: !["hotels", "events"].includes(type),
  price: { "": [0, 1000], attractions: [0, 1000], beaches: [], food: [1000, 2000], hotels: [15000, 25000], events: [0, 2000] }[type],
  distance: [500, 1000, 3000],
  diet: type === "food",
  stars: type === "hotels",
});
/* Changing the category drops what no longer fits. */
export function withType(filters, type) {
  const fit = filtersFor(type);
  return {
    ...filters,
    type,
    open: fit.open && filters.open,
    price: fit.price.includes(filters.price) ? filters.price : null,
    diet: fit.diet ? filters.diet : [],
    stars: fit.stars ? filters.stars : [],
  };
}
export function find(listings, query, filters, { ms, coords }) {
  const near = new Map(coords ? listings.map((p) => [p.id, metresTo(p, coords)]) : []);
  const openNow = (p) => (p.type === "events" ? slotsOf(p, ms).some((s) => s.state === "on") && p.status === "published" : openState(p.hours, ms).open === true);
  const found = listings.filter((p) =>
    isListed(p) &&
    (!filters.type || p.type === filters.type) &&
    matches(p, query) &&
    (!filters.open || openNow(p)) &&
    (filters.price == null || (priceOf(p) != null && priceOf(p) <= filters.price)) &&
    (filters.distance == null || !coords || (near.get(p.id) != null && near.get(p.id) <= filters.distance)) &&
    filters.diet.every((d) => dietsOf(p).includes(d)) &&
    (!filters.stars.length || filters.stars.includes(starsOf(p))));
  return coords ? found.sort((a, b) => (near.get(a.id) ?? Infinity) - (near.get(b.id) ?? Infinity)) : found;
}
const types = { attractions: "Attractions", beaches: "Beaches", food: "Food", hotels: "Hotels", events: "Events" };
export const priceName = (n) => (n === 0 ? "Free" : "Up to LKR " + n.toLocaleString("en-US"));
export const distanceName = (m) => "Within " + (m < 1000 ? m + " m" : m / 1000 + " km");
export const activeNames = (f) => [
  f.type && types[f.type], f.open && "Open now", f.price != null && priceName(f.price), f.distance != null && distanceName(f.distance),
  ...f.diet, ...[...f.stars].sort().map((n) => n + "-star"),
].filter(Boolean);
/* The newest first, without repeats, five at most. */
export const addRecent = (list, text) => {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length < 2) return list;
  return [clean, ...list.filter((t) => plain(t) !== plain(clean))].slice(0, 5);
};
/* Approved reviews only. Never a made-up number when there are none. */
export function rating(reviews) {
  const good = reviews.filter((r) => r.status === "approved");
  return { count: good.length, average: good.length ? good.reduce((n, r) => n + r.stars, 0) / good.length : null };
}
