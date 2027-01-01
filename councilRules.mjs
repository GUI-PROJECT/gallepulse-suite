import { defaults, categories } from "./src/seeds.js";
import { derive } from "./src/office.js";
import { validGallery } from "./src/photoRefs.js";

// The Worker binds the actor to a staff session. Offline rehearsals simulate identities.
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
    d.users.length !== 2 ||
    !d.users.every(
      (u, i) =>
        u?.name === defaults.users[i].name &&
        ["Administrator", "Editor"].includes(u.role),
    ) ||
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
  }
  return data;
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
