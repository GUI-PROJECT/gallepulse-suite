// What the Events tab lists and what can be booked. No storage or network here.
import { now } from "../../../src/office.js";
import { isListed, priceOf } from "./find.js";
import { seaFor, seaLevels } from "./sea.js";
import { dayOf, slotsOf } from "./when.js";

export const leftIn = (event, slot) => event.placesLeft?.[slot];
/* One short answer for one time of an event. `kind` picks its icon and colour. */
export function slotState(event, slot, sea) {
  const left = leftIn(event, slot.slot);
  if (event.status === "cancelled") return { kind: "off", words: "Cancelled" };
  if (event.status === "suspended") return { kind: "off", words: "Suspended" };
  if (slot.state === "ended") return { kind: "past", words: "Ended" };
  if (event.spectator) return { kind: "watch", words: slot.state === "on" ? "On now, watching only" : "Watching only" };
  if (slot.state === "on") return { kind: "now", words: "On now" };
  // The desk takes no bookings at a Red shore, even when the warning has ended.
  if (sea?.level === "Red") return { kind: "off", words: "No booking, sea warning" };
  if (left === 0) return { kind: "full", words: "Full" };
  return { kind: "book", words: left == null ? "Can book" : `${left} ${left === 1 ? "place" : "places"} left` };
}
/* Why an event is off, only from what the server really says. */
export const whyOff = (event, sea) =>
  event.status === "cancelled" ? "The organiser cancelled it." : sea?.level === "Red" ? `${sea.reason}. Do not swim at ${sea.name}.` : "GallePulse has not given a reason.";

export const eventFilters = { all: "All", book: "Can book", free: "Free", watch: "Watching only" };
const fits = {
  all: () => true,
  book: (s) => s.now.kind === "book",
  free: (s) => priceOf(s.event) === 0,
  watch: (s) => !!s.event.spectator,
};
const day = 86400000;
/* Today, Tomorrow, until Sunday, or after that. Always Galle days. */
export function groupOf(start, ms) {
  const days = Math.round((Date.parse(dayOf(start)) - Date.parse(dayOf(ms))) / day);
  const toSunday = (7 - new Date(dayOf(ms)).getUTCDay()) % 7;
  return days <= 0 ? "Today" : days === 1 ? "Tomorrow" : days <= toSunday ? "This week" : "Later";
}
export const groups = ["Today", "Tomorrow", "This week", "Later"];

/* Every time that is not over, the soonest first. The server stops listing a
   cancelled event, so one the visitor has a ticket for comes from that ticket. */
export function eventTimes(data, tickets = [], filter = "all", ms = now(data)) {
  const levels = seaLevels(data, ms);
  const listed = data.listings.filter((p) => p.type === "events" && isListed(p));
  const gone = new Map(tickets.filter((t) => t.eventStatus === "cancelled" && !listed.some((p) => p.id === t.eventId)).map((t) => [t.eventId + t.slot, {
    id: t.eventId, type: "events", status: "cancelled", name: t.name, area: t.venue, date: t.date, slots: [t.slot], duration: (t.expiresAt - t.validFrom) / 60000, price: t.price, gone: true,
  }]));
  return [...listed, ...gone.values()]
    .flatMap((event) => slotsOf(event, ms).map((slot) => ({ ...slot, sea: seaFor(event, levels), now: slotState(event, slot, seaFor(event, levels)) })))
    .filter((s) => s.state !== "ended" && fits[filter](s))
    .sort((a, b) => a.start - b.start || a.event.name.localeCompare(b.event.name));
}
/* The one for the large card: the next to start, or one that is on now. */
export const nextUp = (times) => {
  const going = times.filter((s) => s.event.status === "published");
  return going.find((s) => s.state === "next") ?? going[0];
};
