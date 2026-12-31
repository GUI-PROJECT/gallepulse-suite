# GallePulse council office review

## Follow-up review of the updated build

The lecturer's project plan on pages 1–3 takes priority. The dashboard, restaurant and location forms, event management and ticket counter are implemented. The separate React prototype still works without a backend. The additional local server is an optional extension requested after the initial review. The EC3404 written guideline supplies the compatible staff workflow, accessibility and coursework checks. This review also uses the v4.1 PRD, project brief, CLAUDE.md and work split. Earlier observations below are retained as the pre-change baseline.

### What changed and what was verified

| Area | Current assessment |
|---|---|
| ADM-01 to ADM-04 | Dashboard drill-downs, quick actions, command search, operations map, structured listing fields, price and rating filters, cover management, delete and timed undo implemented. Draft, publication, map, hide, delete, undo and keyboard return passed in Chrome. Area-only coordinates remain explicitly approximate. |
| ADM-05 to ADM-07 | Calendar, venue conflict rejection, issuing, capacity checks, QR preview, check-in and repeat rejection exercised. The connected test also issued a visitor pass to a different browser profile and saw it change to used. |
| ADM-08 and ADM-09 | Coastal red-level suspension, SOS acknowledgements, dispatch and resolution tested. An unfinished listing remained intact during an embedded rescue workflow. Rescue is simulated. |
| ADM-10 to ADM-13 | Offer conflicts, live offer visibility, activity filtering, interactive chart and CSV export covered. Visitor percentages are sample figures. The simulated offer previews still require separate mobile and watch integration. |
| ADM-14 to ADM-17 | Editor proposal and administrator approval passed. Review changes affected public ratings. An enquiry from a separate profile reached the officer inbox and the reply appeared in the visitor profile in connected mode. The hosted office now stores uploads persistently. Local-only uploads remain temporary previews. |
| Shared state | Reset invalidated another window's editor and pending confirmation. Duplicate local actions were ignored. A stale server revision returned 409. Connected publication appeared within the one-second test window. |
| Motion | Tested all 16 staff destinations in light and dark desktop themes with Chrome. Checked drag rotation, pause, theme lighting, chart interaction and narrow-screen navigation. One chart initialization check timed out during concurrent testing. A subsequent full run passed. Reduced motion and blocked WebGL were tested together at 360 px with touch emulation. |

### Remaining checks before assessment

- Rehearse the same café and event publication on the actual presentation laptop. Test GPU startup and rapid chart switching on that hardware. The checks did not measure sustained frame rate or certify every keyboard path, colour pair, or phone.
- Check the separate mobile and watch implementations against the same operations. This review verified the admin and visitor website only. The two demo modes use independent datasets.
- Retain T4, T5, T6 and T9 usability evidence, photo credits and any required design submission. No production authentication or public backend is included. See README.md for launch instructions.

## Original review before improvements

### Basis and limits

The Galle Fort & Galle City App Project Plan, pages 1–3, takes priority. React in a desktop browser with fictional local records meets the lecturer's prototype direction. The EC3404 written guideline, especially pages 2–4, 6 and 9, adds compatible GUI, accessibility and evidence requirements. I compared project_brief.md, GallePulse_PRD_v3.md (v4.1), CLAUDE.md and work_split.md. PROGRESS.md and PROJECT_LOG.md are supporting tracking files.

Both tests/admin.mjs and tests/council.mjs passed in isolated Chrome sessions. Additional browser checks used the full local project, not the separately hosted web build. The review covered navigation across all 15 staff destinations at 1280 and 390 CSS pixels, light and dark themes across the runs, normal and reduced motion, plus selected end-to-end interactions. This is not a frame-rate benchmark or an exhaustive matrix of every input, theme and device. No customer data, real notifications or production accounts were used.

### Original desktop coverage

| ID | Evidence and remaining work |
|---|---|
| ADM-01 | Overview and drill-downs present. Category counts use public and suspended entries while the destination manager can include drafts and Locations includes beaches. Match filters or explain scope. |
| ADM-02 | Separate managers, name search, name sort, paging, category, max price and 4.8+ filters present. Provide more flexible rating thresholds and a clearly labelled price range. |
| ADM-03 | Café draft stayed private, publication appeared on the website, and hiding removed it. Map picker, field validation and preview present. Make required per-category details explicit. Stars and facilities share a free-text field. Contact is generated for the demo. |
| ADM-04 | Named deletion made the open detail unavailable. Undo restored it. Verify the full ten-second expiry boundary and invalidate undo on reset in every window. |
| ADM-05 | Venue conflict rejected and rescheduled event published to the open visitor site. Google Maps opened a separate tab with coordinates. Do not claim exact addresses for area pins or unverified locations. |
| ADM-06 | Issue, capacity rejection and event suspension tested. Pass number, sample visitor, quantity, window, QR and print control present. Inspect print output before presenting. |
| ADM-07 | Repeat check-in rejected. Typed and simulated checks share a validator. Rehearse expired, cancelled and exact time boundary cases. |
| ADM-08 | Red Ramparts setting suspended Rampart Walk and Flag Rock Jumpers and identified T-1002 and T-1001. Other office window reflected the risk. Verify expiry and manual resumption in visitor clients. Show a distinct risk icon alongside text and colour. |
| ADM-09 | Simulated SOS reached a second window including the open editor. Acknowledgement worked. The handler records the first administrator and omits the officer name from the queue. Show the actual acting officer. The modal warning has no direct action. Preserve drafts when switching to rescue. Rehearse audible alerts, dispatch, resolution and failure retry. |
| ADM-10 | Offer form and overlapping-zone check present. Connected phone and watch previews are outstanding in this build. |
| ADM-11 | Sample country and hour figures include readable percentages. Separate the two series visually. |
| ADM-12 | Local data notice present. Clarify retention and provide a separate way to clear remaining visitor data without confusing it with catalogue reset. |
| ADM-13 | History and CSV link present. Test exported values and include a record name or ID consistently. |
| ADM-14 | Fictional administrator and editor tested. Editor proposal stayed private until approval. Restricted navigation and publishing checked. Recheck pending edits during role changes. |
| ADM-15 | Bundled gallery plus temporary local uploads match the PRD. Rehearse removal and invalid files. Only bundled selections persist. |
| ADM-16 | Approving a pending Galle Lighthouse review changed its web rating from 5.0 (2) to 4.3 (3). Hiding restored 5.0 (2). Add a pending-first filter and paginate long lists. |
| ADM-17 | Website enquiry appeared in an already open inbox. Reply and handled-state filters present. Rehearse the full pending-to-handled flow. |

### Original priorities before fixes

1. In window A open Galle Lighthouse and edit its name. Reset demo in administrator window B. Window A kept its dialog and successfully published the pre-reset name to the visitor website. Add a reset generation checked inside every write, invalidate stale forms and undo, and deduplicate retries. The current catalogue uses localStorage events, optional Web Locks and listing revisions. The PRD also calls for BroadcastChannel, focus reconciliation and a clear single-window fallback. See src/data.js, src/Listing.jsx and src/Operations.jsx.
2. Close Add listing with Escape. Focus returned to body. Restore focus to the opener. At 1280 px overview edit arrows measured 17 × 44 and the coast action 20 × 44. Sign out measured 40 × 44. Enlarge hit areas to 44 × 44 without enlarging the glyphs. See src/Admin.jsx and src/admin.css.
3. On Reviews the browser counted 76 animations during entry and measured a transient 1287 px document at a 1280 px viewport. Settled width was correct. Animate the panel and changed badges only. The current 430 ms entry plus up to 200 ms stagger should be shortened for repeated navigation. Retain pointer tilt, reduced motion and the 340 ms sheet. A mobile navigation automation pass timed out during movement. Recheck real taps on a phone since the fallback sweep used programmatic selection.
4. Demonstrate with /admin and /web in the same browser profile, scheme, hostname and port. The hosted website, file preview and a separate phone are independent storage contexts. Verify /m and /watch after integration. Do not present simulated incoming alerts as device-originated. Record the one-second propagation target over repeated trials.
5. Before assessment, collect T4, T5, T6 and T9 evidence, plus the Figma dashboard and attraction flow if required for submission. Retain photo credits, test results, limitations and before/after examples. No grade is implied by this technical audit.
