import { defaults, categories } from "./src/seeds.js";
import { derive, issued, issueTicket, spots } from "./src/office.js";
import { validGallery } from "./src/photoRefs.js";

// Classroom simulator. Staff profiles are fictional, not authenticated accounts.
export const seed = () => ({
  ...structuredClone(defaults),
  aliases: [],
  inbox: [
    {
      id: "sample",
      name: "Maya Perera",
      email: "maya@example.com",
      subject: "Heritage walk",
      message: "Where does the heritage walk start?",
      status: "pending",
      createdAt: 0,
    },
  ],
});
function validate(d, stored) {
  const ids = new Set();
  if (
    !d ||
    d.schemaVersion !== 2 ||
    ![
      "tickets",
      "history",
      "listings",
      "proposals",
      "inbox",
      "users",
      "sea",
      "offers",
      "alerts",
      "reviews",
      "aliases",
      "originCoords",
    ].every((k) => Array.isArray(d[k])) ||
    d.users[0]?.role !== "Administrator" ||
    d.sea.length !== 3 ||
    !Number.isFinite(d.demoAnchorMs) ||
    !Number.isFinite(d.realAnchorMs)
  )
    return false;
  if (!d.proposals.every((p) => validGallery(p, stored))) return false;
  for (const p of d.listings) {
    if (
      !p?.id ||
      ids.has(p.id) ||
      !Object.hasOwn(categories, p.type) ||
      !validGallery(p, stored) ||
      ![p.name, p.area, p.hours, p.tags, p.description, p.price].every(
        (x) => typeof x === "string",
      ) ||
      !Number.isInteger(p.rev)
    )
      return false;
    ids.add(p.id);
    if (
      p.type === "events" &&
      (!Array.isArray(p.slots) ||
        !p.slots.length ||
        !Number.isInteger(p.capacity) ||
        p.capacity < 1)
    )
      return false;
  }
  const passes = new Set(),
    sold = new Map();
  for (const t of d.tickets) {
    if (
      !t?.id ||
      passes.has(t.id) ||
      !Number.isInteger(t.quantity) ||
      t.quantity < 1
    )
      return false;
    passes.add(t.id);
    if (t.status === "cancelled") continue;
    const event = d.listings.find((p) => p.id === t.eventId);
    const key = t.eventId + "/" + t.slot;
    const total = (sold.get(key) || 0) + t.quantity;
    if (
      !event?.slots?.includes(t.slot) ||
      event.spectator ||
      total > event.capacity
    )
      return false;
    sold.set(key, total);
  }
  return true;
}
export function project(data, view, alias) {
  if (view !== "office") {
    data.listings = data.listings.filter((p) =>
      ["published", "suspended"].includes(p.status),
    );
    data.reviews = data.reviews.filter((r) => r.status === "approved");
    data.inbox = data.inbox.filter((e) => alias && e.owner === alias);
    data.tickets = data.tickets.filter((t) => alias && t.holder === alias);
    for (const k of [
      "users",
      "proposals",
      "history",
      "aliases",
      "alerts",
      "actions",
    ])
      data[k] = [];
    for (const r of data.reviews) delete r.author;
  }
  return data;
}

const refuse = (code, error) => ({ code, error });
// Drop control characters and text-direction overrides. Keep the joiners Sinhala needs.
const clean = (text) =>
  text
    .replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+/g, " ")
    .trim();

// Each action changes data and returns the created record. The server resolves body.owner first.
const visitorActions = {
  bookings(data, { eventId, slot, quantity = 1, owner }) {
    derive(data);
    const event = data.listings.find(
      (p) => p.id === eventId && p.type === "events",
    );
    if (["suspended", "cancelled", "completed"].includes(event?.status))
      return refuse(409, "This event is " + event.status + ".");
    if (event?.status !== "published") return refuse(404, "Event unavailable.");
    if (event.spectator)
      return refuse(422, "This event is for spectators. No ticket is needed.");
    if (!event.slots.includes(slot))
      return refuse(422, "Choose an available time slot.");
    if (!Number.isInteger(quantity) || quantity < 1)
      return refuse(422, "Choose at least one seat.");
    const left = event.capacity - issued(data, eventId, slot);
    if (quantity > left)
      return refuse(
        409,
        left > 0 ? "Seats left: " + left + "." : "This time slot is full.",
      );
    try {
      return { created: issueTicket(data, eventId, slot, owner, quantity) };
    } catch (e) {
      return refuse(409, e.message);
    }
  },
  sos(data, { spot, notes = "", coords, source }) {
    if (!Number.isInteger(spot) || !spots[spot])
      return refuse(422, "Choose a coastal zone.");
    if (typeof notes !== "string") return refuse(422, "Check the SOS notes.");
    if (
      coords != null &&
      !(
        Array.isArray(coords) &&
        coords.length === 2 &&
        coords.every(Number.isFinite) &&
        Math.abs(coords[0]) <= 90 &&
        Math.abs(coords[1]) <= 180
      )
    )
      return refuse(422, "Send coordinates as [latitude, longitude].");
    if (
      data.alerts.filter((a) => !["resolved", "cancelled"].includes(a.status))
        .length >= 100
    )
      return refuse(429, "Demo capacity reached.");
    // A long note is shortened. It never blocks an alert.
    const note = Array.from(clean(notes)).slice(0, 300).join("");
    const created = {
      id: "S-" + (100 + data.alerts.length),
      spot,
      source,
      status: "sent",
      started: Date.now(),
      ...(note ? { visitorNote: note } : {}),
      ...(coords ? { coords } : {}),
    };
    data.alerts.unshift(created);
    return { created };
  },
  reviews(data, { place, stars, comment, owner }) {
    derive(data);
    if (!data.listings.some((p) => p.id === place && p.status === "published"))
      return refuse(404, "Place unavailable.");
    if (!Number.isInteger(stars) || stars < 1 || stars > 5)
      return refuse(422, "Choose 1 to 5 stars.");
    const text = typeof comment === "string" ? clean(comment) : "";
    if (!text || text.length > 500)
      return refuse(422, "Write a comment of up to 500 characters.");
    if (data.reviews.filter((r) => r.status === "pending").length >= 150)
      return refuse(429, "Demo capacity reached.");
    const created = {
      id: "R-" + crypto.randomUUID(),
      place,
      stars,
      comment: text,
      status: "pending",
      ...(owner ? { author: owner } : {}),
    };
    data.reviews.unshift(created);
    return { created };
  },
};
export const isVisitorAction = (route) => Object.hasOwn(visitorActions, route);
export function applyAction(old, route, body, view, stored) {
  const abort = refuse;
  if (isVisitorAction(route))
    body = {
      ...body,
      actionId: body?.actionId ?? crypto.randomUUID(),
      // A demo reset must not block an alert.
      generation:
        route === "sos" ? old.generation : (body?.generation ?? old.generation),
    };
  if (old.generation !== body.generation)
    return abort(409, "Demo was reset. Reopen this screen.");
  const action = body.actionId;
  if (typeof action !== "string" || !action || action.length > 80)
    return abort(400, "Invalid action.");
  if (old.actions.includes(action)) {
    return { duplicate: true };
  }
  let data, created;
  if (isVisitorAction(route)) {
    data = structuredClone(old);
    const outcome = visitorActions[route](data, body);
    if (outcome.error) return outcome;
    created = outcome.created;
  } else if (route === "enquiry" || route === "alias") {
    data = structuredClone(old);
    const owner = body.owner || "";
    if (owner && !/^[a-z0-9_]{3,20}$/.test(owner))
      return abort(400, "Invalid demo alias.");
    if (route === "alias") {
      if (!owner) return abort(400, "Choose a visitor name.");
      if (!data.aliases.includes(owner)) data.aliases.push(owner);
    } else {
      const { name, email, subject, message } = body.item;
      if (
        ![name, email, subject, message].every(
          (v) => typeof v === "string" && v.trim() && v.length <= 2000,
        ) ||
        message.trim().length < 10 ||
        !email.includes("@")
      )
        return abort(400, "Check enquiry details.");
      data.inbox.unshift({
        id: action,
        name,
        email,
        subject,
        message,
        owner,
        status: "pending",
        createdAt: Date.now(),
      });
    }
  } else if (route === "commit" && view === "office") {
    const actor = old.users[body.staff];
    if (!actor) return abort(403, "Select a sample staff profile.");
    if (body.revision !== old.revision)
      return abort(
        409,
        "Another window saved a change. Review the latest records and retry.",
      );
    if (body.reset && actor.role !== "Administrator")
      return abort(403, "Administrator required.");
    data = body.reset ? seed() : body.data;
    if (!validate(data, stored))
      return abort(422, "Check listing and ticket data.");
    if (actor.role === "Editor") {
      const prior = derive(structuredClone(old));
      const same = (x, y) => JSON.stringify(x) === JSON.stringify(y);
      for (const key of [
        "users",
        "sea",
        "alerts",
        "offers",
        "reviews",
        "paused",
        "demoAnchorMs",
        "originCoords",
        "aliases",
      ])
        if (!same(data[key], prior[key]))
          return abort(403, "Administrator required.");
      const visible = (d) =>
        d.listings
          .filter((p) => !["draft", "pending"].includes(p.status))
          .map((p) => ({ ...p, rev: 0 }));
      if (
        !same(visible(data), visible(prior)) ||
        data.tickets.some(
          (t) =>
            t.status === "cancelled" &&
            !old.tickets.some((o) => o.id === t.id && o.status === "cancelled"),
        )
      )
        return abort(403, "Editor proposals must remain private.");
    }
  } else return abort(404, "Unknown operation.");
  const reset = route === "commit" && body.reset;
  data.generation = old.generation + (reset ? 1 : 0);
  data.revision = reset ? 1 : old.revision + 1;
  data.actions = reset ? [action] : [...old.actions.slice(-499), action];
  return { data, created };
}
