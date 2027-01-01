// Cross-origin access for the visitor mobile app, shared by the Worker and the local server.
// App origins may only use visitor routes. They identify a device by bearer token, never by cookie.
const appOrigins =
  /^(?:https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?|capacitor:\/\/localhost)$/;
const visitorRoutes = {
  state: "GET",
  my: "GET",
  stream: "GET",
  device: "POST",
  alias: "POST",
  enquiry: "POST",
  bookings: "POST",
  sos: "POST",
  reviews: "POST",
  seen: "POST",
};
const lifetime = 31536000000;
const idleDevices = 5000;

export const isAppOrigin = (origin, self) =>
  !!origin && origin !== self && appOrigins.test(origin);

export const corsHeaders = (origin) => ({
  "Access-Control-Allow-Origin": origin,
  Vary: "Origin",
});
export const preflightHeaders = (origin) => ({
  ...corsHeaders(origin),
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers":
    "Authorization, Content-Type, X-GP-View, X-GP-Alias",
  "Access-Control-Max-Age": "7200",
});

export const appMayUse = (route, method, view) =>
  view !== "office" &&
  ((Object.hasOwn(visitorRoutes, route) && visitorRoutes[route] === method) ||
    (method === "POST" && /^sos\/[^/]+\/cancel$/.test(route)) ||
    (method === "GET" && route.startsWith("photos/")));

// A visitor name belongs to the first device that claims it. A booking name claims nothing.
export const aliasTaken = (data, sql, route, owner, owns) =>
  !!owner &&
  !owns(owner) &&
  (route !== "alias" ||
    data.aliases.includes(owner) ||
    data.tickets.some(
      (t) =>
        t.holder === owner &&
        !sql("SELECT 1 FROM owners WHERE kind='tickets' AND id=?", t.id).length,
    ));

// Visitor names claimed by a device, newest first.
export const visitorNames = (sql, device) =>
  sql(
    "SELECT alias FROM visitors WHERE device=? ORDER BY rowid DESC",
    device,
  ).map((row) => row.alias);

// The visitor name behind a booking, SOS or review. Only a booking requires one.
export function visitorOwner(sql, route, device, body, active) {
  if (!device)
    return { code: 401, error: "Register this device or reload the website." };
  const names = sql(
    "SELECT alias FROM visitors WHERE device=? ORDER BY rowid DESC",
    device,
  ).map((row) => row.alias);
  const requested = body?.owner || active;
  if (names.includes(requested)) return { owner: requested };
  const required = route === "bookings";
  if (requested && route !== "sos" && (required || body?.owner))
    return {
      code: 403,
      error: "This visitor name belongs to another device. Sign in again.",
    };
  if (required && !names.length)
    return { code: 403, error: "Choose a visitor name before booking." };
  return { owner: names[0] || "" };
}

async function deviceId(token) {
  const hash = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(token),
  );
  return (
    "app:" +
    Array.from(new Uint8Array(hash), (b) =>
      b.toString(16).padStart(2, "0"),
    ).join("")
  );
}

// Only token hashes are stored. `sql` runs one statement and returns its rows.
export function deviceTokens(sql) {
  sql(
    "CREATE TABLE IF NOT EXISTS visitors(alias TEXT PRIMARY KEY,device TEXT)",
  );
  sql(
    "CREATE TABLE IF NOT EXISTS devices(id TEXT PRIMARY KEY,expires INTEGER NOT NULL)",
  );
  // Who created each record. Device ids are token hashes, so they never enter the catalogue.
  sql(
    "CREATE TABLE IF NOT EXISTS owners(kind TEXT,id TEXT,device TEXT NOT NULL,PRIMARY KEY(kind,id))",
  );
  sql(
    "CREATE TABLE IF NOT EXISTS requests(device TEXT,route TEXT,id TEXT,content TEXT,status INTEGER,reply TEXT,created INTEGER,PRIMARY KEY(device,route,id))",
  );
  sql(
    "CREATE TABLE IF NOT EXISTS limits(device TEXT,route TEXT,start INTEGER,used INTEGER,PRIMARY KEY(device,route))",
  );
  return {
    async issue() {
      const token = Array.from(
        crypto.getRandomValues(new Uint8Array(32)),
        (b) => b.toString(16).padStart(2, "0"),
      ).join("");
      const id = await deviceId(token);
      const expires = Date.now() + lifetime;
      sql("DELETE FROM devices WHERE expires<=?", Date.now());
      sql("INSERT INTO devices VALUES(?,?)", id, expires);
      // Bound anonymous registrations without removing a device that owns a name or record.
      sql(
        "DELETE FROM devices WHERE rowid<=(SELECT MAX(rowid) FROM devices)-? AND NOT EXISTS(SELECT 1 FROM visitors WHERE device=devices.id) AND NOT EXISTS(SELECT 1 FROM owners WHERE device=devices.id)",
        idleDevices,
      );
      return { token, expires };
    },
    // null: no Authorization header. "": invalid or expired token.
    async identify(authorization) {
      if (authorization == null) return null;
      const token = /^Bearer ([a-f0-9]{64})$/i.exec(authorization)?.[1];
      if (!token) return "";
      const id = await deviceId(token);
      return sql(
        "SELECT 1 FROM devices WHERE id=? AND expires>?",
        id,
        Date.now(),
      ).length
        ? id
        : "";
    },
  };
}
