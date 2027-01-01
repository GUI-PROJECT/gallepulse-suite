import { test } from "node:test";
import assert from "node:assert/strict";
import { canBook, isTicketFor, moneyText, stopNow, totalOf, verdict } from "../src/data/bookable.js";
import { sortTickets, ticketState } from "../src/data/tickets.js";

const galle = (time, date = "2026-12-29") => Date.parse(`${date}T${time}:00+05:30`);
const event = { id: "walk", type: "events", status: "published", date: "2026-12-29", slots: ["16:00", "17:00"], duration: 30, capacity: 9, price: "1,200", placesLeft: { "16:00": 9, "17:00": 2 } };
const ms = galle("16:10");
test("what stops a booking, in the server's words", () => {
  const code = (change, draft, sea) => stopNow(change && { ...event, ...change }, { slot: "17:00", quantity: 1, date: "2026-12-29", ...draft }, sea, ms)?.code ?? null;
  assert.equal(code({}), null);
  assert.equal(code(null), "gone");
  assert.equal(code({}, { slot: "16:00" }), "slot_started");
  assert.equal(code({}, { quantity: 3 }), "sold_out");
  assert.equal(code({ status: "suspended" }), "suspended");
  assert.equal(code({}, {}, { level: "Red", expiry: 0 }), "sea_warning", "Red stops it even after it ended");
  assert.equal(code({ slots: ["18:00"] }), "moved");
  assert.equal(code({ date: "2026-12-30" }), "moved");
  assert.equal(canBook(event, undefined, ms), true);
  assert.equal(canBook({ ...event, spectator: true }, undefined, ms), false);
  assert.deepEqual([totalOf(event, 2), moneyText(2400), moneyText(totalOf({ price: "Free" }, 3)), moneyText(totalOf({ price: "Ask" }, 1))], [2400, "LKR 2,400", "Free", "Ask the desk"]);
});
test("only a clear answer ends the wait", () => {
  for (const code of ["sold_out", "slot_started", "suspended", "sea_warning", "not_bookable", "invalid", "demo_full"]) assert.deepEqual([verdict(code, false), verdict(code, true)], ["refused", "refused"]);
  for (const code of ["network", "server_error", "unclear", "not_found", undefined]) assert.deepEqual([verdict(code, false), verdict(code, true)], ["unknown", "unknown"]);
  assert.deepEqual([verdict("unauthorized", false), verdict("unauthorized", true)], ["refused", "lost"]);
  assert.deepEqual([verdict("rate_limited", false), verdict("rate_limited", true)], ["refused", "unknown"]);
  const body = { eventId: "walk", slot: "17:00", quantity: 2 };
  assert.ok(isTicketFor({ id: "T-1", qr: "x", ...body }, body));
  assert.ok(!isTicketFor({ id: "T-1", qr: "x", ...body, quantity: 1 }, body));
});
test("the state of a ticket, and which comes first", () => {
  const data = (time) => ({ demoAnchorMs: galle(time), paused: true });
  const ticket = (id, more) => ({ id, status: "active", eventStatus: "published", validFrom: galle("16:45"), expiresAt: galle("17:30"), ...more });
  const say = (more, time = "16:50") => { const s = ticketState(ticket("T", more), data(time)); return [s.words, s.usable]; };
  assert.deepEqual(say({}), ["Ready to use until 17:30", true]);
  assert.deepEqual(say({}, "16:10"), ["Check-in opens 16:45", true]);
  assert.deepEqual(say({}, "18:00"), ["Expired", false]);
  assert.deepEqual(say({ status: "used", usedAt: galle("16:32") }), ["Used at 16:32", false]);
  assert.deepEqual(say({ status: "cancelled" }), ["Cancelled", false]);
  assert.deepEqual(say({ status: "cancelled", eventStatus: "cancelled" }), ["Event cancelled", false]);
  assert.deepEqual(say({ eventStatus: "suspended" }), ["Event suspended", false]);
  const list = [ticket("late", { expiresAt: galle("20:00") }), ticket("used", { status: "used" }), ticket("off", { eventStatus: "suspended", expiresAt: galle("17:00") }), ticket("soon")];
  const { next, past } = sortTickets(list, (t) => ticketState(t, data("16:50")));
  assert.deepEqual([next, past].map((l) => l.map((x) => x.ticket.id)), [["soon", "late", "off"], ["used"]]);
});
