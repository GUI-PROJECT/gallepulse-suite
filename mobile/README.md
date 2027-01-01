# GallePulse mobile

The visitor app. Rules are in `CLAUDE.md`, the look is in `DESIGN.md`, the backend is in `../docs/mobile-api.md`.

## Commands (inside `mobile/`)
- `npm install` once.
- `npm run dev` opens the app on this PC at http://127.0.0.1:5190.
- `npm run dev:phone` also opens it to phones on the same Wi-Fi and prints the address. `/api` goes to the local backend on port 5180, so start that first with `npm run backend` in the main folder. Use it only on a Wi-Fi you trust.
- `npm test` needs Chrome and the main folder's packages and `dist/`. It uses its own servers and an in-memory database.
- `npm run build:debug` makes `dist/` for the debug APK, with the developer pages. It talks to http://127.0.0.1:5180.
- `npm run build` makes `dist/` for release. Set `VITE_API_BASE_URL` to the hosted `https://` address first.

## Data
- Screens read `src/data/store.js`. Nothing else calls `fetch`.
- The device token, the last good data and the saved copy of old tickets are kept in Capacitor Preferences, separately for each server address.
- A private or loopback address uses SSE, any other address uses WebSocket. `VITE_API_MODE=local` or `hosted` overrides this.
- The Web's Galle photos are in `src/photos/` as WebP (3.7 MB). `node scripts/photos.mjs` makes the numbered ones. The named ones were chosen by hand for one listing and one wrong photo each; `src/photos/credits.json` has their licences. An Admin photo always wins. Admin uploads come from `/api/photos/<id>`.
- `src/data/when.js` alone decides open now, active offers and next events. Location is read only after a tap and stays in memory. `src/data/position.js` tries Wi-Fi and mobile masts first, then GPS once.

## Screens
- `src/data/find.js` has the search and filter rules. `src/data/search.js` keeps the search while a place is open.
- `src/data/send.js` sends reviews and enquiries. The same words keep the same `requestId`. Enquiries use `POST /api/enquiry` with `{ generation, actionId, owner: "", item: { name, email, subject, message } }`; here `actionId` is the `requestId`.
- Saved places are in `src/data/saved.js`, on the phone only.

## Map and events
- `src/map/galle.json` (318 kB) is the whole map. `node scripts/map.mjs` downloads the OpenStreetMap data again and rebuilds it; then set the new date in `src/data/credits.js`. `src/map/paint.js` draws it, Leaflet only moves the view. No tiles are ever loaded.
- `src/data/spots.js` joins pins, `src/data/map.js` keeps the view between tabs.
- `src/data/events.js` decides the groups, filters and what can be booked. "This week" ends on Sunday. `/api/state` leaves out cancelled events, so those come only from the visitor's own tickets.

## Booking and tickets
- `src/data/booking.js` keeps one booking at a time. The `requestId` and the details are saved as `booking@<server>` before sending, and go out unchanged until the server gives a clear answer. `src/data/bookable.js` says which answers are clear.
- The server knows a `requestId` only together with the phone's token. A booking is therefore never sent again after the phone got a new token; the visitor is told to ask the desk.
- Admin check-in accepts `GALLEPULSE:TICKET:<id>` (the `qr` field) or the id alone.
- `tests/local.mjs` copies `.local/council.sqlite` to a temporary folder, runs the real backend on the copy, deletes it, and fails if the real file changed.

## Android
- App id `lk.gallepulse.visitor`, name GallePulse. Capacitor 9.2.1 (core, android, cli), with App 9.0.3, Geolocation 9.0.1, Keyboard 9.0.0, Preferences 9.0.3 and Splash Screen 9.0.3.
- Android 8 (SDK 26) or newer, target SDK 37, WebView 111 or newer. Older WebViews see `public/webview.html`.
- `ANDROID_TOMORROW.md` has the steps for this PC. `android/app/src/main/java/.../LookPlugin.java` gives the native window the page's Day or Night colour.
- Release builds allow HTTPS only. The debug build also allows `http://127.0.0.1`.
- Capacitor's own logging is off, because it would write the device token to the phone's log.
