# GallePulse visitor website review

28 December 2026 · React frontend · PRD v4.1

**Start ADM-03 next. Keep the website open for integration and team review.** A visitor can find a café, read its details, see its illustrative pin and go back to the filtered list. The lecturer’s complete officer-to-visitor demonstration still needs a common source of published data.

## Source checks

| Local source | Finding |
| --- | --- |
| [Lecturer summary](../Galle%20Fort%20%26%20Galle%20City%20App%20Project%20Plan.pdf), pp. 1–3 | Primary scope. Responsive visitor discovery works with seeded content. The officer publication demonstration remains open. The other device experiences are separate deliverables. |
| [EC3404 guideline](../EC3404_Project_Guideline_Galle_Port_Tourism.pdf), pp. 2–6 | Home, Hotels, Attractions, Food, listing detail and Contact exist. The site also has Events, Beaches, Explore and Map. Compatible GUI, design, usability and coursework checks apply. Follow the lecturer and the team's frontend-only clarification. No backend, .NET or C# required for this prototype. |
| [project_brief.md](../project_brief.md) | The site supports visitor discovery. Officer changes, cross-interface consistency and measured usability targets remain unverified. |
| [GallePulse_PRD_v3.md](../GallePulse_PRD_v3.md) | Version 4.1 defines the checks below. Sections 7.6 and 8 also require shared presentation and data. |
| [work_split.md](../work_split.md) | The first website check passed. Matheesha can start ADM-03. Nethmi supports enquiries and responsive testing. Lahiru and Avishka cover their assigned mobile and watch work. |
| [PROGRESS.md](../PROGRESS.md) | Keep completion boxes open until testing and peer review are confirmed. Shared foundation tasks still need integration. |
| [CLAUDE.md](../CLAUDE.md) | Use requirement IDs, local assets, credits and review evidence. Keep the GUI demonstrable offline. |
| [PROJECT_LOG.md](../PROJECT_LOG.md) | Record AI assistance, actual contributions and reviews separately. No peer sign-off inferred. |
| [README.md](README.md) | Build and offline walkthrough are reproducible in Chrome. File storage and local HTTP storage are separate. |

## Website acceptance

| ID | Verified or present | Remaining |
| --- | --- | --- |
| WEB-01 P0 | Sunset hero, combined search, featured categories, upcoming samples and coastal report | The clock is fixed at 16:10. Connect the shared demo clock, officer reports, event slots and published items. Search currently uses names, tags, areas and categories. Add the shared alias field. |
| WEB-02 P0 | Direct routes, responsive grid and summaries. The sample catalogue includes 10 food businesses and 6 stays. | Replace static records with shared published records. Test hiding, editing and publishing. Derive ratings from approved reviews and distances from the simulated location. Include the no-review case. |
| WEB-10 P0 | Detail, hours, fee or rate, facilities, food tags, sample email, gallery, illustrative map and filtered return | Verify coordinates, descriptions and images. Some photos illustrate the region or dish. The church uses a gate image, Lloyd Tower is provisional and some hotel images show Colombo. Do not market these as verified venue photographs. |
| WEB-03 P1 | List and map, grouped pins, focus and hover highlighting, smaller-screen toggle | Compare the shared map with the mobile implementation. The current diagram cannot provide directions. |
| WEB-11 P1 | Contact validates input and confirms a local save | Read pending records in Admin, test handling, and confirm success against the shared inbox. No email is sent. |
| WEB-12 P1 | Price, rating, category, dietary, opening status, reset and keyboard or touch gallery controls | Retest against shared time and data on real devices. |
| WEB-04 to WEB-09 P3 | The site already offers a custom trip plan and offline build | Checkout, three preset routes, complete visitor information, five languages, souvenir storefront and simulated download banner remain optional. |

## First desktop integration test

1. Run the website and admin on the same local origin. Keep the offline HTML for standalone review. Agree on the PRD section 8 record format before building a second catalogue.
2. In ADM-03 create a fictional café. A draft stays private. Publish it and find it in the open visitor tab by name and alias. Measure the team’s one-second target. Refresh, edit and hide the item and repeat.
3. Repeat with an event and a sample sea warning. Check the same simulated time and state on both screens.
4. Submit a fictional enquiry, locate exactly one pending record in Admin, mark it handled and reload. Check the visitor confirmation and storage failure path.

## Evidence and limits

Run npm run lint, npm run build, npm test and node tests/review.mjs inside GallePulse. Chrome automation covers ten routes at three widths, light and dark layouts, offline navigation, search, filters, saved places, trip order, gallery, map, local enquiry and theme persistence. The focused review checks keyboard activation, the café map, search retention and mobile menu focus. It uses browser viewports. Real-device and external participant tests remain open.

| Width | Home | Food | Café |
| --- | --- | --- | --- |
| 360 | [Home](review/home-360.jpg) | [List](review/food-360.jpg) | [Detail](review/cafe-360.jpg) |
| 768 | [Home](review/home-768.jpg) | [List](review/food-768.jpg) | [Detail](review/cafe-768.jpg) |
| 1280 | [Home](review/home-1280.jpg) | [List](review/food-1280.jpg) | [Detail](review/cafe-1280.jpg) |

The [desktop](https://www.figma.com/design/BFguoJnyo4359u1aUXiYY0?node-id=1-2) and [phone](https://www.figma.com/design/BFguoJnyo4359u1aUXiYY0?node-id=2-2) Figma frames document the revised opening screen. They were created during implementation. They cannot establish prior design approval. Complete the remaining flow designs and document actual review dates. Schedule the guideline’s external mobile testing with three participants before M3, check keyboard order, contrast, zoom and touch on devices, and retain peer feedback, Git history, AI disclosure and credits. No full accessibility or assessment sign-off is implied.

[Black Tomato](https://www.blacktomato.com/) and [Quixotic](https://webflow.com/templates/html/quixotic-website-template) informed the travel photography and discovery layouts. Original React and CSS implementation. The earlier Figma frames show the lighthouse photograph. The current React site uses a three-film hero with local cover frames. See README.md for credits and location limits and tests/motion.mjs for playback checks.
