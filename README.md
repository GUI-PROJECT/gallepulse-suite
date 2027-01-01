# GallePulse · Visitor website and desktop council office

[Visitor website](https://gallepulse-suite.appex-property-developers.workers.dev/web) · [Council office](https://gallepulse-suite.appex-property-developers.workers.dev/admin) · [Integrated review](INTEGRATION_REVIEW.md)

## Windows desktop app

[Download the Windows x64 release](https://github.com/GUI-PROJECT/gallepulse-suite/releases/tag/desktop-v1.1.0). Choose Setup for a per-user installation or Portable to run without installing. Both include Electron and the offline website. The executables are unsigned. Compare the SHA-256 hash with the release checksums before use.

1. Open GallePulse Council online. The title shows Shared catalogue. On a new device enter the private office key once and choose a sample staff role. Sign out to revoke this browser's office session. Otherwise access lasts up to 30 days.
2. Open the hosted visitor site in any browser or on another device. The Visitor site shortcut is optional. Reload tabs from the previous version once.
3. Publish a change and check the visitor window. Send a sample contact enquiry and check the Enquiries inbox. Allow a few seconds for cloud requests.
4. For local use choose **GallePulse → Open offline demo** or launch the executable with `--offline-demo`. Save drafts before switching. Offline records stay in the desktop profile and never merge with cloud data. Portable mode still uses the Windows user profile. Close the app before moving between the portable and installed versions.

### Build and verify on Windows

Use Node 24 and run `npm ci`, then `npm run desktop:build`. The release folder contains the NSIS installer, portable application and unpacked app. Run `npm run desktop:test` after building. The test creates a new profile and exercises the offline catalogue. It needs a visible WebGL-capable Windows session. Use `node tests/desktop.mjs "path to installed executable"` to check an installed copy. During development use `npm run build:cloud` followed by `npm run desktop`.

Hosted mode loads the deployed UI. A new release is needed to update the bundled offline UI or Electron shell. Keep the private GitHub release assets separate from source control.

## Hosted demonstration

Published content comes from one persistent SQLite-backed Cloudflare Durable Object. The Worker sends revision notifications over WebSockets. Clients fetch filtered state, reconnect and refresh on focus. A periodic refresh covers unavailable connections. Older per-browser catalogues were separate sandboxes and are not merged into public content. The hosted global reset is disabled.

Use fictional information. Staff access requires the Cloudflare OFFICE_KEY secret. Keep the local copy under .local/office-key.txt out of source control and distribution. Individual staff roles remain simulated. Visitors cannot fetch staff data or publish. Visitor profiles and saved trips remain local. Tickets and replies are limited to the device cookie and claimed visitor alias. Clearing cookies can lose access to these records.

Deploy with an authorized account using `npm ci`, `npm run build:cloud` and `npx wrangler@4.173.1 deploy`. Provision OFFICE_KEY using `npx wrangler@4.173.1 secret put OFFICE_KEY` with a random 64-character lowercase hex key for a fresh deployment. GitHub pushes alone do not deploy.

During a scheduled demo window only, use `node tests/hosted.mjs --live` with Chrome, Edge, the local office key and a built desktop app. This test briefly changes the live lighthouse name, restores it and leaves a handled fictional enquiry. Set GP_EXE to test an installed app.

### Persistent listing photos

In **Shared catalogue**, edit a listing and choose **Upload photos**. The editor accepts JPEG, PNG and WebP files up to 20 MB each, with up to 100 selections per listing. It converts each photo to a still WebP of at most 2400 pixels on the longest edge and 1.5 MB. Keep original files separately. Only upload images with permission for publication.

Wait for the saved confirmation. The first upload becomes the cover. Use **Set cover** to change it or **Saved uploads** to reuse a photo. Uploads are saved immediately to the staff library, even if the editor closes without saving the listing. **Save draft** preserves the selection privately. **Publish** makes the new gallery visible on the hosted website through the existing live catalogue updates. An already open window from a previous release needs one reload.

The shared Durable Object stores deduplicated image bytes in a separate SQLite table with no automatic expiry. Removing a photo from a listing keeps the library copy. Visitors can request it only while a public listing references it. Copies previously downloaded by a visitor cannot be recalled. Offline mode and the optional local server keep their original preview-only workflow.

Run `node tests/photoStore.mjs` for local storage and visibility checks. During a maintenance window, `node tests/photos.mjs --live` uses the same desktop and browser setup as the hosted test. It temporarily publishes optimized copies of the two original lighthouse photos, restores the gallery and retains the copies in the staff library. Check for a leftover draft or changed gallery if interrupted.

## Offline preview

Open **dist/GallePulse.html** in Chrome or Edge after building. Keep the entire dist folder together. No internet connection, API key or running server is needed for this preview. Offline navigation uses a hash, e.g. `#/web/food`.

## Optional connected demonstration

Use Node 24 with npm in the full GallePulse folder. The original database-free version is still the default for the lecturer's GUI demonstration. This additional mode uses Node's built-in SQLite module, which emits an experimental feature warning on the tested Node 24.2 runtime.

1. Run `npm ci` on a fresh checkout. Run `npm run backend` to build and serve the connected version. If the build is already current, `npm run serve:backend` starts the same server without rebuilding.
2. Open [Council office](http://127.0.0.1:5180/admin) and [Visitor website](http://127.0.0.1:5180/web) on this PC. They can use different browser profiles. Changes appear via server-sent events. Use the same port for both windows.
3. Sign in as an officer, publish a fictional restaurant and search on the visitor site. Create a fictional visitor profile on the website, select that alias at the ticket counter and issue a pass. Observe the ticket in My profile before and after check-in.
4. Stop the process with Ctrl+C. SQLite saves the demo snapshot under `.local/council.sqlite`. A restart reuses this file. Reset demo replaces the server catalogue, enquiries, tickets, alerts and demo alias list for all connected clients. Visitor credentials, favourites and itineraries stay in their own browser storage.

The optional server listens only on 127.0.0.1. It stores a single versioned catalogue snapshot in SQLite and validates revisions and sample roles. The client selects a fictional role. This is a trusted local demonstration with simulated identity, not secure account authentication. Keep it on this machine with fictional data only. It does not share the Cloudflare deployment or import the database-free browser's records.

The browser requests the current catalogue through GET /api/state, listens on /api/stream and sends the rendered revision to /api/seen. Staff changes use POST /api/commit. Visitor alias and enquiry submissions go to /api/alias and /api/enquiry. A conflict returns HTTP 409 and reloads the current records. Review conflicting changes before saving again.

For verification, run `node tests/server.mjs` after building. It uses isolated profiles and a fresh in-memory test server on port 5181. With the 5180 server running, `node tests/officeMotion.mjs` checks normal motion in both themes plus a reduced-motion phone fallback. Use the original 5176 dev server for the other tests below.

## Mobile app API access

Both servers accept cross-origin requests from `https://localhost`, `http://localhost`, `capacitor://localhost` and local development ports. These origins can use visitor routes only. Staff routes return 403 and cookies are ignored. The website, office and desktop app keep their same-origin cookies.

1. `POST /api/device` returns `{ token, expires }`. The token lasts one year and the server stores only its hash.
2. Send `Authorization: Bearer <token>` with `/api/alias`, `/api/enquiry` and `/api/state`. A visitor name belongs to the device that first claims it. A 401 means the device must register again.
3. `/api/stream` carries revision numbers only and needs no token.

Visitor submissions need a bearer token or the website cookie. Each returns 201 with the saved record and notifies connected clients. `actionId` is optional. Repeating one returns 200 without saving again.

| Endpoint | Body | Notes |
| --- | --- | --- |
| `POST /api/bookings` | `{ eventId, slot, quantity }` | Needs a visitor name owned by the device. Published ticketed events only, within the remaining seats. |
| `POST /api/sos` | `{ spot, notes, coords }` | `spot` is 0 Fort Ramparts, 1 Unawatuna or 2 Jungle Beach. `coords` is an optional `[latitude, longitude]`. Simulated alert, no emergency service is contacted. |
| `POST /api/reviews` | `{ place, stars, comment }` | Stays pending until an administrator approves it. The visitor name is visible to staff only. |

Clients can call `bookEvent`, `sendSos` and `submitReview` from src/data.js.

Set `VITE_API_BASE_URL` to the server origin when building a mobile client. Add `VITE_API_MODE=local` for the local server. Leave both unset for the website, office and desktop builds.

Run `node tests/access.mjs local` after `npm run build` and `node tests/access.mjs worker` after `npm run build:cloud`. The second command downloads Wrangler if needed and runs the Worker locally. Use `node tests/visitorApi.mjs local` and `node tests/visitorApi.mjs worker` for bookings, SOS and reviews.

## Development

Use Node.js 24 and npm in this folder. Run `npm ci` for a fresh install, then `npm run dev` and visit the printed local address at `/web`. The root URL also shows the homepage. Run `npm run lint`, `npm run build` and `npm test`. The tests use installed Google Chrome and Playwright. A rebuild regenerates dist, including the offline preview.

## Suggested walkthrough

1. Switch scenes with arrows or a swipe. Search “Lloyd” or “Fort”, then open a listing.
2. Filter Food & cafés to vegetarian and open now. Toggle the local street map and select a grouped pin.
3. Save a place, add two stops to a trip and reorder them. Reload in the same browser to check the stored plan.
4. View upcoming events and the sample coastal report. Test Contact using fictional details only.

## Desktop walkthrough

Run npm run dev -- --port 5176. Open [the office](http://127.0.0.1:5176/admin) and [the website](http://127.0.0.1:5176/web) in the same browser profile on the same origin. Use the Visitor site button inside the office. The standalone dist/GallePulse-Admin.html launcher is for offline preview. Browser file storage can differ from HTTP storage.

1. Choose the administrator, select Restaurants, then Add restaurant. Enter name, area, description and hours. Choose a map position and gallery images. Save a draft and check that it remains absent from the visitor list. Reopen and publish.
2. Search on the visitor site. Inspect the pin and follow Open in Google Maps to a new tab. Hide the café and confirm that an already open detail page changes.
3. In Events, check the Rampart Walk. At the initial sample time of 16:10 issue a ticket for 16:25. Print or simulate scanning its code twice. A local visitor profile selected as ticket holder can see its pass in My profile.
4. Set Fort Ramparts to Red in Coastal alerts. Inspect the affected ticket numbers and suspended events. Lowering the level still requires an officer to resume each event.
5. Use Demo controls to send a sample SOS. Acknowledge it, dispatch a sample team and close the incident. Reset demo clears shared operational records and enquiries. Saved visitor lists and profiles are separate.
6. The editor role can submit changes, handle enquiries and issue tickets. An administrator reviews proposals in the directory. All permissions are simulated. No real login, tracking, alerts, payment or email delivery.

The shared catalogue lives in gallepulse.catalog.v1. Catalogue writes run under a Web Lock and carry a generation, revision and action ID. BroadcastChannel and storage events notify other windows. Returning to a tab also checks for newer data. A local save and an acknowledgement from a rendered visitor tab have different confirmations. Acknowledgements require BroadcastChannel. Without Web Locks, the catalogue runs as a single-window memory preview. Use the same scheme, hostname, port and browser profile for the connected demonstration. A separate Cloudflare origin or device has independent storage. Use fictional input only. The location sources and accuracy limits are documented in [map sources](public/map-sources.md). The embedded map is local. External Google Maps links require connectivity.

For the integrated browser test, run node tests/admin.mjs with the dev server active. The script creates isolated sample data and does not change the presenter’s browser profile.

## Council office shortcuts and verification

- Press Ctrl+K or Command+K to find a listing or view. Enter selects the first match. Escape closes a panel. The bell opens outstanding work.
- Try Operations map, the calendar under Events, and the date and officer filters in Reports & log. Visitor percentages are illustrative. Staff activity and the CSV use the selected log rows.
- For a rescue rehearsal, use a second admin window in the same profile. Leave the first window editing a place. In the second window open Demo controls and simulate an SOS. Handle the alert inside the first editor. The edit remains in place.
- Reset demo closes outstanding edits and restores shared sample records. Clear visitor profiles & trips is a separate destructive control. Use only fictional data. In local mode file uploads are temporary previews. The shared catalogue saves uploads in the office library.
- With the dev server on port 5176, run each of the following from the project folder. Build first for the offline check. Chrome runs in isolated test contexts.

```sh
npm run lint
npm run build
node tests/admin.mjs
node tests/council.mjs
node tests/officePlus.mjs
node tests/officeSync.mjs
node tests/visitor.mjs
```

## Credits and review

- Project brief and GUI guidelines supplied by the team. Planning, code and tests assisted by OpenAI Codex. Record usage and actual team review in the course report.
- Wikimedia Commons photography. See the in-app About & credits panel and src/photos.json for all 22 photographers, sources and individual Creative Commons licences. Keep credits with every copy. Images are scaled Commons JPEGs, cropped for display by CSS. Hotel and restaurant scenes are representative. The lighthouse mark is a custom SVG.
- Inter, Plus Jakarta Sans and Instrument Serif from Fontsource (SIL Open Font License). Instrument Serif is the display typeface for the tourism headings. Icons by Lucide (ISC).
- React, Zustand, Vite, Tailwind CSS and tooling are listed in package.json. Check installed licences in node_modules. No external asset requests at runtime.

## Appearance

The moon or sun control switches between light and dark. The first visit uses the device colour preference. The browser remembers a manual selection in gallepulse.theme. Reduced motion disables autoplay and animated transitions on initial load. The offline test suite checks theme switching, refresh persistence, featured stories and responsive layouts.

## Website review

See [WEBSITE_AUDIT.md](WEBSITE_AUDIT.md) for the requirements, Figma frames, visual references and outstanding integration checks. After building, run node tests/review.mjs to regenerate the responsive café walkthrough in review/. The sample catalogue includes fictional listings and example.com contacts.

## Motion and film credits

The opening uses [Thilina Alagiyawanna’s Galle Lighthouse photo](https://www.pexels.com/photo/a-lighthouse-with-palm-trees-in-the-background-27669307/) for the opening frame after the 3D introduction. Scroll to approach the lantern and reveal Explore. Reverse scroll to back out. The hero does not autoplay or advance scenes on a timer. The lighthouse is the only hero scene. The closing beach reveals its links as the visitor scrolls. Surf audio fades in automatically when browser playback permissions allow. Reduced motion skips the pinned approach. Run node tests/approach.mjs on the local server and node tests/motion.mjs after building.

Additional photographic textures come from [the ramparts](https://www.pexels.com/photo/scenic-view-of-galle-lighthouse-in-sri-lanka-32574367/), [the tower base](https://www.pexels.com/photo/galle-lighthouse-surrounded-by-palm-trees-32767532/) and [the lantern room exterior](https://www.pexels.com/photo/galle-lighthouse-iconic-landmark-in-sri-lanka-38143955/). The footer uses silent looping excerpts of [daylight surf](https://www.pexels.com/video/sea-waves-rushing-to-the-shore-1893746/) and [moonlit surf](https://www.pexels.com/video/full-moon-over-sea-shore-12178173/). Both are atmospheric beach footage with no claim of a Galle location. These assets use the [Pexels license](https://www.pexels.com/license/).

A Three.js camera climbs around a reconstructed lighthouse and crosses the gallery into the lantern room. The tower uses the study and night photographs as textures. The panorama combines Galle views 36 and 91 with sky from 11. The viewpoint, interior, dusk lighting and beacon are simulated. Dark mode advances from coral dusk to night with scroll position. Without WebGL the approach uses the original photograph.

An optional video replaces the interactive lighting and model. No licensed lighthouse orbit is bundled. To use a licensed orbit, place the silent H.264 clip in public/galle-orbit.mp4 and restart Vite or rebuild. For smoother reverse seeking, export with frequent keyframes. Choose a shot with the lantern aligned near the centre at the end and check both phone and desktop crops. Include the applicable credit and distribution licence before sharing the build.

Films and their cover frames are bundled locally under the [Pexels license](https://www.pexels.com/license/). The clips are silent, resized and cropped for responsive presentation.

- sunset.mp4 — [Eleonora Grigoryan, tropical sunset](https://www.pexels.com/video/stunning-tropical-sunset-over-ocean-waves-29299175/). Atmospheric footage. The location is unverified for Galle.
- coast.mp4 — [Atlantic Ambience, Sri Lankan coast](https://www.pexels.com/video/tropical-beach-and-waves-in-sea-at-sunset-sri-lanka-12597385/). Regional footage for the beach suggestion.
- fort.mp4 — [Eslam Mohammed Abdelmaksoud, Galle Fort drone view](https://www.pexels.com/video/drone-aerial-view-of-galle-fort-sri-lanka-32614257/). Also available in the editorial feature.


## Three.js preview

Run `npm run dev -- --port 5176` and open [the local website](http://127.0.0.1:5176/web). Refresh the home page to replay the introduction. Select Skip intro or press Escape to move directly to the site. The progress line is a timed animation while the first cover and fonts load. It does not measure downloaded bytes.

The water surface in src/water.js uses a displaced mesh, calculated surface normals and a GLSL reflection shader. The surface is created only after the intro finishes. Move or tap on the film to create a wake. Rendering stops when the ripples settle. The HTTP preview supports video refraction. The file preview uses highlights only. The lighthouse fill uses a 2D canvas independently of WebGL2. Reduced motion skips it entirely.

Run `node tests/tide.mjs` while the server is running for desktop and simulated phone checks. Pass a different preview URL as the first argument when using a different port. Three.js is distributed under the [MIT license](public/three-LICENSE.txt). Keep the license with the build.

## Spatial cards

On the home page scroll to Explore Galle. Click a category name, use the arrows, swipe, drag or scroll horizontally to change cards. Open the front card to browse its listings. Opening a photo card sends the camera through a lit corridor into the selected category or gallery. The same corridor connects the lantern and the spiral deck. The existing grid, URLs, save buttons and keyboard navigation remain available.

The shared Three.js perspective camera in src/depth.js uses an approximate relief mesh for each photograph. These are original effects based on the project photos. The depth is an artistic approximation. For the strongest parallax use the local HTTP preview with a mouse and WebGL2. The four main deck photos are also embedded in the file preview for WebGL sampling. Other local photos use CSS perspective. Touch interaction supports both card movement and ripple effects. Reduced motion skips the moving camera and transitions.

Run node tests/depth.mjs while the dev server is on port 5176, or supply the local /web URL as an argument. The test checks label bounds, the shared canvas, category navigation, favourites and detail opening. See review/cards-1350.jpg and review/cards-390.jpg.


The navigation stays visible while scrolling. The Fort film under Editor’s picks loops silently while visible. Reduced motion starts with static frames. The [Concept Space Architects](https://concept-space-architects.appex-property-developers.workers.dev/) reference informed the spatial layout and ripple interaction. The shader and travel interface use the project’s assets and original implementation.

Run `node tests/swipe.mjs` against the dev server for Chrome touch emulation, mouse dragging, keyboard activation and sticky navigation. The optional first argument can also be a local file URL. `node tests/depth.mjs` includes a silent autoplay and controls check.

## Lighthouse sketch and fort aerial

The Three.js loader uses the same tower geometry and photo shaders as the spiral flight. A luminous wave fills the wireframe as the camera moves around it. The readout follows animation time, independent of network bytes. Skip intro and Escape go directly to the site. Without WebGL the logo and progress bar remain visible.

The footer reveals beach footage and links as the visitor scrolls. Run `node tests/surf.mjs` to check the beach transition.

Local favourites uses three concentric photographic layers with staggered rotations and crossfades. What’s on in Galle uses a feathered aperture and independent foreground and background motion. Both respond to forward and reverse scrolling. Run `node tests/compass.mjs` to check both sections. Reduced motion removes the pinned scrolling and rotation. Select a thumbnail, use the previous and next arrows, press the arrow keys while focused in the selector or swipe horizontally. Save applies to the current place. The title and View details open its listing. Run `node tests/favourites.mjs` to check selection, saving, the gallery and footer navigation.

Fort aerial plays a silent, cropped excerpt of [Eslam Mohammed Abdelmaksoud's Galle Fort aerial](https://www.pexels.com/video/aerial-view-of-historic-galle-fort-sri-lanka-32614264/) under the Pexels licence. The tower in that film is the clock tower.

Run `node tests/voyage.mjs` to check the intro, film controls, photo, footer and phone layouts in Chrome emulation.

## Scroll and rotation

The four Explore cards share a helical path around a Three.js staircase with 104 steps and a field of particles. Vertical scrolling advances the staircase when the panel fits. Dragging, arrow keys and category buttons also change the active card. Run `node tests/stair.mjs` against the offline build to verify forward and reverse scrolling. Scroll down or up through the three Editor’s Picks. Horizontal swipes and numbered buttons also select stories. The panel stays in the normal page flow on short screens and with reduced motion, where the buttons and horizontal swipes remain available.

Run `node tests/orbit.mjs` against the development server on port 5176 for scrolling, reversal and reduced motion. Run `node tests/rotation.mjs` after building to verify the offline spiral and rotation across the last and first cards.

## Navigation transitions

Photo cards expand their image into the destination. Page links, history navigation and Back to top use a short version of the 3D lighthouse loader. Escape completes a pending loader transition. Filters update directly. Reduced motion bypasses both effects. Run `node tests/transit.mjs` to check both themes.

Run `node tests/passage.mjs` with Vite running on port 5176 or pass the local offline file URL. The test checks the intro, deck, route change, browser Back and return to the top. Screenshots use the review/passage- prefix.

## Editorial motion

The opening water rises inside the lighthouse. The three editorial panels use perspective on the image and caption. The gallery keeps both photos mounted and supports swiping, keyboard arrows and buttons. The theme switch expands from the icon and crossfades the lighthouse photos while preserving the pause setting. Reduced motion skips the animated transitions.

[Lusion’s Featured Work](https://lusion.co/) informed the large paired home photographs, compact captions, title arrows and image reveals. Directory results keep a denser layout. The category staircase is independent.

Run `node tests/cinema.mjs` against the dev server on port 5176 or pass the offline URL to check both lighthouse photos and silent aerial playback, card navigation and both gallery directions. Run `node tests/orbit.mjs` to check the three editorial stories.


## Production bundles

The web build caches geometry and WebGL separately and loads the council office and Leaflet map on demand. The initial download includes the main script and both 3D chunks. The offline build inlines a separate single-module build so that opening GallePulse.html directly still works without a server.
