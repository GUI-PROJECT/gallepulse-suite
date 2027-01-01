// The one place that decides "open now", active offers and the next events.
// Everything is Galle time (UTC+05:30). `ms` is the server's clock, from now(state).
// The Web's own rules in src/data.js start its Web page, so they cannot be imported.
import { at, now, stamp } from "../../../src/office.js";

const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
/* "2026-12-31" is 31 Dec. */
export const shortDay = (text) => Number(text.slice(8, 10)) + " " + months[Number(text.slice(5, 7)) - 1];
const weekdays = "Sun Mon Tue Wed Thu Fri Sat".split(" ");
/* "2026-12-31" is Thu 31 Dec. */
export const longDay = (text) => weekdays[new Date(text).getUTCDay()] + " " + shortDay(text);
export const dayOf = (ms) => stamp(ms).slice(0, 10);
const minuteOf = (ms) => toMinute(stamp(ms).slice(11));
const pad = (n) => String(n).padStart(2, "0");
const clock = (minute) => (minute % 1440 === 0 ? "midnight" : `${pad(Math.floor(minute / 60))}:${pad(minute % 60)}`);

function toMinute(text) {
  const [, h, m = "0"] = /^(\d{1,2})(?::(\d{2}))?$/.exec(text?.trim() ?? "") ?? [];
  const minute = +h * 60 + +m;
  return +m < 60 && minute <= 1440 ? minute : null;
}
/* "08–18", "18:30-02" or "08–12 & 14–18". Anything else is null: nobody guesses. */
function spans(hours) {
  const list = hours.split(/[&,]/).map((part) => {
    const [from, to, more] = part.split(/[–—-]|\bto\b/).map(toMinute);
    return from == null || to == null || more !== undefined || from === to || from === 1440 ? null : [from, to];
  });
  return list.every(Boolean) ? list : null;
}
const inside = ([from, to], minute) => (from < to ? minute >= from && minute < to : minute >= from || minute < to);

/* The hours to read: "10–21" becomes "10:00–21:00". Unclear text stays as written. */
export function hoursText(hours) {
  const text = hours?.trim();
  if (!text) return "Hours not listed";
  const list = spans(text);
  if (!list) return text;
  return list.map(([from, to]) => (from === 0 && to === 1440 ? "All day" : clock(from) + "–" + clock(to))).join(", ");
}
/* `open` is true, false, or null when the hours are missing or unclear. */
export function openState(hours, ms) {
  const text = hours?.trim();
  if (!text) return { open: null, words: "Hours not listed" };
  const list = spans(text);
  if (!list) return { open: null, words: "Hours: " + text };
  const minute = minuteOf(ms);
  const on = list.find((span) => inside(span, minute));
  if (on) return { open: true, words: on[0] === 0 && on[1] === 1440 ? "Open all day" : "Open now, until " + clock(on[1]) };
  const starts = list.map(([from]) => from).sort((a, b) => a - b);
  return { open: false, words: "Closed now, opens " + clock(starts.find((from) => from > minute) ?? starts[0]) };
}

export const offerKey = (offer) => [offer.place, offer.message, offer.start, offer.end].join("|");
export function offerOn(offer, ms) {
  const span = [toMinute(offer.start), toMinute(offer.end)];
  return !span.includes(null) && span[0] !== span[1] && inside(span, minuteOf(ms));
}
/* Offers that are on now, at places the visitor can really see. */
export function activeOffers(state, ms = now(state)) {
  const places = new Map(state.listings.filter((p) => p.status === "published").map((p) => [p.id, p]));
  return state.offers
    .filter((offer) => places.has(offer.place) && offerOn(offer, ms))
    .map((offer) => ({ ...offer, key: offerKey(offer), listing: places.get(offer.place) }));
}

/* Each time slot of one event: "next", "on" or "ended". */
export const slotsOf = (event, ms) =>
  (event.slots ?? []).map((slot) => {
    const start = at(event.date, slot);
    const end = start + event.duration * 60000;
    return { key: event.id + "|" + slot, event, slot, start, end, state: ms >= end ? "ended" : ms >= start ? "on" : "next" };
  });
/* The next time of one event in words. */
export function eventWords(event, ms) {
  if (event.status === "suspended") return "Suspended";
  const slots = slotsOf(event, ms);
  const next = slots.find((s) => s.state === "on") ?? slots.find((s) => s.state === "next");
  if (!next) return slots.length ? "Ended" : "Time not listed";
  if (next.state === "on") return "On now, until " + stamp(next.end).slice(11);
  return (dayOf(next.start) === dayOf(ms) ? "Today" : shortDay(event.date)) + ", " + next.slot;
}
/* What is left today, or the next dates when nothing is left. */
export function nextEvents(state, ms = now(state)) {
  const left = state.listings
    .filter((p) => p.type === "events" && p.status === "published")
    .flatMap((p) => slotsOf(p, ms))
    .filter((s) => s.state !== "ended")
    .sort((a, b) => a.start - b.start);
  const today = left.filter((s) => dayOf(s.start) === dayOf(ms));
  return today.length ? { today: true, slots: today } : { today: false, slots: left };
}

/* The greeting follows the real time in Galle, like the Day and Night colours. */
export function greeting(ms = Date.now()) {
  const hour = minuteOf(ms) / 60;
  return hour >= 4 && hour < 12 ? "morning" : hour >= 12 && hour < 17 ? "afternoon" : "evening";
}
