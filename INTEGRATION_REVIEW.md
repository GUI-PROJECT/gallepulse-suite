# GallePulse integration review

## Windows 1.1 and shared hosting

The hosted site now uses one persistent catalogue, protected staff access and live updates. Tests from installed Electron to independent Chrome and Edge mobile emulation observed 1.78 and 1.64 seconds respectively in one run. Reconnect, reload, visitor enquiry handling, staff access restrictions and sign-out passed. The earlier browser isolation and reset observations below apply to the previous deployment only. See the README for current instructions.

## Hosted image update

Installed Electron saved two uploads in a private draft and reopened the draft after restarting. Direct public photo requests were denied before publication. Chrome and Edge in mobile emulation decoded the published images automatically. Navigation and reload passed. After restoring the original gallery, both uploaded copies remained available to staff and returned 404 to visitors. Offline mode still uses previews.

## Original review

This review covers the visitor website and council office at initial suite commit fc5d68e. It supersedes the earlier individual audits for integration and deployment.

## Scope and decision

The lecturer's Galle Fort & Galle City App Project Plan takes priority. The compatible parts of EC3404_Project_Guideline_Galle_Port_Tourism, project_brief.md, GallePulse_PRD_v3.md (v4.1), CLAUDE.md and work_split.md inform the checks below. The assessment can run as a database-free React GUI. Connected modes are optional. The scope here excludes the separate tourist mobile app and watch.

Proceed with the next client while keeping the local lecturer demo available. The core two-screen demonstration works. Avoid promising sub-second cloud updates or a completed four-client submission.

## Evidence by task

| Area | Observed coverage | Remaining verification |
| --- | --- | --- |
| Responsive discovery, WEB-01–03, 10–12 | Search, category and event browsing, filters, gallery, details, map, contact and return navigation. The split layout hides the list in map mode below 1024 px. Card focus and hover drive the map selection. | Check entrance-level location accuracy on site. See [map notes](public/map-sources.md). Keep unverified locations such as Lloyd Tower labelled. |
| Officer workflow, ADM-01–06, 14–17 | Dashboard, managers, draft and publication, event slots, issuing passes, roles, moderation and enquiries. Published edits reach the visitor view. | Demonstrate a new restaurant and attraction from scratch. The hosted office supports persistent uploads. Offline file previews are temporary. |
| Operations, ADM-07–13 | Check-in, coastal restrictions, simulated SOS, offers, analytics, governance and export screens. | Verify mobile and watch delivery with those clients when built. The seeded alerts and location previews simulate device events. |
| Website motion | Lighthouse approach, spiral, card entry, local favourites, touch and keyboard, sticky listing navigation and shore footer exercised across desktop and phone sizes. | Confirm perceived pacing, sound after user interaction and GPU load on physical phones. |
| Office motion | Sixteen office views in light and dark, interactive chart, scene rotation and pause, touch, reduced motion and WebGL fallback. | Check the presentation laptop with both windows visible, including after sleep or reconnect. |

WEB-04–09 are optional P3 work. Outstanding full flows include web checkout with receipt, the three named itineraries, the complete visitor information hub and sample tide table, five languages, shared souvenir cart and simulated offline guide download. Existing trip planning, ticket viewing and offline launchers cover portions of those ideas.

## Test record

- Passed lint, local build, cloud build and npm test. Chrome layout checks included 360, 768 and 1280 px, with additional phone tests down to 320 px. Browser emulation does not measure native Safari performance or guarantee frame rates.
- Visitor checks included visitor, approach, landingScroll, favourites, surf, transit and swipe in tests/. Transit and swipe passed on a clean server rerun after the build files changed during testing.
- officePlus and officeMotion exercised keyboard focus, shortcuts, alerts during editing, reset invalidation, duplicate actions, map, calendar, reviews, narrow navigation, export and print preview.
- server.mjs used an isolated local SQLite backend and separate browser profiles. Draft privacy, publication within one second, visitor acknowledgement, ticket issue and check-in, enquiry and reply, suspension and stale-write rejection passed.
- hosted.mjs used a fresh Chrome profile on the live Worker, a visitor tab in that profile and an independent browser context. Publication, reload persistence, isolation and reset passed three times. Publish click to visible heading took 5.39, 5.41 and 5.89 seconds. These timings include the network and rendering. They do not identify the bottleneck. The full local test suite was not repeated against the public URL.

## Next checks in priority order

1. Use the local connected build for timed demonstrations. For cloud performance, instrument the write, notification and catalogue fetch separately. Test recovery under slow and intermittent connections before relying on a remote presentation.
2. Confirm the remaining pins and run T4, T5, T6 and T9 with people unfamiliar with the UI. Record task success, usability scores and design evidence alongside the Figma prototype. Automated checks cannot establish the team's 90% unassisted or SUS 75 targets.
3. Agree on the mobile data contract before implementing shared tickets, alert expiry and SOS. A responsive website is only the visitor web deliverable. The hosted sandbox intentionally isolates browser profiles. Production use would require verified identities, server-enforced authorization and a separate data retention plan.

