# Sprint 002 continuation — Expanding the Restaurant

This completes a rough spatial foundation within Sprint 002. It extends the Living Kitchen implementation, which has now been merged into GitHub `main`. Work is isolated on `feature/sprint-002-restaurant`; the local baseline and GitHub baseline have identical source content but different commit histories from the earlier browser uploads.

## Layout and scale

One continuous floor expands toward the front/right of the original kitchen. The same exterior wall extends around the dining side, with an entrance near the far end. There is no partition, scene switch, loading screen or teleport between kitchen and dining.

- Two provisional two-seat tables and four chairs.
- A waiting bench along the outer wall.
- A pickup counter at the kitchen/dining boundary.
- An open passage beside the counter; an entrance-to-counter aisle is left between the seating groups.
- Simple flooring and a cutaway perimeter to make the connected space readable.

Kitchen props, pot and ingredients retain their Sprint 002 world coordinates and scale. The background SVG grows from 1200×690 to 1660×1020 world units. The full floor is one quadrilateral, not two independent room panels. Furniture remains deliberately provisional.

`restaurantLayout` exposes entrance, pickup, kitchen passage, floor and aisle positions. These are spatial planning data for future systems, **not a collision map, navmesh, customer movement or serving implementation**. Tests check that prop centers and aisle points lie inside the floor polygon; actual clearance and visual proportions require manual review.

## Camera and controls

- Desktop starts in the full restaurant overview. Portrait starts near the kitchen so ingredients remain readable.
- Drag empty floor with mouse, pen or one finger to pan. Scroll on the scene or pinch with two fingers starting on empty floor to zoom.
- Whole restaurant fits the map. Kitchen moves the same camera back to cooking. Both animate smoothly unless reduced motion is enabled.
- + and − buttons also zoom. With the canvas focused, arrows pan, +/− zoom, and 0 fits the restaurant.
- Ingredient gestures take priority over camera movement. A second touch cannot steal a held ingredient. A floor pan can become a pinch; finishing the pinch never adds food.
- All picking/drop coordinates are transformed through the camera currently used for rendering. Pointer coordinates are independent of device pixel ratio.
- Selecting from the accessible ingredient buttons or using Add to pot brings the kitchen into view if it is offscreen or too small. Cooking reset preserves the view.

Camera limits clamp pan and zoom around the complete restaurant bounds. Resize preserves a free camera's center or reframes its chosen overview/kitchen view. There are no extra environments or camera modes that load another scene.

## Files and architecture

| File | Change |
| --- | --- |
| `src/WorldCamera.ts` | New typed bounded camera, world/screen conversions, anchored zoom and smooth framing |
| `src/Restaurant.ts` | New typed layout anchors and provisional dining furniture renderer |
| `src/worldTypes.ts` | Small point, bounds and prop types shared by the new modules |
| `src/KitchenScene.ts` | Integrates the dining renderer and shared camera; routes pan/pinch/wheel/key input; cooking effects retained |
| `src/geometry.js` | Removes the old fixed camera helper; ingredient hit regions retained |
| `src/main.ts` | Wires accessible camera buttons and brings offscreen cooking into view |
| `src/style.css`, `index.html` | Camera controls, help text and responsive viewport |
| `create-art.mjs`, `public/assets/kitchen.svg` | Extends the existing floor/wall and adds a provisional entrance |
| `build.mjs` | Includes the new modules in the offline build |
| `tests/camera.test.mjs` | Camera limits, full-map fit, anchored zoom and floor/layout assertions |
| `tests/renderer.test.mjs` | Adds pan/pinch and cooking-after-camera-movement regression coverage |
| `README.md`, this file | Updated controls, scope and verification |

TypeScript is added at the new camera/layout boundary. Existing JavaScript state, simmer and ingredient geometry remain in place. No framework migration or package dependency is introduced. Node's type stripping validates parseability and emits runnable JavaScript; it is **not static type-checking**.

## Run and verification

Node 24+, no installation required:

```sh
npm run dev
```

Open http://localhost:5173. Or run `npm run build` and open `Kitchen-001.html`. The generated filename is retained for compatibility.

```sh
npm test
```

Build and all **16 automated tests passed**. The tests include the earlier cooking checks, whole-map fit at desktop/portrait/landscape sizes, camera clamping, cursor-anchored zoom, smooth overview return, layout centers inside the shared floor, pan/pinch without cooking, picking after camera movement, in-flight reset, and standalone packaging. Canvas calls are mocked.

Actual browser QA was attempted for this continuation, but http://localhost:5173 timed out in the available browser environment. Browser appearance, frame rate, full gesture ergonomics and physical-phone behavior therefore remain unverified.

Manual review before merging:

1. Inspect the whole map: connected floor, entrance, both seating groups, pickup counter and passage.
2. Pan and zoom to each area; repeatedly zoom out and move to extremes without losing the room.
3. Pick every ingredient and drop into the pot after panning/zooming. Confirm heat, spoon, splash and reset still work.
4. On a phone, try one-finger pan, two-finger pinch, tap-to-add and camera buttons; rotate the phone.
5. Review aisle clearance and table proportions. Leave advanced mechanics and decorative polishing for later decisions.

No customer AI, orders, movement, economy, progression, multiplayer, authentication or backend is added. No subsequent sprint is started.
