# GallePulse mobile

The visitor app. Rules are in `CLAUDE.md`, the look is in `DESIGN.md`.

- `npm install` once, inside `mobile/`.
- `npm run dev` opens the app on this PC at http://127.0.0.1:5190.
- `npm run dev:phone` also opens it to phones on the same Wi-Fi and prints the address. `/api` goes to the local backend on port 5180, so start that first with `npm run backend` in the main folder. Use it only on a Wi-Fi you trust.
- `npm test` checks colours and the Day and Night rule. `npm run build` makes `dist/`.

Listing photos come from the Web's `public/images` in development only. They are not in the build yet.
