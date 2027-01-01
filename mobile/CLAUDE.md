**Product:** the visitor app for GallePulse, used outdoors with one hand, often with a weak network.

**Code**
- React 19, Vite, JavaScript, Zustand, Leaflet, Tailwind 4, Capacitor (latest stable). Allowed extras: the icon package the Web already uses, `qrcode.react`, and official `@capacitor/*` packages. Ask before adding anything else.
- `docs/mobile-api.md` describes the backend. Do not read backend files unless it is wrong or unclear.
- Import shared logic from `../src` only if it has no Web, cookie, Electron or 3D side effects. Never copy business rules. Never import 3D files or videos.
- One data layer: `mobile/src/data/`. Screens never call `fetch` themselves.
- Never show a success message before the server confirms it. Every write sends a `requestId`, and a retry uses the same one.
- Never show sample or seed data as real.
- All times are Galle time (Asia/Colombo), whatever the phone's time zone is.

**Design**
- Follow `mobile/DESIGN.md`. Use only its tokens. It must feel like the same brand as the Web.
- Three card types only: **photo card** (places, events), **paper card** (tickets, requests), **line row** (lists, times, prices).
- Photos lead. One main button on each screen, near the thumb.
- Red is only for SOS and Red sea warnings. Status is always colour + icon + words. Never call the sea "safe"; use "Lower risk", "Take care", "Do not swim".
- AA contrast in Day and Night, 44 px targets, visible focus, text up to 200%, reduced motion.
- Every screen has designed loading, empty, error and offline states. No blank screens, no sudden picture swaps.
- Movement takes 150 to 300 ms and shows direction. SOS and sea warnings appear at once.
- Use Galle photos that show the real place. Do not invent ratings, reviews or facts.

**Replies:** simple Sinhala, technical words in English, 10 lines or fewer. Never say something was tested unless it was.
