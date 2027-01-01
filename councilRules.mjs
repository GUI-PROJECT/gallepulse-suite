import { defaults, categories } from "./src/seeds.js";
import {
  derive,
  issued,
  issueTicket,
  placesLeft,
  spots,
} from "./src/office.js";
import { visitorNames } from "./apiAccess.mjs";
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
// Visitors receive these fields only. Anything new stays private until it is listed here.
const publicFields = {
  settings: [
    "schemaVersion",
    "generation",
    "revision",
    "time",
    "paused",
    "demoAnchorMs",
    "realAnchorMs",
    "origin",
    "originCoords",
    "coast",
  ],
  listing:
    "id name type img other images x y area price hours description tags aliases status featured isNew room available sampleEmail coords precision date slots duration capacity sea spectator".split(
      " ",
    ),
  sea: ["name", "level", "reason", "high", "expiry"],
  offer: ["place", "radius", "message", "start", "end"],
  review: ["id", "place", "stars", "comment", "status"],
};
const pick = (item, fields) =>
  Object.fromEntries(
    fields.filter((k) => item[k] !== undefined).map((k) => [k, item[k]]),
  );

// The one filter for GET /api/state, the WebSocket and the SSE stream.
// A stream connection learns the revision only, whoever is connected.
export function project(data, { office, stream, tickets = [], inbox = [] }) {
  if (stream) return pick(data, ["generation", "revision"]);
  if (office) return data;
  const listings = data.listings
    .filter((p) => ["published", "suspended"].includes(p.status))
    .map((p) => ({
      ...pick(p, publicFields.listing),
      ...(p.slots
        ? {
            placesLeft: Object.fromEntries(
              p.slots.map((slot) => [slot, placesLeft(data, p, slot)]),
            ),
          }
        : {}),
    }));
  const visible = new Set(listings.map((p) => p.id));
  return {
    ...pick(data, publicFields.settings),
    listings,
    sea: data.sea.map((s) => pick(s, publicFields.sea)),
    offers: data.offers
      .filter((o) => visible.has(o.place))
      .map((o) => pick(o, publicFields.offer)),
    reviews: data.reviews
      .filter((r) => r.status === "approved" && visible.has(r.place))
      .map((r) => pick(r, publicFields.review)),
    tickets,
    inbox,
    // The website expects these lists to exist.
    users: [],
    proposals: [],
    history: [],
    aliases: [],
    alerts: [],
    actions: [],
  };
}

// Each record a device created, newest first. Records saved before ownership was stored
// belong to the device that holds their visitor name.
const nameFields = { tickets: "holder", inbox: "owner", reviews: "author" };
function ownedBy(sql, device) {
  const names = device ? visitorNames(sql, device) : [];
  return {
    names,
    list(data, kind) {
      if (!device) return [];
      const owners = new Map(
        sql("SELECT id,device FROM owners WHERE kind=?", kind).map((row) => [
          row.id,
          row.device,
        ]),
      );
      return data[kind].filter((item) =>
        owners.has(item.id)
          ? owners.get(item.id) === device
          : names.includes(item[nameFields[kind]]),
      );
    },
  };
}
const own = (sql, kind, id, device) =>
  sql("INSERT OR IGNORE INTO owners VALUES(?,?,?)", kind, id, device);
export const ownEnquiry = (sql, id, device) => own(sql, "inbox", id, device);

// State for one visitor. `alias` is the visitor name signed in on the website.
export function visitorState(data, sql, device, alias) {
  const mine = ownedBy(sql, device);
  const signedIn = mine.names.includes(alias);
  const list = (kind) =>
    signedIn
      ? mine.list(data, kind).filter((v) => v[nameFields[kind]] === alias)
      : [];
  return project(data, { tickets: list("tickets"), inbox: list("inbox") });
}

const ticketView = (t) => ({ ...t, qr: "GALLEPULSE:TICKET:" + t.id });
const reviewView = (r) => pick(r, publicFields.review);
// The officer's name and closing note stay in the office.
const alertView = (a) =>
  pick(
    a,
    "id source status started ended spot coords accuracy visitorNote team".split(
      " ",
    ),
  );

// GET /api/my
export function myRecords(data, sql, device) {
  derive(data);
  const mine = ownedBy(sql, device);
  const tickets = mine.list(data, "tickets");
  return {
    generation: data.generation,
    revision: data.revision,
    name: mine.names[0] || tickets[0]?.holder || "",
    tickets: tickets.map((t) => {
      const status = data.listings.find((p) => p.id === t.eventId)?.status;
      return {
        ...ticketView(t),
        eventStatus: [
          "published",
          "suspended",
          "cancelled",
          "completed",
        ].includes(status)
          ? status
          : "unavailable",
      };
    }),
    alerts: mine.list(data, "alerts").map(alertView),
    enquiries: mine.list(data, "inbox"),
    reviews: mine.list(data, "reviews").map(reviewView),
  };
}

// Visitor submissions. Every failure is { status, body: { error: code, message } }.
const problems = {
  invalid: 422,
  unauthorized: 401,
  request_conflict: 409,
  rate_limited: 429,
  demo_full: 429,
  not_found: 404,
  not_bookable: 422,
  suspended: 409,
  sea_warning: 409,
  slot_started: 409,
  sold_out: 409,
  too_late: 409,
};
export const problem = (code, message, more) => ({
  status: problems[code],
  body: { error: code, message, ...more },
});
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
