import { create } from "zustand";
import { isTicketFor, keepsFor, verdict, waits } from "./bookable";
import { deviceMark, privateRequest } from "./http";
import { newRequestId } from "./requestId";
import { serverBase } from "./server";
import { readJson, writeJson } from "./storage";
import { keepTicket, refresh, useData } from "./store";

// One booking at a time. It lives outside the sheet, so closing the sheet or the
// app never loses it.
// phase: open, sending, checking (the answer is unknown), refused, done
const start = { event: null, step: "choose", phase: "open", busy: false, pending: null, error: null, ticket: null };
export const useBooking = create(() => ({ ...start, drafts: {} }));
const get = useBooking.getState;
const set = useBooking.setState;
const key = () => "booking@" + serverBase();
const locked = () => ["sending", "checking"].includes(get().phase);

/* `event` is the listing, kept in case it leaves the list while the sheet is open. */
export function openBooking(event) {
  // An unknown booking comes first. Nothing else can be booked until it is known.
  if (locked()) return set({ event: get().pending.event });
  set({ event, step: "choose", phase: "open", error: null, ticket: null });
}
export const closeBooking = () => set(locked() ? { event: null } : { event: null, phase: "open", error: null, ticket: null });
export function changeDraft(id, part) {
  if (locked()) return;
  const { drafts } = get();
  set({ drafts: { ...drafts, [id]: { ...drafts[id], ...part } }, error: null, phase: "open" });
}
export const goStep = (step) => !locked() && set({ step, error: null, phase: "open" });

let flight, timer, tries = 0, unsure = false;
function later() {
  clearTimeout(timer);
  timer = setTimeout(askAgain, waits[Math.min(tries++, waits.length - 1)]);
}
async function finish(change) {
  clearTimeout(timer);
  await writeJson(key(), null);
  set({ pending: null, ...change });
  refresh();
}
/* Sends the saved booking as it is. Every try has the same requestId and details. */
function attempt() {
  return (flight ??= (async () => {
    const { pending } = get();
    const home = serverBase();
    set({ busy: true });
    try {
      // The server knows a requestId only together with the phone that sent it. As
      // another device the same booking would be saved twice, so it is never sent.
      if (Date.now() - pending.at > keepsFor || (await deviceMark()) !== pending.device) throw { code: "request_conflict" };
      const ticket = await privateRequest("bookings", { method: "POST", body: pending.body, sameDevice: true });
      if (!isTicketFor(ticket, pending.body)) throw { code: "unclear" };
      if (home !== serverBase()) return;
      // The ticket is on the phone before the booking is forgotten.
      await keepTicket(ticket);
      await finish({ phase: "done", ticket, event: pending.event, step: "ticket", error: null });
    } catch (error) {
      if (home !== serverBase()) return;
      const end = verdict(error.code, unsure);
      if (end === "unknown") {
        unsure = true;
        set({ phase: "checking" });
        return later();
      }
      await finish({
        phase: "refused", event: pending.event, step: "check",
        error: { code: end === "lost" ? "lost" : error.code, message: error.message, placesLeft: error.body?.placesLeft, revision: useData.getState().state?.revision ?? 0 },
      });
    }
  })().finally(() => {
    flight = null;
    set({ busy: false });
  }));
}
/* The details are on the phone before anything is sent. */
export async function book(event, { slot, quantity, name }) {
  if (locked()) return;
  set({ phase: "sending", error: null });
  let device;
  try {
    device = await deviceMark();
  } catch (error) {
    // Nothing was sent, so nothing can be saved.
    return set({ phase: "refused", error: { code: error.code === "network" ? "offline" : "server", message: error.message } });
  }
  const pending = { at: Date.now(), device, event, body: { requestId: newRequestId(), eventId: event.id, date: event.date, slot, quantity, name: name.trim() } };
  if (!(await writeJson(key(), pending))) return set({ phase: "refused", error: { code: "storage" } });
  [tries, unsure] = [0, false];
  set({ pending });
  await attempt();
}
export const askAgain = () => (get().phase === "checking" ? attempt() : undefined);

/* After the app was closed while sending. Called once the saved data is open. */
export async function openPending() {
  clearTimeout(timer);
  set({ ...start });
  const pending = await readJson(key());
  if (!pending?.body?.requestId || !pending.event) return;
  [tries, unsure] = [0, true];
  set({ pending, event: pending.event, step: "check", phase: "checking", drafts: { [pending.event.id]: pending.body } });
  attempt();
}
// Ask at once when the network or the app comes back.
addEventListener("online", askAgain);
document.addEventListener("visibilitychange", () => !document.hidden && askAgain());
useData.subscribe((now, before) => before.problem && !now.problem && askAgain());
