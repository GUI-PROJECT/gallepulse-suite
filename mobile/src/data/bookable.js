// The booking rules the sheet can see. No storage or network here, so tests can
// check every case. The server decides again when the booking arrives.
import { slotState } from "./events.js";
import { slotsOf } from "./when.js";

export const maxName = 60;
// "On now" is good news in a list, but here it means too late.
const startedOr = (slot, state) => (state.kind === "now" ? { kind: "past", words: "Already started" } : state);
/* Each time of an event with its state and the places left. */
export const choicesOf = (event, sea, ms) =>
  slotsOf(event, ms).map((s) => ({ ...s, now: startedOr(s, slotState(event, s, sea)), left: event.placesLeft?.[s.slot] ?? event.capacity }));
export const isOpen = (choice) => choice?.now.kind === "book";
export const canBook = (event, sea, ms) => event?.status === "published" && choicesOf(event, sea, ms).some(isOpen);
/* Money for the whole booking, or null when the price is not a number. */
export function totalOf(event, quantity) {
  const each = event.price === "Free" ? 0 : Number(event.price?.replaceAll(",", "") || NaN);
  return Number.isFinite(each) ? each * quantity : null;
}
export const moneyText = (n) => (n == null ? "Ask the desk" : n === 0 ? "Free" : "LKR " + n.toLocaleString("en-US"));

/* What stops this choice right now, in the server's own codes, or null. */
export function stopNow(event, draft, sea, ms) {
  if (!event || event.status === "cancelled") return { code: "gone" };
  if (event.status === "suspended") return { code: sea?.level === "Red" ? "sea_warning" : "suspended" };
  if (event.status !== "published" || event.spectator) return { code: "not_bookable" };
  if (sea?.level === "Red") return { code: "sea_warning" };
  if (!draft.slot) return null;
  const choice = choicesOf(event, sea, ms).find((c) => c.slot === draft.slot);
  if (!choice || (draft.date && draft.date !== event.date)) return { code: "moved" };
  if (choice.state !== "next") return { code: "slot_started" };
  return draft.quantity > choice.left ? { code: "sold_out", placesLeft: choice.left } : null;
}

// Answers after which we know that nothing was saved. Anything else, such as no
// answer, a proxy page or a server error, leaves the booking unknown.
const clear = new Set(["invalid", "forbidden", "demo_full", "sold_out", "suspended", "sea_warning", "slot_started", "not_bookable"]);
/* `unsure`: an earlier try of the same booking may already be saved.
   Gives "refused", "lost" (nobody can tell any more) or "unknown" (ask again). */
export function verdict(code, unsure) {
  if (clear.has(code)) return "refused";
  if (code === "unauthorized") return unsure ? "lost" : "refused";
  if (code === "rate_limited") return unsure ? "unknown" : "refused";
  if (code === "request_conflict") return "lost";
  return "unknown";
}
export const isTicketFor = (answer, body) =>
  typeof answer?.id === "string" && typeof answer.qr === "string" && answer.eventId === body.eventId && answer.slot === body.slot && answer.quantity === body.quantity;
export const waits = [2000, 4000, 8000, 15000, 30000];
/* The server forgets a requestId after 48 hours. Later, asking again could book twice. */
export const keepsFor = 47 * 3600000;
