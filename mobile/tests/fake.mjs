// A stand-in for the GallePulse server whose failures a test can choose.
import { createServer } from "node:http";

const galle = (time) => Date.parse(`2026-12-29T${time}:00+05:30`);
export async function fakeServer() {
  const streams = new Set();
  let server;
  const fake = {
    down: false, stream: true, refuse: false, fail: 0, devices: 0, calls: [], rejected: new Set(), tokens: [],
    tickets: [], reviews: [], enquiries: [], sent: [], lose: false, // `lose` saves, then the answer never arrives
    state: {
      generation: 0, revision: 1, time: "16:10", paused: true, demoAnchorMs: galle("16:10"), realAnchorMs: 0,
      coast: [], offers: [], reviews: [],
      sea: [
        { name: "Test shore", level: "Green", reason: "Calm", high: false, expiry: galle("20:00") },
        { name: "Old shore", level: "Red", reason: "Waves", high: true, expiry: galle("12:00") },
      ],
      listings: [{ id: "a", name: "Test lighthouse", type: "attractions", status: "published", img: 32, other: 1, images: [32], area: "Fort", price: "Free", hours: "08–18", tags: "" },
        { id: "b", name: "Closed place", type: "food", status: "suspended", img: 63, other: 1, images: [63], area: "Fort", price: "900", hours: "08–18", tags: "" }],
    },
    count: (route) => fake.calls.filter((c) => c === route).length,
    streams,
    push(change = {}) {
      Object.assign(fake.state, change);
      fake.state.revision++;
      for (const s of streams) s.write(`data: {"generation":0,"revision":${fake.state.revision}}\n\n`);
    },
    async stop() {
      fake.down = true;
      for (const s of streams) s.destroy();
      server.closeAllConnections();
      await new Promise((r) => server.close(r));
    },
    async start(port = fake.port ?? 0) {
      fake.down = false;
      server = createServer(answer);
      await new Promise((r) => server.listen(port, "127.0.0.1", r));
      fake.port = server.address().port;
      fake.url = "http://127.0.0.1:" + fake.port;
    },
  };
  function answer(req, res) {
    res.setHeader("Access-Control-Allow-Origin", req.headers.origin ?? "*");
    res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type");
    if (req.method === "OPTIONS") return res.writeHead(204).end();
    const route = req.url.replace("/api/", "");
    fake.calls.push(route);
    const send = (status, body) => res.writeHead(status, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    if (route === "stream") {
      if (!fake.stream) return send(503, { error: "server_error", message: "No stream" });
      res.writeHead(200, { "Content-Type": "text/event-stream" });
      res.write('data: {"ready":true}\n\n');
      streams.add(res);
      return res.on("close", () => streams.delete(res));
    }
    if (fake.fail) return send(fake.fail, { error: "server_error", message: "Test failure" });
    if (route === "state") return send(200, fake.state);
    if (route === "device") {
      const token = (++fake.devices).toString(16).padStart(64, "0");
      fake.tokens.push(token);
      return setTimeout(() => send(200, { token, expires: 1 }), 120);
    }
    if (route === "my") {
      const token = req.headers.authorization?.slice(7);
      if (fake.refuse || fake.rejected.has(token)) return send(401, { error: "unauthorized", message: "Register again." });
      const own = token === fake.tokens[0] ? fake.tickets : [];
      return send(200, { generation: 0, revision: fake.state.revision, name: "", tickets: own, alerts: [], enquiries: fake.enquiries, reviews: fake.reviews });
    }
    if (route === "reviews" || route === "enquiry") {
      let text = "";
      req.on("data", (d) => (text += d));
      return req.on("end", () => {
        const body = JSON.parse(text);
        const id = body.requestId ?? body.actionId;
        const first = !fake.sent.some((s) => s.id === id);
        fake.sent.push({ id, route, body });
        if (first && route === "enquiry") fake.enquiries.unshift({ id, ...body.item, status: "pending" });
        if (first && route === "reviews") {
          fake.reviews = [{ id: "R-1", place: body.placeId, stars: body.stars, comment: body.comment, status: "pending" }];
        }
        if (fake.lose) return req.socket.destroy();
        setTimeout(() => (route === "enquiry" ? send(200, { ok: true }) : send(201, fake.reviews[0])), 150);
      });
    }
    return send(404, { error: "not_found", message: "Nothing here" });
  }
  await fake.start();
  return fake;
}
export const ticket = {
  id: "T-9", eventId: "walk", slot: "16:25", holder: "Test", quantity: 2, issuedAt: 0, validFrom: galle("16:00"),
  expiresAt: galle("18:00"), status: "active", name: "Test walk", venue: "Fort", date: "2026-12-29", price: "0", total: 0,
  qr: "GALLEPULSE:TICKET:T-9", eventStatus: "published",
};
