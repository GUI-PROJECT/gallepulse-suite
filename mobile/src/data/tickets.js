// What a ticket is worth right now. No storage or network here.
import { now, passStatus, stamp } from "../../../src/office.js";
import { whyOff } from "./events.js";
import { dayOf, shortDay } from "./when.js";

const moment = (ms, today) => (dayOf(ms) === dayOf(today) ? "" : shortDay(stamp(ms)) + ", ") + stamp(ms).slice(11);
/* kind: ready, soon, used, ended, cancelled, suspended or unlisted.
   `usable` tickets show a full QR. The others show it faded, with `words` on top. */
export function ticketState(ticket, data, sea) {
  const ms = data ? now(data) : Date.now();
  const status = data ? passStatus(ticket, data) : ticket.status;
  if (status === "used") return { kind: "used", usable: false, words: Number.isFinite(ticket.usedAt) ? "Used at " + moment(ticket.usedAt, ms) : "Used" };
  // Admin also cancels the tickets of a cancelled event.
  if (ticket.eventStatus === "cancelled") return { kind: "cancelled", usable: false, words: "Event cancelled", why: whyOff({ status: "cancelled" }) };
  if (status === "cancelled") return { kind: "cancelled", usable: false, words: "Cancelled", why: "This ticket was cancelled." };
  if (status === "expired" || ticket.eventStatus === "completed") return { kind: "ended", usable: false, words: "Expired", why: "The event has ended." };
  if (ticket.eventStatus === "suspended") return { kind: "suspended", usable: false, words: "Event suspended", why: whyOff({ status: "suspended" }, sea) };
  if (ticket.eventStatus === "unavailable") return { kind: "unlisted", usable: false, words: "Event not listed", why: "Ask the GallePulse desk." };
  if (status === "upcoming") return { kind: "soon", usable: true, words: "Check-in opens " + moment(ticket.validFrom, ms) };
  return { kind: "ready", usable: true, words: "Ready to use until " + moment(ticket.expiresAt, ms) };
}
const past = ["used", "ended"];
/* The next ticket first. What is over goes below, the newest first. */
export function sortTickets(tickets, stateOf) {
  const all = tickets.map((ticket) => ({ ticket, state: stateOf(ticket) }));
  const over = (t) => past.includes(t.state.kind);
  return {
    next: all.filter((t) => !over(t)).sort((a, b) => b.state.usable - a.state.usable || a.ticket.expiresAt - b.ticket.expiresAt),
    past: all.filter(over).sort((a, b) => b.ticket.expiresAt - a.ticket.expiresAt),
  };
}
