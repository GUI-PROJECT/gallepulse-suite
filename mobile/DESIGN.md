# GallePulse mobile design

**Feeling:** a clear morning on the Fort ramparts: warm limestone, deep sea teal, one big true photo and a thin serif headline.

Taken from the Web's `theme.css`, `style.css` and `visitor.css`. Colour values live only in `src/theme/tokens.css`.

## Colour tokens
| Token | Use | Day | Night |
| --- | --- | --- | --- |
| `bg` / `surface` / `mist` | page / card / quiet fill | `#fbf8f2` `#fffefa` `#efece3` | `#0b1c21` `#142a30` `#21383b` |
| `ink` / `muted` | text / second text | `#163436` `#4f605e` | `#f5f1e7` `#bac8c9` |
| `line` / `edge` | divider / control border (3:1) | `#e4ded3` `#6d8280` | `#34454a` `#7f9799` |
| `primary` | main button, selected | `#0d3a40` | `#f6deb8` |
| `accent` | headline *italic*, active tab, focus | `#95500a` | `#ffdda4` |
| `lower` / `care` / `stop` | sea levels | green, gold, red | deep green, bronze, red |
| `sos`, `danger` | SOS and Red sea only | `#c01f2e` | `#c01f2e` |
| `panel`, `on-panel` | stands in for a missing photo | teal, gold | same |
| `scrim`, `plate`, `on-photo`, `gold` | words on a photo | dark teal, cream, gold | same |

- Text pairs are 4.5:1 or more, borders and focus 3:1 or more. `npm test` checks both palettes.
- The Web draws its logo and small icons in clay red. Here they are teal or ochre, so red always means danger.
- Errors that are not danger (a failed load, a wrong field) use `care`, never red.

## Type
- **Instrument Serif 400** for `h1` (2.75rem) and `h2` (1.875rem). One word may be *italic* in `accent`.
- **Plus Jakarta Sans 600-700** for the brand, card titles and tab names.
- **Inter 400-700** for everything else. Body 1rem, small 0.875rem, never below 0.75rem.
- Sizes in `rem`. Boxes grow with their text; never a fixed height around words.

## Shape and space
- Corners: photo 14, card 18, field 12, sheet 24, button and chip fully round.
- Space: 4, 8, 12, 16, 24, 32, 48. Screen side 16. Targets 44 or more, main button 52.
- Shadow: `card-shadow` is the Web's stacked paper edge. `lift-shadow` is only for sheets.

## Buttons
- **main** solid `primary`, one on each screen, low on the page. **quiet** `edge` outline. **sos** red.
- Busy keeps its width and says what is happening.

## Cards (only three)
- **Photo card:** photo first, inset 8 in a paper frame, type on a dark plate, title and facts below.
- **Paper card:** ticket or request. A torn dashed line splits the facts from the code or status.
- **Line row:** icon, words, value. A thin line between rows, no box.

## Status
Always colour + icon + words. Sea: waves "Lower risk", triangle "Take care", stop sign "Do not swim", clock "Update due" when the advice has ended. Ended advice keeps its colour and says what it was. Ended green turns grey.

## Photos
Real Galle places. The photo's own soft colour holds the space, then it fades in over 240 ms. Words sit on `scrim` or `plate`, never on the bare photo. Night dims photos a little, like the Web.

**No photo:** `panel` with fine sea lines and the category icon. Photos 65, 81 and 82 show Colombo and Tamil Nadu, so they are never used.

## Explore
- The top photo runs behind the header. While scrolling it shrinks into a strip with the brand, SOS and search.
- The sea line is always the same height. Red stays as a strip under the small header.
- Live changes update words in place. New things wait behind "Show new information", and notices lie over the page.

## Places
- The photo grows from its card and returns to it. Without View Transitions the page fades in.
- Guest stars are gold with a number. Hotel class is a building icon and the words "4-star hotel".
- "Illustrative photo" is on every photo that does not show that exact place.
- The main button sits in a bar at the bottom. At a Red beach the bar starts with "Do not swim".

## Map
- Our own drawing of OpenStreetMap data. Its colours are mixed from the tokens above in `tokens.css` (`map-sea`, `map-land`, `map-wall`). Fort walls are ochre, so the Fort is found first.
- Pins are 44: a teal circle with the category icon, a pale circle with a number for several. A beach is a pill with its sea icon and words, and never joins a number. The chosen pin grows by a quarter.
- Chips above, List and Locate below, the card near the thumb. The zoom buttons leave while a card is open.

## Events
- The next event is the photo card with the time in `display`. The rest are line rows with a large time.
- State under the name: ticket "18 places left", eye "Watching only", struck circle "Full", crossed calendar "Suspended" with its reason.

## Booking
- One sheet, three steps: Book, Check, Your ticket. Times are large rows; one that cannot be chosen is grey and says why.
- An unknown answer is a calm grey message with a turning icon, never an error. The form is locked until we know.
- The ticket slides out of a `primary` slot in 300 ms.

## Tickets
- Paper card with a low photo strip. The first ticket has the main button. Past tickets have no photo.
- The QR is `qr-ink` on `qr-paper` in both themes, 250 wide at 360, with 4 white squares on every side and nothing in them. The reference is under it in 2.5rem.
- A ticket that cannot be used has a faded code with the reason on top.

## Movement
160 ms for taps, 240 ms for pages and sheets, `cubic-bezier(.2,.7,.2,1)`. Forward comes from the right, back from the left, sheets from below. SOS and sea warnings do not move. The Day to Night fade is 1 second. Reduced motion removes all of it.
