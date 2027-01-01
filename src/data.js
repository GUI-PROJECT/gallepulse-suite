import { derive, at, stamp, now, setClock } from "./office";
import { metres as distanceMetres } from "./geo";
import { validGallery } from "./photoRefs";
import { apiFetch, apiMode, apiURL, streamURL } from "./api";
import { categories, defaults, initial } from "./seeds";
export { categories };
const key = "gallepulse.catalog.v1";
const serverMode =
  apiMode || document.querySelector('meta[name="gp-server"]')?.content;
export const connectedMode = !!serverMode;
export const hosted = serverMode === "hosted";
const staffView = location.pathname.startsWith("/admin");
let memory = null,
  requestNumber = 0,
  received = 0;
function headers() {
  return {
    "Content-Type": "application/json",
    "X-GP-View": staffView ? "office" : "visitor",
    "X-GP-Alias": sessionStorage.getItem("gp.active") || "",
  };
}
export let serverOnline = true;
function online(value) {
  if (value === serverOnline) return;
  serverOnline = value;
  window.dispatchEvent(new Event("office-online"));
}
export function watchServer(fn) {
  window.addEventListener("office-online", fn);
  return () => window.removeEventListener("office-online", fn);
}
export async function fetchCatalogue() {
  if (!connectedMode) return;
  const request = ++requestNumber;
  try {
    const result = await apiFetch("state", {
      headers: headers(),
      cache: "no-store",
      signal: AbortSignal.timeout(7000),
    });
    if (hosted && staffView && result.status === 401) {
      window.dispatchEvent(new Event("office-locked"));
      return;
    }
    if (!result.ok) throw Error("Catalogue unavailable");
    const next = await result.json();
    if (request < received) return;
    received = request;
    if (
      memory &&
      (next.generation < memory.generation ||
        (next.generation === memory.generation &&
          next.revision < memory.revision))
    )
      return;
    online(true);
    memory = next;
    refresh(structuredClone(next));
    window.dispatchEvent(new Event("inbox-change"));
  } catch {
    online(false);
    throw Error("Cannot reach the council server. Please reconnect.");
  }
}
export async function sendAction(route, fields) {
  const body = JSON.stringify({
    generation: demo.generation,
    actionId: crypto.randomUUID(),
    ...fields,
  });
  let response;
  try {
    response = await apiFetch(route, {
      method: "POST",
      headers: headers(),
      body,
      signal: AbortSignal.timeout(7000),
    });
  } catch {
    online(false);
    throw Error("Connection lost. Check the current record before retrying.");
  }
  const result = await response.json();
  if (response.status === 409) await fetchCatalogue();
  if (!response.ok)
    throw Error(result.message || result.error || "Unable to save record.");
  // The record is saved. A failed refresh must not invite a second submission.
  if (fields.requestId) {
    await fetchCatalogue().catch(() => {});
    return result;
  }
  if (hosted) {
    channel?.postMessage({ changed: true });
    if (!channel)
      try {
        localStorage.setItem("gp.changed", crypto.randomUUID());
      } catch {}
  }
  await fetchCatalogue();
}
// Visitor submissions. Each resolves to the saved record and needs a connected server.
async function submit(route, fields) {
  if (!connectedMode) throw Error("Connect to the council server first.");
  return sendAction(route, { requestId: crypto.randomUUID(), ...fields });
}
export const bookEvent = ({
  eventId,
  slot,
  quantity = 1,
  date = byId(eventId)?.date,
  name = sessionStorage.getItem("gp.active"),
}) => submit("bookings", { eventId, date, slot, quantity, name });
export const sendSos = ({ lat, lng, accuracy, spot, note }) =>
  submit("sos", { lat, lng, accuracy, spot, note });
export const submitReview = ({ placeId, stars, comment }) =>
  submit("reviews", { placeId, stars, comment });
export async function connectCatalogue() {
  if (!connectedMode) return;
  await fetchCatalogue();
  if (!memory) return;
  if (hosted) {
    let socket,
      retry,
      failures = 0;
    const connect = () => {
      clearTimeout(retry);
      if (socket && socket.readyState < 2) return;
      try {
        socket = new WebSocket(streamURL());
        socket.onmessage = ({ data }) => {
          failures = 0;
          if (data === "ready" || Number(data) > demo.revision) reconcile();
        };
        socket.onclose = () => {
          retry = setTimeout(
            connect,
            Math.min(30000, 1500 * 2 ** Math.min(5, failures++)),
          );
        };
      } catch {
        retry = setTimeout(connect, 15000);
      }
    };
    connect();
    window.addEventListener("online", () => {
      connect();
      reconcile();
    });
    window.addEventListener("pageshow", connect);
    setInterval(() => {
      if (!document.hidden && (!serverOnline || socket?.readyState !== 1))
        reconcile();
    }, 8000);
    setInterval(() => {
      if (!document.hidden) reconcile();
    }, 90000);
    return;
  }
  const stream = new EventSource(apiURL("stream"));
  stream.onerror = () => online(false);
  stream.onmessage = (e) => {
    const notice = JSON.parse(e.data);
    if (notice.viewed) {
      receipt(notice.viewed);
      return;
    }
    if (
      notice.ready ||
      notice.generation !== demo.generation ||
      notice.revision > demo.revision
    )
      fetchCatalogue()
        .then(() => online(true))
        .catch(() => {});
  };
}

export let localOnly = !navigator.locks && !connectedMode;
try {
  localStorage.getItem(key);
} catch {
  localOnly = !connectedMode;
}
let channel;
try {
  if ((!connectedMode || hosted) && !localOnly && window.BroadcastChannel)
    channel = new BroadcastChannel(key);
} catch {}

function load() {
  try {
    if (memory) return structuredClone(memory);
    if (connectedMode) return structuredClone(defaults);
    const data = JSON.parse(localStorage.getItem(key));
    return data?.schemaVersion === 2
      ? { ...initial, ...data }
      : structuredClone(defaults);
  } catch {
    return structuredClone(defaults);
  }
}
const listeners = new Set();
export function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
export let places = [],
  demo;
export const snapshot = () => demo;
function refresh(data = load()) {
  demo = derive(data);
  places = demo.listings
    .filter((p) => ["published", "suspended"].includes(p.status))
    .map((p) => {
      const scores = demo.reviews.filter(
        (r) => r.place === p.id && r.status === "approved",
      );
      const metres = p.coords
        ? distanceMetres(p.coords, demo.originCoords)
        : null;
      return {
        ...p,
        rating: scores.length
          ? (
              scores.reduce((sum, r) => sum + r.stars, 0) / scores.length
            ).toFixed(1)
          : "No reviews",
        reviewCount: scores.length,
        distance:
          metres === null
            ? "Unverified"
            : metres >= 1000
              ? (metres / 1000).toFixed(1) + " km"
              : metres + " m",
      };
    });
  listeners.forEach((fn) => fn());
}
refresh();
function reconcile() {
  if (connectedMode) {
    fetchCatalogue().catch(() => {});
    return;
  }
  if (localOnly) return;
  const next = load();
  if (
    next.generation > demo.generation ||
    (next.generation === demo.generation && next.revision > demo.revision)
  )
    refresh(next);
}
window.addEventListener("storage", (e) => {
  if (e.key === key || e.key === null || (hosted && e.key === "gp.changed"))
    reconcile();
});
export let lastReceipt = "";
function receipt(value) {
  lastReceipt = value;
  window.dispatchEvent(new CustomEvent("visitor-receipt", { detail: value }));
}
if (channel)
  channel.onmessage = (e) => {
    if (e.data?.viewed) receipt(e.data.viewed);
    else reconcile();
  };
export function confirmVisitorRevision(generation, revision) {
  if (!revision) return;
  const viewed = generation + "/" + revision;
  if (connectedMode && !hosted)
    apiFetch("seen", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ viewed }),
    }).catch(() => {});
  else channel?.postMessage({ viewed });
}
window.addEventListener("focus", reconcile);
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) reconcile();
});

export function updateCatalog(
  change,
  {
    generation = demo.generation,
    actionId = crypto.randomUUID(),
    reset = false,
  } = {},
) {
  const save = () => {
    const data = derive(load());
    if (data.generation !== generation)
      throw Error("The demo was reset. Reopen this view.");
    if (data.actions.includes(actionId)) return;
    const original = new Map(data.listings.map((p) => [p.id, p.rev]));
    const time = data.time,
      anchor = data.demoAnchorMs;
    change(data);
    if (time !== data.time && anchor === data.demoAnchorMs)
      setClock(data, at(stamp(now(data)).slice(0, 10), data.time));
    derive(data);
    if (
      !/^([01]\d|2[0-3]):[0-5]\d$/.test(data.time) ||
      ![data.origin.x, data.origin.y].every(Number.isFinite) ||
      data.coast.length !== 3
    )
      throw Error("Invalid demo settings");
    const ids = new Set();
    for (const p of data.listings) {
      if (
        (p.id !== "palm-&-tide" && !/^[a-z0-9-]+$/.test(p.id)) ||
        ids.has(p.id) ||
        !Object.hasOwn(categories, p.type) ||
        ![
          "draft",
          "pending",
          "published",
          "hidden",
          "archived",
          "cancelled",
          "completed",
          "suspended",
        ].includes(p.status) ||
        !validGallery(p, () => hosted) ||
        ![p.name, p.hours, p.area, p.price, p.description, p.tags].every(
          (v) => typeof v === "string",
        ) ||
        ![p.x, p.y].every((v) => Number.isFinite(v) && v >= 0 && v <= 100)
      )
        throw Error("Invalid listing: " + p.id);
      ids.add(p.id);
    }
    if (connectedMode)
      return sendAction("commit", {
        generation,
        revision: memory.revision,
        actionId,
        staff: sessionStorage.getItem("gp.staff"),
        data,
        reset,
      });
    data.revision++;
    data.actions = [...data.actions.slice(-499), actionId];
    if (localOnly) memory = structuredClone(data);
    else {
      try {
        localStorage.setItem(key, JSON.stringify(data));
      } catch {
        throw Error("Could not save. Check browser storage and retry.");
      }
    }
    if (reset && !localOnly)
      Object.keys(localStorage)
        .filter((k) => k.startsWith("gallepulse.enquiry."))
        .forEach((k) => localStorage.removeItem(k));
    refresh(data);
    channel?.postMessage({
      actionId,
      generation: data.generation,
      revision: data.revision,
      ids: data.listings
        .filter((p) => original.get(p.id) !== p.rev)
        .map((p) => p.id),
    });
  };
  return localOnly || connectedMode
    ? Promise.resolve().then(save)
    : navigator.locks.request(key, save);
}
export function resetCatalog(generation = demo.generation) {
  return updateCatalog(
    (data) => {
      const fresh = structuredClone(defaults);
      for (const k of Object.keys(data)) delete data[k];
      Object.assign(data, fresh, { generation: generation + 1 });
    },
    { generation, reset: true },
  );
}
export const minutes = (value) => {
  const [h, m = 0] = value.split(":");
  return Number(h) * 60 + Number(m);
};
export const upcoming = (p) =>
  p.type === "events" &&
  p.status === "published" &&
  (p.slots
    ? p.slots.some((s) => at(p.date, s) >= now(demo))
    : p.hours
        .split(" & ")
        .some((slot) => minutes(slot.split("–")[0]) >= minutes(demo.time)));
export const byId = (id) => places.find((p) => p.id === id);
export const cost = (p) =>
  p.price === "Free"
    ? p.price
    : "LKR " + p.price + (p.type === "hotels" ? " / night" : "");
export const isOpen = (p) => {
  const [a, b] = p.hours.split("–").map(minutes),
    now = minutes(demo.time);
  return a > b ? now >= a || now < b : now >= a && now < b;
};
export function matches(p, query) {
  const normalize = (s) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[’'\u0300-\u036f]/g, "");
  const target = normalize(
    [p.name, p.aliases, p.area, p.tags, p.type, categories[p.type]].join(" "),
  );
  return normalize(query)
    .trim()
    .split(/\s+/)
    .every((word) => target.includes(word));
}

setInterval(() => {
  if (!demo.paused && stamp(now(demo)).slice(11) !== demo.time) refresh();
}, 1000);
