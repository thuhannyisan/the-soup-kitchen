# Bowls at individual chairs

Each of the 36 seating places has capacity one and one `SERVING_SPOTS` entry. Its stable ID is the chair/bench seat ID. The spot lies just inside that seat's facing table edge; its height comes from that table. Rendering, accessible buttons and canvas hit-testing share the same position. The four counter places belong to the lower customer counter; the five finishing bowls remain on the kitchen worktop.

| Seat numbers | Seat IDs | Surface |
| --- | --- | --- |
| 1–4 | `counter-chair-1` through `counter-chair-4` | Customer counter |
| 5–10 | `booth-1-left/right` through `booth-3-left/right` | Three booth tables |
| 11–18 | `communal-n-1`, `communal-s-1`, then pairs 2–4 | Communal table, long sides |
| 19–20 | `communal-west`, `communal-east` | Communal table, ends |
| 21–36 | `regular-1-n/s/w/e` through `regular-4-n/s/w/e` | Four regular tables |

The mapping numbers above are internal references. No seat numbers, place-setting circles or mouse-hover rings are drawn in the restaurant. Only real placed bowls appear on these surfaces. Keyboard focus remains visible for accessibility.

## Playing

1. Scoop from a pot with the equipped wall ladle and pour into a finishing bowl. Add any finishing ingredients, then put the ingredient/tool down.
2. Tap the filled finishing bowl to carry it. Its soup moves into `workspace.carriedBowl`; its reserved prep position shows an outline instead of a duplicate bowl.
3. Walk beside a chair, or tap the table space directly in front of the chair to walk to its accessible side. Tap again on arrival to place the carried bowl. At distant camera zoom, an additional tap first zooms closer, following the existing equipment behavior.
4. A placed bowl stays on that exact spot. Attempts to add/replace a bowl fail without changing the original bowl, the next carried bowl or the served count. Other chairs at the same table stay available. Served soup and serving history use independent snapshots.
5. Carry a mistaken bowl to the metal trash can beside the sink and tap it to discard. Only that bowl is discarded. Its finishing station becomes available for a new bowl. Discarding does not increment bowls served.

Put down/Escape returns a carried bowl and its original soup to its reserved finishing station. Ingredients, bins and utensils cannot silently replace a held bowl. The sink retains its earlier rinse behavior. Bowl dragging does not deliver across the room; the player must carry it. Buttons remain keyboard accessible and follow pan, zoom and resize.

## Verification and limits

The build and 81 automated checks pass, including all 36 seat mappings, a walking player carrying bowls to every seat, exact hit targets, occupied/unknown/repeated placement, snapshot isolation, reserved-station return, hand replacement guards, trash proximity and independent discard, renderer ownership, cancellation and input regression checks. The full `npm test` run also attempts the existing preview HTTP integration test, which is blocked in this execution environment by loopback `EACCES`. To run the checks that do not require loopback access:

```sh
npm run build
node --test --test-skip-pattern="preview serves" tests/*.test.mjs
```

The in-app browser could not connect to the local preview, so interactive visual and physical-touch verification remain pending. No screenshots are claimed as verified.

Planned customer rule: once customers are implemented, serving will require a customer occupying that exact seat (`customerId`), as well as no bowl already placed. This restriction is deferred until that system exists; seats remain usable for prototype testing now.

Customer arrival, eating and table clearing are not simulated yet. `diningSpots` has one customer field per seat for later assignment; this increment does not spawn customers. Placed bowls cannot be picked up, garnished, rinsed or replaced. They remain until refresh resets this unsaved prototype, even after their serving record leaves the eight-entry history. Supplies remain unlimited.
