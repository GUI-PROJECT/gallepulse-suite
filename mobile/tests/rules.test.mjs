import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import credits from "../src/photos/credits.json" with { type: "json" };
import { ownArtwork, photoCredits, shareAlike } from "../src/data/credits.js";
import { galleryOf, isIllustrative, leadPhotos } from "../src/data/gallery.js";
import { directionsTo, distanceText, inRadius, isFar, metresTo } from "../src/data/distance.js";
import { activeNames, addRecent, dietsOf, find, matches, noFilters, rating, starsOf, withType } from "../src/data/find.js";
import { seaFor, seaLevels } from "../src/data/sea.js";
import { activeOffers, greeting, hoursText, nextEvents, openState } from "../src/data/when.js";

const galle = (time, day = "2026-12-29") => Date.parse(`${day}T${time}:00+05:30`);
const words = (hours, time) => openState(hours, galle(time)).words;

test("open now, in Galle time", () => {
  assert.equal(words("08–18", "08:00"), "Open now, until 18:00");
  assert.equal(words("08–18", "17:59"), "Open now, until 18:00");
  assert.equal(words("08–18", "18:00"), "Closed now, opens 08:00");
  assert.equal(words("08–18", "07:59"), "Closed now, opens 08:00");
  assert.equal(words("00–24", "03:00"), "Open all day");
  assert.equal(words("17–24", "20:00"), "Open now, until midnight");
  assert.equal(words("08–12 & 14:30–18", "13:00"), "Closed now, opens 14:30");
});
test("places that close after midnight", () => {
  for (const time of ["18:30", "23:59", "00:00", "01:59"]) assert.equal(words("18:30–02", time), "Open now, until 02:00");
  for (const time of ["02:00", "12:00", "18:29"]) assert.equal(words("18:30–02", time), "Closed now, opens 18:30");
});
test("missing or unclear hours are never guessed", () => {
  assert.deepEqual(["10–21", "00–24", "18:30-02", "Ask us", ""].map(hoursText), ["10:00–21:00", "All day", "18:30–02:00", "Ask us", "Hours not listed"]);
  for (const hours of ["", "  ", undefined, null]) assert.deepEqual(openState(hours, galle("12:00")), { open: null, words: "Hours not listed" });
  for (const hours of ["Ask at the gate", "Mon–Fri 09–17", "9am–5pm", "08–08", "25–26", "08:75–10", "08", "08–12 & later"])
    assert.deepEqual(openState(hours, galle("12:00")), { open: null, words: "Hours: " + hours });
});
const place = (id, more = {}) => ({ id, name: id, type: "food", status: "published", area: "Fort", coords: [6.03, 80.217], ...more });
const state = (more = {}) => ({ listings: [], offers: [], sea: [], paused: true, demoAnchorMs: galle("16:10"), ...more });

test("only offers that are on now, at listed places", () => {
  const listings = [place("a"), place("closed", { status: "suspended" })];
  const offer = (start, end, where = "a") => ({ place: where, radius: 80, message: start, start, end });
  const on = activeOffers(state({
    listings,
    offers: [offer("16:00", "18:00"), offer("16:10", "17:00"), offer("15:00", "16:10"), offer("17:00", "18:00"), offer("22:00", "17:00"),
      offer("16:00", "18:00", "closed"), offer("16:00", "18:00", "missing"), offer("", "18:00")],
  }));
  assert.deepEqual(on.map((o) => o.start), ["16:00", "16:10", "22:00"]);
});
test("an offer's radius must include the visitor", () => {
  const offer = { radius: 80, listing: place("a") };
  assert.equal(inRadius(offer, [6.0305, 80.217]), true);
  assert.equal(inRadius(offer, [6.031, 80.217]), false);
  assert.equal(inRadius({ radius: 80, listing: place("b", { coords: undefined }) }, [6.03, 80.217]), false);
});
test("today's remaining events, then the next dates", () => {
  const event = (id, date, slots, more) => place(id, { type: "events", date, slots, duration: 45, ...more });
  const listings = [
    event("walk", "2026-12-29", ["18:00", "15:30", "15:00"]), event("later", "2026-12-31", ["09:00"]),
    event("off", "2026-12-29", ["17:00"], { status: "suspended" }),
  ];
  const now = nextEvents(state({ listings }));
  assert.deepEqual([now.today, now.slots.map((s) => [s.slot, s.state])], [true, [["15:30", "on"], ["18:00", "next"]]]);
  const night = nextEvents(state({ listings }), galle("18:45"));
  assert.deepEqual([night.today, night.slots.map((s) => s.event.id)], [false, ["later"]]);
  assert.deepEqual(nextEvents(state({ listings }), galle("10:00", "2027-01-02")).slots, []);
});
test("the sea line is the most serious level, and an ended level never looks better", () => {
  const level = (name, l, hour) => ({ name, level: l, reason: "", expiry: galle(hour) });
  const sorted = (...sea) => seaLevels(state({ sea })).map((s) => s.name);
  assert.deepEqual(sorted(level("g", "Green", "20:00"), level("a", "Amber", "20:00"), level("old", "Red", "12:00"), level("r", "Red", "20:00")), ["r", "old", "a", "g"]);
  assert.deepEqual(sorted(level("g", "Green", "20:00"), level("old", "Green", "12:00")), ["old", "g"]);
  const [worst] = seaLevels(state({ sea: [level("x", "Red", "16:10")] }));
  assert.deepEqual([worst.level, worst.due], ["Red", true]);
  const levels = seaLevels(state({ sea: [level("Fort Ramparts", "Green", "20:00"), level("Unawatuna", "Red", "20:00")] }));
  assert.equal(seaFor(place("b", { type: "beaches", name: "Unawatuna Beach" }), levels).level, "Red");
  assert.equal(seaFor(place("e", { type: "events", sea: "0" }), levels).level, "Green");
  assert.equal(seaFor(place("e", { type: "events", sea: "" }), levels), undefined);
  assert.equal(seaFor(place("f", { area: "Unawatuna" }), levels), undefined);
});
test("distance words, and far away from Galle", () => {
  assert.equal(distanceText(612), "About 600 m away");
  assert.equal(distanceText(20), "Less than 100 m away");
  assert.equal(distanceText(980), "About 1 km away");
  assert.equal(distanceText(1440), "About 1.4 km away");
  assert.equal(distanceText(12400), "About 12 km away");
  assert.equal(distanceText(null), "");
  assert.equal(metresTo(place("a", { coords: undefined }), [6.03, 80.2]), null);
  assert.equal(isFar([6.05, 80.22]), false);
  assert.equal(isFar([6.927, 79.861]), true, "Colombo");
  assert.equal(isFar([51.5, -0.12]), true, "London");
});
test("greeting", () => {
  assert.deepEqual(["03:59", "04:00", "11:59", "12:00", "17:00"].map((t) => greeting(galle(t))), ["evening", "morning", "morning", "afternoon", "evening"]);
});
test("photos that do not show Galle are never used", () => {
  assert.deepEqual(galleryOf({ img: 65, other: 72 }), [72]);
  assert.deepEqual(galleryOf({ img: 82, other: 81 }), []);
  assert.deepEqual(galleryOf({ img: 32, other: 32, images: [32, 81, 1, 32] }), [32, 1]);
  const lead = leadPhotos([place("a", { img: 32, other: 1 }), place("b", { img: 32, other: 11 }), place("c", { img: 1, other: 1 })], [32]);
  assert.deepEqual([...lead.values()], [1, 11, 1]);
  const folder = new URL("../src/photos/", import.meta.url);
  for (const id of [65, 81, 82]) assert.equal(existsSync(new URL(id + ".webp", folder)), false);
  assert.ok(readdirSync(folder).reduce((n, f) => n + statSync(new URL(f, folder)).size, 0) < 6e6);
  const up = (n) => "upload-" + String(n).repeat(64);
  const palm = place("palm-&-tide", { type: "hotels", img: 82, other: 81 });
  assert.deepEqual(galleryOf(palm), ["palm-tide"]);
  assert.deepEqual(galleryOf({ ...palm, id: "another" }), [], "only for its own listing");
  assert.deepEqual(galleryOf({ ...palm, img: up(1), other: up(1), images: [up(1)] }), [up(1)], "Admin changed the photo");
  assert.deepEqual(galleryOf({ ...palm, other: up(2), images: [82, up(2)] }), [up(2)], "Admin added a photo");
  const fort = place("fort-house", { type: "hotels", img: up(1), other: 123, images: [up(1), 123, 43] });
  assert.deepEqual(galleryOf(fort), [up(1), 43], "the wrong photo does not come back beside it");
  assert.deepEqual(galleryOf({ ...palm, img: 49, other: 49, images: [49] }), [49], "Admin chose another Web photo");
  assert.equal(isIllustrative(palm, "palm-tide"), true);
  assert.equal(isIllustrative(palm, up(1)), false);
  const files = readdirSync(folder).filter((f) => f.endsWith(".webp"));
  const made = credits.filter((c) => c.listing);
  assert.equal(new Set(made.map((c) => c.file)).size, 10);
  for (const c of made) {
    assert.ok(files.includes(c.file + ".webp"));
    for (const k of ["title", "author", "source", "licence", "licenceLink", "changes", "alt"]) assert.ok(c[k], c.file + " " + k);
    assert.match(c.licence, /^(CC BY(-SA)? \d\.\d|CC0|Public domain)$/);
  }
  const tones = JSON.parse(readFileSync(new URL("../src/ui/tones.json", import.meta.url)));
  for (const f of files) assert.ok(tones[f.replace(".webp", "")], "tone for " + f);
});

test("search looks in name, category, cuisine, tags and dietary words", () => {
  const cafe = place("c", { name: "Pedlar’s Café", tags: "Sri Lankan · Rice and curry · Vegetarian" });
  for (const q of ["", "pedlars", "  CAFE  ", "cafe   sri", "vegetarian", "rice", "food"]) assert.equal(matches(cafe, q), true, q);
  for (const q of ["beach", "cafe halal"]) assert.equal(matches(cafe, q), false, q);
});
test("filters leave out what is not known", () => {
  const list = [
    place("free", { type: "attractions", price: "Free", hours: "08–18" }), place("late", { price: "1,800", hours: "18–02", tags: "Halal" }),
    place("odd", { price: "Ask", hours: "Ask us", tags: "Non-vegetarian" }), place("far", { price: "900", hours: "08–18", coords: [6.05, 80.25] }),
    place("nowhere", { price: "900", hours: "08–18", coords: undefined }), place("hotel", { type: "hotels", price: "22,000", hours: "00–24", tags: "4 stars · Pool" }),
    place("gone", { status: "hidden" }),
  ];
  const ids = (filters, coords) => find(list, "", { ...noFilters, ...filters }, { ms: galle("16:10"), coords }).map((p) => p.id);
  assert.deepEqual(ids({ open: true }), ["free", "far", "nowhere", "hotel"]);
  assert.deepEqual(ids({ price: 1000 }), ["free", "far", "nowhere"]);
  assert.deepEqual(ids({ diet: ["Halal"] }), ["late"]);
  assert.deepEqual(ids({ stars: [4, 5] }), ["hotel"]);
  assert.deepEqual(ids({ distance: 500, type: "food" }, [6.03, 80.217]), ["late", "odd"]);
  assert.deepEqual([dietsOf(list[2]), starsOf(list[5]), starsOf(list[0])], [[], 4, null]);
});
test("changing the category drops filters that do not fit", () => {
  const food = { ...noFilters, type: "food", open: true, price: 2000, diet: ["Halal"], distance: 500 };
  assert.deepEqual(withType(food, "hotels"), { ...noFilters, type: "hotels", distance: 500 });
  assert.deepEqual(activeNames(food), ["Food", "Open now", "Up to LKR 2,000", "Within 500 m", "Halal"]);
});
test("the last five searches, without repeats", () => {
  const list = ["a1", "b1", "c1", "d1", "e1", "  Tea  room ", "TEA ROOM", "x"].reduce(addRecent, []);
  assert.deepEqual(list, ["TEA ROOM", "e1", "d1", "c1", "b1"]);
});
test("the average uses approved reviews only", () => {
  assert.deepEqual(rating([{ status: "approved", stars: 5 }, { status: "approved", stars: 4 }, { status: "pending", stars: 1 }]), { count: 2, average: 4.5 });
  assert.deepEqual(rating([]), { count: 0, average: null });
});
test("directions open the map app on the phone", () => {
  assert.equal(directionsTo(place("a"), true), "geo:6.03,80.217?q=6.03,80.217(a)");
  assert.equal(directionsTo(place("Lloyd Tower", { coords: undefined }), true), "geo:0,0?q=Lloyd%20Tower%2C%20Galle%2C%20Sri%20Lanka");
  assert.match(directionsTo(place("a"), false), /^https:\/\/www\.google\.com\/maps/);
});

test("every bundled picture has a complete credit", () => {
  const root = new URL("../", import.meta.url);
  const all = ["src", "public", "android/app/src"].flatMap((dir) => readdirSync(new URL(dir, root), { recursive: true }).map((f) => dir + "/" + f.replaceAll("\\", "/")))
    .filter((f) => !f.startsWith("android/app/src/main/assets/public/")); // copies that `cap sync` makes
  const pictures = all.filter((f) => /\.(webp|jpe?g|png|svg|gif|avif|ico)$/i.test(f));
  const credits = new Map(photoCredits.map((c) => [`src/photos/${c.file}.webp`, c]));
  assert.deepEqual(pictures.filter((f) => !credits.has(f)), [], "pictures without a credit");
  assert.deepEqual([...credits.keys()].filter((f) => !pictures.includes(f)), [], "credits without a picture");
  for (const c of photoCredits) {
    for (const k of ["name", "title", "author", "changes"]) assert.ok(c[k]?.trim(), `${c.file}: no ${k}`);
    assert.match(c.licence, /^(CC BY(-SA)? \d\.\d|CC0|Public domain)$/, c.file);
    assert.match(c.source, /^https:\/\/commons\.wikimedia\.org\/wiki\/File:./, c.file);
    assert.match(c.licenceLink, c.licence.startsWith("CC") ? /^https:\/\/creativecommons\.org\// : /^https:/, c.file);
    if (shareAlike(c)) assert.match(c.licenceLink, /by-sa/, c.file);
  }
  const drawings = all.filter((f) => /res\/drawable[^/]*\//.test(f));
  const own = ownArtwork.flatMap((a) => a.files);
  assert.deepEqual(drawings.filter((f) => !own.some((o) => f.endsWith(o))), [], "drawings that are not listed as ours");
  for (const o of own) assert.ok(all.some((f) => f.endsWith(o)), o);
});
