import { defaults, categories } from "./src/seeds.js";
import {
  at,
  derive,
  issueTicket,
  now,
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
const minute = 60000;
const keepRequests = 48 * 60 * minute;
// Requests per device and minute. Each action has its own allowance.
const allowance = { bookings: 20, reviews: 20, sos: 60, cancel: 60 };

// Drop control characters and text-direction overrides. Keep the joiners Sinhala needs.
const clean = (text) =>
  typeof text === "string"
    ? text
        .replace(
          /[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]+/g,
          " ",
        )
        .trim()
    : "";
const isText = (value, max) =>
  typeof value === "string" && !!value && value.length <= max;
const openAlert = (a) => !["resolved", "cancelled"].includes(a.status);

// Keep what is usable. Missing or impossible details never stop an alert.
function sosDetails({ lat, lng, accuracy, spot, note }) {
  const located =
    [lat, lng].every(Number.isFinite) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lng) <= 180 &&
    // A failed GPS reading reports exactly 0, 0.
    (lat !== 0 || lng !== 0);
  const words = Array.from(clean(note)).slice(0, 300).join("");
  return {
    ...(located ? { coords: [lat, lng] } : {}),
    ...(located && Number.isFinite(accuracy) && accuracy >= 0
      ? { accuracy: Math.round(accuracy) }
      : {}),
    ...(Number.isInteger(spot) && spots[spot] ? { spot } : {}),
    ...(words ? { visitorNote: words } : {}),
  };
}

// `read` checks the fields and returns the known ones. `run` changes data and returns
// { status, body, kind, id }, or { unchanged: true } when nothing needs saving.
const visitorActions = {
  bookings: {
    read({ eventId, date, slot, quantity, name }) {
      name = clean(name);
      if (![eventId, date, slot].every((v) => isText(v, 200)))
        return problem("invalid", "Choose an event, date and time slot.");
      if (!Number.isSafeInteger(quantity) || quantity < 1)
        return problem("invalid", "Choose at least one place.");
      if (!isText(name, 60))
        return problem("invalid", "Enter a name of up to 60 characters.");
      return { eventId, date, slot, quantity, name };
    },
    run({ data }, { eventId, date, slot, quantity, name }) {
      const event = data.listings.find(
        (p) => p.id === eventId && p.type === "events",
      );
      if (
        !["published", "suspended", "completed"].includes(event?.status) ||
        event.spectator ||
        !Array.isArray(event.slots)
      )
        return problem(
          "not_bookable",
          event?.status === "cancelled"
            ? "This event is cancelled."
            : "This event does not take bookings.",
        );
      if (event.date !== date || !event.slots.includes(slot))
        return problem("invalid", "Choose a date and time slot of this event.");
      // Event times and the council clock both use Asia/Colombo.
      if (now(data) >= at(date, slot))
        return problem("slot_started", "This time slot has already started.");
      if (event.status === "completed")
        return problem("not_bookable", "This event has finished.");
      // An expired Red stays Red until an officer updates the reading.
      if ((event.sea ?? "") !== "" && data.sea[+event.sea]?.level === "Red")
        return problem("sea_warning", "A red coastal warning is in force.");
      if (event.status === "suspended")
        return problem("suspended", "This event is suspended.");
      const left = placesLeft(data, event, slot);
      if (quantity > left)
        return problem(
          "sold_out",
          left ? "Places left: " + left + "." : "This time slot is full.",
          { placesLeft: left },
        );
      const ticket = issueTicket(data, eventId, slot, name, quantity);
      const each =
        event.price === "Free" ? 0 : Number(event.price.replaceAll(",", ""));
      ticket.price = event.price;
      if (Number.isFinite(each)) ticket.total = each * quantity;
      return {
        status: 201,
        body: ticketView(ticket),
        kind: "tickets",
        id: ticket.id,
      };
    },
  },
  sos: {
    read: sosDetails,
    run({ data, mine, source }, details) {
      const active = mine.list(data, "alerts").find(openAlert);
      if (active) {
        const { coords, accuracy, visitorNote } = details;
        if (coords) {
          active.coords = coords;
          delete active.accuracy;
          if (accuracy !== undefined) active.accuracy = accuracy;
        }
        // The first words stay. Later ones are kept only if there were none.
        const note = visitorNote && !active.visitorNote;
        if (note) active.visitorNote = visitorNote;
        return {
          status: 200,
          body: alertView(active),
          unchanged: !coords && !note,
        };
      }
      if (data.alerts.filter(openAlert).length >= 100)
        return problem("demo_full", "Demo capacity reached.");
      const alert = {
        id: "S-" + (100 + data.alerts.length),
        source,
        status: "sent",
        started: Date.now(),
        ...details,
      };
      data.alerts.unshift(alert);
      return {
        status: 201,
        body: alertView(alert),
        kind: "alerts",
        id: alert.id,
      };
    },
  },
  cancel: {
    read: () => ({}),
    run({ data, mine, id }) {
      const alert = mine.list(data, "alerts").find((a) => a.id === id);
      if (!alert) return problem("not_found", "Alert not found.");
      if (alert.status === "cancelled")
        return { status: 200, body: alertView(alert), unchanged: true };
      if (!["sent", "acknowledged"].includes(alert.status))
        return problem("too_late", "A team has already been sent.");
      alert.status = "cancelled";
      alert.ended = Date.now();
      return { status: 200, body: alertView(alert) };
    },
  },
  reviews: {
    read({ placeId, stars, comment }) {
      comment = clean(comment);
      if (!isText(placeId, 200)) return problem("invalid", "Choose a place.");
      if (!Number.isInteger(stars) || stars < 1 || stars > 5)
        return problem("invalid", "Choose 1 to 5 stars.");
      if (!isText(comment, 500))
        return problem("invalid", "Write a comment of up to 500 characters.");
      return { placeId, stars, comment };
    },
    run({ data, mine }, { placeId, stars, comment }) {
      if (
        !data.listings.some((p) => p.id === placeId && p.status === "published")
      )
        return problem("not_found", "Place unavailable.");
      const change = { stars, comment, status: "pending" };
      const earlier = mine
        .list(data, "reviews")
        .find((r) => r.place === placeId);
      if (earlier) {
        Object.assign(earlier, change);
        return { status: 200, body: reviewView(earlier) };
      }
      if (data.reviews.filter((r) => r.status === "pending").length >= 150)
        return problem("demo_full", "Demo capacity reached.");
      const review = {
        id: "R-" + crypto.randomUUID(),
        place: placeId,
        ...change,
        ...(mine.names[0] ? { author: mine.names[0] } : {}),
      };
      data.reviews.unshift(review);
      return {
        status: 201,
        body: reviewView(review),
        kind: "reviews",
        id: review.id,
      };
    },
  },
};
const cancelRoute = /^sos\/([\w-]{1,40})\/cancel$/;
export const isVisitorAction = (route) =>
  ["bookings", "sos", "reviews"].includes(route) || cancelRoute.test(route);

// The server parses the body first. Alerts and cancellations survive an unreadable one.
export function visitorBody(route, text) {
  let body = null;
  try {
    body = JSON.parse(text);
  } catch {}
  if (body && typeof body === "object" && !Array.isArray(body)) return body;
  return route.startsWith("sos") ? {} : null;
}

// Run this inside one storage transaction. It never awaits, so the checks, the record and the
// saved reply cannot be separated. `save` stores the catalogue, or returns false if it is full.
export function visitorRequest({
  sql,
  route,
  device,
  source,
  body,
  old,
  save,
}) {
  if (!device)
    return problem(
      "unauthorized",
      "Register this device or reload the website.",
    );
  const id = cancelRoute.exec(route)?.[1];
  const name = id ? "cancel" : route;
  const action = visitorActions[name];
  const time = Date.now();
  const fields = body
    ? action.read(body)
    : problem("invalid", "Send a JSON object.");
  // Cancelling is naturally repeatable. An alert without a usable id is still accepted.
  const request =
    !id && isText(body?.requestId, 80) ? body.requestId : undefined;
  const content = JSON.stringify(fields);
  if (request && !fields.body) {
    const [saved] = sql(
      "SELECT content,status,reply FROM requests WHERE device=? AND route=? AND id=?",
      device,
      name,
      request,
    );
    if (saved)
      return saved.content === content
        ? { status: saved.status, body: JSON.parse(saved.reply) }
        : problem(
            "request_conflict",
            "This requestId was used for a different request.",
          );
  }
  sql("DELETE FROM limits WHERE start<=?", time - minute);
  const [{ used }] = sql(
    "INSERT INTO limits VALUES(?,?,?,1) ON CONFLICT(device,route) DO UPDATE SET used=used+1 RETURNING used",
    device,
    name,
    time,
  );
  if (used > allowance[name])
    return problem("rate_limited", "Too many requests. Wait a minute.");
  if (fields.body) return fields;
  if (!request && !id && name !== "sos")
    return problem("invalid", "Send a requestId of up to 80 characters.");

  const data = derive(structuredClone(old));
  const result = action.run(
    { data, mine: ownedBy(sql, device), source, id },
    fields,
  );
  if (result.body.error) return result;
  if (!result.unchanged) {
    data.revision = old.revision + 1;
    if (!save(data))
      return problem("demo_full", "The demo is full. Ask the council office.");
    if (result.kind) own(sql, result.kind, result.id, device);
  }
  if (request) {
    sql("DELETE FROM requests WHERE created<=?", time - keepRequests);
    sql(
      "INSERT INTO requests VALUES(?,?,?,?,?,?,?)",
      device,
      name,
      request,
      content,
      result.status,
      JSON.stringify(result.body),
      time,
    );
  }
  return {
    status: result.status,
    body: result.body,
    ...(result.unchanged ? {} : { saved: data }),
  };
}

export function applyAction(old, route, body, view, stored) {
  const abort = (code, error) => ({ code, error });
  if (old.generation !== body.generation)
    return abort(409, "Demo was reset. Reopen this screen.");
  const action = body.actionId;
  if (typeof action !== "string" || !action || action.length > 80)
    return abort(400, "Invalid action.");
  if (old.actions.includes(action)) {
    return { duplicate: true };
  }
  let data;
  if (route === "enquiry" || route === "alias") {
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
  return { data };
}
