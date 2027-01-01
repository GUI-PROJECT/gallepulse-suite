import { seedLocation } from "./geo.js";
export const visitors = ["Nila Silva", "Alex Rose", "Maya Perera"];
export const spots = ["Fort Ramparts", "Unawatuna", "Jungle Beach"];
export const zoneName = (alert) => spots[alert.spot] || "Zone not given";
export const date = "2026-12-29";
export const at = (day, time) => Date.parse(day + "T" + time + ":00+05:30");
export const stamp = (t) =>
  new Date(t + 19800000).toISOString().slice(0, 16).replace("T", " ");
export const now = (d) =>
  d.demoAnchorMs + (d.paused ? 0 : Date.now() - d.realAnchorMs);
export function setClock(d, t, paused = d.paused) {
  if (!Number.isFinite(t)) throw Error("Choose a valid time.");
  d.demoAnchorMs = t;
  d.realAnchorMs = Date.now();
  d.paused = paused;
  d.time = stamp(t).slice(11);
}
export function passStatus(pass, d) {
  if (pass.status !== "active") return pass.status;
  return now(d) >= pass.expiresAt
    ? "expired"
    : now(d) < pass.validFrom
      ? "upcoming"
      : "active";
}
export function issued(d, id, slot) {
  return d.tickets
    .filter(
      (t) => t.eventId === id && t.slot === slot && t.status !== "cancelled",
    )
    .reduce((n, t) => n + t.quantity, 0);
}
export const placesLeft = (d, event, slot) =>
  Math.max(0, event.capacity - issued(d, event.id, slot));
export function issueTicket(d, eventId, slot, holder, quantity) {
  const event = d.listings.find((v) => v.id === eventId);
  if (
    !event ||
    event.type !== "events" ||
    event.status !== "published" ||
    event.spectator ||
    !event.slots.includes(slot)
  )
    throw Error("Choose an active ticketed event and slot.");
  const start = at(event.date, slot),
    end = start + event.duration * 60000,
    t = now(d);
  if (t >= end) throw Error("That time slot has ended.");
  if (
    !holder ||
    !Number.isInteger(quantity) ||
    quantity < 1 ||
    quantity > placesLeft(d, event, slot)
  )
    throw Error("Check visitor, quantity and available seats.");
  const pass = {
    id: "T-" + (1001 + d.tickets.length),
    eventId,
    slot,
    holder,
    quantity,
    issuedAt: t,
    validFrom: Math.max(t, start - 900000),
    expiresAt: end,
    status: "active",
    name: event.name,
    venue: event.area,
    date: event.date,
  };
  d.tickets.unshift(pass);
  return pass;
}
export function checkInTicket(d, code) {
  const id = code.trim().replace(/^GALLEPULSE:TICKET:/, "");
  const pass = d.tickets.find((t) => t.id === id);
  if (!pass) throw Error("Unknown ticket code.");
  if (pass.status === "used")
    throw Error("Already used at " + stamp(pass.usedAt));
  if (passStatus(pass, d) !== "active")
    throw Error("Ticket is " + passStatus(pass, d) + ".");
  if (d.listings.find((p) => p.id === pass.eventId)?.status !== "published")
    throw Error("Event is not running.");
  pass.status = "used";
  pass.usedAt = now(d);
}
export function validateEvent(d, event) {
  if (
    !event.date ||
    !event.slots.length ||
    !Number.isInteger(event.capacity) ||
    event.capacity < 1 ||
    !Number.isInteger(event.duration) ||
    event.duration < 1
  )
    throw Error("Check event date, seats and duration.");
  const prior = d.listings.find((v) => v.id === event.id);
  for (const t of d.tickets.filter(
    (t) => t.eventId === event.id && t.status !== "cancelled",
  )) {
    if (
      !event.slots.includes(t.slot) ||
      t.date !== event.date ||
      prior.duration !== event.duration ||
      t.venue !== event.area ||
      event.spectator ||
      event.capacity < issued(d, event.id, t.slot)
    )
      throw Error(
        "Keep the original venue, sold slots, duration and enough seats for issued tickets.",
      );
  }
  for (const [i, slot] of event.slots.entries()) {
    const start = at(event.date, slot),
      end = start + event.duration * 60000;
    if (!Number.isFinite(start) || stamp(end).slice(0, 10) !== event.date)
      throw Error("Enter valid same-day slots.");
    for (const other of [
      ...d.listings.filter(
        (p) =>
          p.id !== event.id &&
          p.type === "events" &&
          ["published", "suspended"].includes(p.status) &&
          p.area.trim().toLowerCase() === event.area.trim().toLowerCase(),
      ),
      { ...event, slots: event.slots.slice(0, i) },
    ]) {
      for (const s of other.slots) {
        const a = at(other.date, s);
        if (start < a + other.duration * 60000 && a < end)
          throw Error("Venue conflict with " + other.name + " at " + s);
      }
    }
  }
  if (
    event.status === "published" &&
    event.sea !== "" &&
    d.sea[+event.sea]?.level === "Red"
  )
    throw Error("Review the red coastal warning before publishing.");
}
export function setup(defaults) {
  const settings = {
    "rampart-walk": [["16:25"], 45, 20, "0"],
    "flag-rock-jumpers": [["16:30", "17:15"], 15, 40, "0"],
    "fort-makers-market": [["18:00"], 180, 60, ""],
    "courtyard-cooking-class": [["17:00"], 120, 10, ""],
    "morning-tea-walk": [["08:00"], 60, 12, ""],
  };
  defaults.listings = defaults.listings.map((p) => {
    const [slots, duration, capacity, sea] = settings[p.id] || [];
    return seedLocation({
      ...p,
      rev: 1,
      featured: false,
      ...(slots
        ? {
            date,
            slots,
            duration,
            capacity,
            sea,
            spectator: p.id === "flag-rock-jumpers",
          }
        : {}),
    });
  });
  defaults.reviews = defaults.reviews.map((r, i) => ({
    ...r,
    id: "R" + i,
    comment:
      i % 2
        ? "Easy to find and worth a visit."
        : "A highlight of our day in Galle.",
  }));
  defaults.reviews.unshift({
    id: "P1",
    place: "galle-lighthouse",
    stars: 3,
    comment: "Beautiful at sunset. It gets busy on the ramparts.",
    status: "pending",
  });
  Object.assign(defaults, {
    schemaVersion: 2,
    users: [
      { name: "Amaya Fernando", role: "Administrator" },
      { name: "Ravi Perera", role: "Editor" },
    ],
    tickets: [],
    history: [],
    proposals: [],
    originCoords: [6.032814, 80.214955],
    alerts: [
      {
        id: "S-100",
        started: Date.now() - 7200000,
        ended: Date.now() - 7140000,
        status: "resolved",
        note: "Demo closed",
        source: "Mobile",
        spot: 0,
      },
    ],
    offers: [
      {
        place: "pedlars-table",
        radius: 80,
        message: "Bakery · 10% off",
        start: "16:00",
        end: "18:00",
      },
      {
        place: "galle-lighthouse",
        radius: 60,
        message: "Discover lighthouse history",
        start: "08:00",
        end: "18:00",
      },
    ],
    sea: spots.map((name, i) => ({
      name,
      level: "Amber",
      reason: "Sample swell",
      high: i === 1,
      expiry: at(date, "20:00"),
    })),
  });
  setClock(defaults, at(date, "16:10"), true);
  visitors.forEach((holder, i) =>
    issueTicket(
      defaults,
      i === 2 ? "courtyard-cooking-class" : "rampart-walk",
      i === 2 ? "17:00" : "16:25",
      holder,
      1,
    ),
  );
}
export function derive(data) {
  const t = now(data);
  data.time = stamp(t).slice(11);
  data.coast = data.sea.map((a) =>
    a.expiry <= t
      ? "Unknown"
      : (a.high ? "High tide · " : "") +
        { Green: "Lower risk", Amber: "Take care", Red: "High risk" }[a.level],
  );
  for (const p of data.listings)
    if (
      p.slots &&
      p.status === "published" &&
      p.slots.every((s) => at(p.date, s) + p.duration * 60000 <= t)
    )
      p.status = "completed";
  return data;
}
