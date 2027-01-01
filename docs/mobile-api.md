# Mobile API

Same rules on `worker.mjs` (cloud) and `councilServer.mjs` (local). All times are Asia/Colombo on the demo clock. SOS is a simulation. No emergency service is contacted.

Send `Authorization: Bearer <token>` with `Content-Type: application/json`. Never put the token in a URL.
Errors on the endpoints below are `{ "error": code, "message": text }`. Show `message`, branch on `error`. Any of them can return:

| Code | HTTP | Meaning |
| --- | --- | --- |
| `unauthorized` | 401 | Token missing or expired. Register again. |
| `forbidden` | 403 | Wrong origin, or a staff route. |
| `invalid` | 422 | A field is missing or wrong. |
| `request_conflict` | 409 | `requestId` was already used with different content. |
| `rate_limited` | 429 | Per device and minute: bookings 20, reviews 20, SOS 60, cancel 60. Counted separately. |
| `demo_full` | 429 | Storage or queue limit reached. |
| `server_error` | 500 | Nothing was saved. Retry with the same `requestId`. |

**`requestId`**: up to 80 characters, a new UUID for each submission. Retry with the same id and body to get the first reply again. Kept 48 hours. Failures are not kept. Required for bookings and reviews, recommended for SOS.

## Session and live updates

- `POST /api/device` → `{ "token": "64 hex", "expires": 1830000000000 }`. Valid one year.
- `GET /api/stream` needs no token and never carries private data. Cloud: WebSocket, `ready` then the revision, e.g. `42`. Local: SSE, `{"ready":true}` then `{"generation":0,"revision":42}`. Ignore `{"viewed":…}`.
- On each new revision, load `/api/state` and `/api/my` again.

## `GET /api/state` (public)

`{ generation, revision, time, paused, demoAnchorMs, realAnchorMs, coast[3], listings[], sea[3], offers[], reviews[] }`

- `listings`: published and suspended only. `id, name, type, status, img, other, images, area, price, hours, description, tags, coords`. Events add `date, slots, duration, capacity, sea, spectator, placesLeft`.
- `placesLeft`: `{ "16:25": 18 }`, one number for each slot.
- `sea`: `{ name, level, reason, high, expiry }`, level `Green`, `Amber` or `Red`. An event's `sea` is the index as text, or `""`.
- `offers`: `{ place, radius, message, start, end }`. Show one while `start <= time < end`.
- `reviews`: approved only, `{ id, place, stars, comment, status }`. Calculate averages from these.
- Photos: a number is `/images/<n>.jpg`. `upload-…` is `GET /api/photos/<id>`.

## `GET /api/my`

`{ generation, revision, name, tickets[], alerts[], enquiries[], reviews[] }`, this device only, newest first.

- `tickets`: as returned by booking, plus `eventStatus`: `published`, `suspended`, `cancelled`, `completed` or `unavailable`.
- `alerts`: as returned by SOS, plus `ended` and `team` when set. `enquiries`: `{ id, name, email, subject, message, owner, status, reply, createdAt }`.
- `name`: the claimed visitor name, otherwise the name on the newest booking, otherwise `""`.

## `POST /api/bookings`

`{ requestId, eventId, date: "2026-12-29", slot: "16:25", quantity: 2, name: "Nimal" }`. Name up to 60 characters.

201 → `{ "id": "T-1004", "eventId": "rampart-walk", "slot": "16:25", "holder": "Nimal", "quantity": 2, "issuedAt": 0, "validFrom": 0, "expiresAt": 0, "status": "active", "name": "Rampart Walk", "venue": "Fort Ramparts", "date": "2026-12-29", "price": "1,200", "total": 2400, "qr": "GALLEPULSE:TICKET:T-1004" }`

`name` is the event and `holder` is the visitor. Show `qr` as the QR code. Later `status`: `used` or `cancelled`.
Errors: `sold_out` (with `placesLeft`), `suspended`, `sea_warning` (Red, even if expired), `slot_started`, `not_bookable` (unknown, spectator-only, cancelled or finished), `invalid`.

## `POST /api/sos`

`{ requestId, lat, lng, accuracy, spot, note }`. All optional. `spot`: 0 Fort Ramparts, 1 Unawatuna, 2 Jungle Beach.

201 → `{ "id": "S-101", "source": "Mobile", "status": "sent", "started": 0, "spot": 1, "coords": [6.009, 80.248], "accuracy": 12, "visitorNote": "Help" }`

- Bad details never stop an alert. Impossible coordinates are dropped and a note is cut to 300 characters.
- One active alert per device. Another request returns it with 200 and saves the newer location. Use a new `requestId` for each update.
- `status`: `sent`, `acknowledged`, `dispatched`, `resolved`, `cancelled`.

`POST /api/sos/:id/cancel`, no body. 200 → the alert with `"status": "cancelled"`. Repeating it returns the same. Errors: `too_late` (409, a team was sent), `not_found` (404).

## `POST /api/reviews`

`{ requestId, placeId, stars: 1-5, comment }`. Comment 1 to 500 characters.

201 (new) or 200 (edited) → `{ "id": "R-…", "place": "galle-fort", "stars": 4, "comment": "Lovely", "status": "pending" }`

One review per place and device. Sending again replaces it and makes it `pending`. Errors: `not_found` (place not published), `invalid`.
