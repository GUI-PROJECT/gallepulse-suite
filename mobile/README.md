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
- Photos are not in the app. They come from the server: `/images/<n>.jpg` or `/api/photos/<id>`.
