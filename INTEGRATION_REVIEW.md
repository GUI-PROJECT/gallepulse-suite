# GallePulse website and Council desktop review

**Verdict** Both clients are ready for the next integration milestone. Address the phone map controls before assessment. A working demo alone does not establish final rubric compliance.

## Scope and decisions

The lecturer's Galle Fort & Galle City App Project Plan takes priority. The review also used EC3404_Project_Guideline_Galle_Port_Tourism.pdf, CLAUDE.md, project_brief.md, GallePulse_PRD_v3.md (v4.1) and work_split.md. The previous combined review remains at commit d9e7149.

| Requirement | Evidence and remaining work |
| --- | --- |
| Responsive tourist site | The tested routes exceed the six-page minimum. Search, categories, listings, details, map, events, visitor profile, saved trips, Ask Galle and contact flows were exercised. A responsive browser layout still leaves the separate tourist mobile deliverable to demonstrate. |
| Municipal desktop | Electron covers staff sign-in, dashboard, listing and restaurant editing, location links, reviews, event approval and scheduling, ticket check-in, messages, alerts and publication. Role selection is simulated. Demonstrate a staff edit reaching a visitor. |
| GUI-first delivery | Retain the database-free rehearsal. Hosted sync and persistent photos extend the original preview-only scope at the team's request. The lecturer's flexible GUI direction informed the React and Electron choice. Confirm how the written guideline's .NET and submission instructions will be marked before hand-in. |
| Team and assessment | Align the two-lead work split with the lecturer's individual ownership expectations. Record actual contributions by all four members, design iterations and weekly reviews. Prepare the Figma evidence, report within 15 pages and video within five minutes. |

## Verification

- Web and admin lint and production builds passed. Web regression coverage included 360, 768 and 1280 px layouts, ten routes and both themes. Selected motion and narrow-screen runs ranged from 320 to 1440 px. Checks included lighthouse approach, forward and reverse spiral, card entry, circular favourites, swipes, keyboard navigation, sticky header, footer reveal, theme persistence and offline reload.
- All 16 staff views were exercised in both themes. Checks included chart interaction, drag and pause, reduced motion, touch and WebGL fallback, keyboard focus, interrupted drafts, undo, duplicate actions, event conflicts, review handling, export, tickets, suspension and SOS. The installed Windows shell and a fresh unpacked Electron build were tested separately, including publish, reload and enquiry reply.
- Local SQLite tests covered draft privacy, publication across profiles, stale writes, receipts, ticket issue and check-in, inbox replies, coastal updates and JPEG/PNG storage with deduplication.
- An isolated local Cloudflare Worker ran with a temporary Electron profile and independent Chrome and mobile-sized Edge sessions. Tests covered invalid images, unauthorized access, private draft URLs, multiple uploads, restart recovery, publication, image decoding, gallery navigation, reload, removal, reconnect, enquiry privacy and sign-out. Both visitors saw the update in 757 ms in one local run. This is not a production latency guarantee. Removed images remained in the staff library.
- After deployment the installed Windows client and a 360 px Chrome session read the same hosted revision (9). Staff could see two library items. The visitor response excluded private records and anonymous library access returned 401. These hosted checks were read-only. No public listing was edited to measure propagation.
- Mobile checks used browser emulation. Physical phones, continuous frame timing, subjective audio quality, full contrast and screen-reader coverage remain unverified. The tests sampled current interactions and animation paths. They do not establish that every frame or possible input combination works.

## Recommended order

1. **Phone accessibility.** At 360 × 780 the map zoom controls measured 30 × 30 CSS pixels and pins 38 × 38. Increase hit areas to at least 44 × 44 per guideline page 6. Check crowded pins and attribution links, keyboard focus, zoom, 4.5 to 1 normal-text contrast and reduced motion. Test on a slower phone with WebGL enabled and disabled.
2. **Data and pilot readiness.** Verify landmark pins and external destinations individually, especially Lloyd Tower and illustrative area records. Use fictional records only. Before real deployment replace the shared staff key and simulated roles with individual authorization, define backup and image deletion policies, test recovery and enforce upload and request limits. The library retains optimized images after removal from listings. Monitor snapshot size and enquiry limits. Add cross-repository schema checks for catalogue changes.
3. **Assessment evidence.** Observe at least three outside testers completing tasks T4, T5, T6 and T9 without guidance. Measure the team's 90% task success and SUS 75 goals. Connect the mobile ticket, sea alert and SOS story to the council demo, then the bonus watch and presenter flow. These deliverables were outside this two-client audit.
4. **Optional expansion.** Defer the PRD's lower-priority checkout and QR receipt, named itineraries, tides hub, language expansion, souvenir cart and offline guide simulation until core assessment evidence is complete.

See [build and test instructions](README.md). The public suite contains shared services and deployment on main. Earlier combined source and published Windows downloads remain accessible in its history and releases. Private client repositories control access to future source changes only.
