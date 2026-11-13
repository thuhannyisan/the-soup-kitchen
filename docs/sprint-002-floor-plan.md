# Sprint 002 continuation — Reference floor plan

This increment implements the supplied top-down drawing inside the ongoing restaurant. It is not another sprint or a disconnected demo. Changes are isolated on `feature/sprint-002-floor-plan` for pull-request review. GitHub's merged baseline was reviewed at `5cb834d` (PR #2).

## Translation decisions

The plan uses 26×14 layout units, preserving the reference's broad rectangular proportions. These are planning coordinates, not asserted real-world measurements. `x` moves right and `y` moves down on the overhead plan. `IsoGeometry.ts` supplies one projection into the existing oblique view and its inverse.

| Reference area | Implemented placement |
| --- | --- |
| Upper-left kitchen | Refrigerator, sink, range, hood and rear preparation/storage along the back/left boundaries |
| L-shaped separation | Long serving counter with four stools; raised return beside the kitchen with an open side passage |
| Upper-center entrance | Gap and open door leaf in the north boundary, between the kitchen and booths |
| Upper-right booths | Three tables with opposing long benches |
| Center-right communal table | One long rectangular table, four chairs on each long side and one at each end |
| Lower regular dining | Four square tables across the lower section, each with four chairs |
| Right-side feature | Simple heater body and chimney placeholder; no mechanics |
| Windows | Three behind booths, three on each side boundary and six along the lower cutaway edge |

The reference's 36 planned places are represented by 4 stools, 6 booth seat slots (one per bench), 10 communal chairs and 16 regular chairs. Bench seat slots are planning anchors; no customer capacity or seating behavior is implemented.

Near walls use a low cutaway so their windows and room boundaries remain readable without hiding the lower tables. The two rear walls retain height. The entire floor remains one surface and one scene.

## Architecture and files

| File | Responsibility/change |
| --- | --- |
| `src/RestaurantLayout.ts` | Central room dimensions, functional zones, window/door positions, furniture footprints and heights, seat/approach slots, work anchors and walkability predicate |
| `src/IsoGeometry.ts` | Plan/world projection and inverse |
| `src/Restaurant.ts` | Draws placeholders from layout data; caches static geometry where supported; optional footprint/aisle overlay |
| `src/worldTypes.ts` | Shared point/bounds types; removes the superseded small-room prop type |
| `src/geometry.js` | Existing ingredient picking now reads the plan's ingredient positions and relocated pot transform |
| `src/KitchenScene.ts` | Integrates the new floor, transforms existing pot effects onto the range, keeps held ingredients in world space; cooking logic retained |
| `src/WorldCamera.ts` | Reads kitchen framing from the central layout instead of fixed old coordinates |
| `src/main.ts`, `index.html` | Geometry overlay toggle and planned-seat count |
| `src/style.css` | Keeps the canvas out of container flow so responsive aspect ratio can shrink correctly; 44px zoom buttons |
| `build.mjs` | Adds the new typed modules to the standalone build |
| `tests/layout.test.mjs` | Seating groups/counts, bounds, pairwise solid overlap, cleared route connectivity and projection tests |
| Existing camera/renderer/simmer tests | Updated to use shared world positions; preserves cooking and gesture regression coverage |

The earlier baked `public/assets/kitchen.svg` and its generator remain as provenance. That old floor is no longer loaded or drawn; it cannot be scaled to match a different plan while preserving fixture positions. The existing pot and ingredient SVGs, cooking state, simmer model, input routing and camera architecture are retained. This is a spatial renderer/data update, not a framework change.

## Navigation preparation

Furniture has a plan-space width/depth footprint and `solid` flag. Mounted hood geometry is non-solid. `isWalkable` checks solid footprints expanded by a configurable actor radius (currently .28 layout units) and the interior floor limits. Seat approaches and kitchen work anchors are explicit data.

Tests flood a .15-unit grid from the entrance and verify all 36 seat approaches and all workstation anchors are reachable. This is a conservative prototype geometry check, not a production navigation mesh or a building-code clearance claim. No character movement, customer AI or serving system is added. Solid footprints are disjoint and inside the room; projected visual overlap is naturally possible in isometric views.

Use **Show layout geometry** to inspect zones, solid footprints, the main aisle and approach points. The overlay uses the same projection and camera as the scene.

## Running and verification

Node.js 24+, with no package install required:

```sh
npm run dev
```

Open http://localhost:5173, or run `npm run build` and open `Kitchen-001.html` offline. The current interactive QA preview used port 5174.

```sh
npm test
```

- Build passed; all **20 automated tests passed**; `git diff --check` passed.
- No lint or static type-check script/compiler is configured or available in this repository. Build-time Node type stripping checks parsing; it is not a TypeScript static check. New layout and projection modules use TypeScript; existing JavaScript cooking modules remain unchanged.
- Actual browser inspection verified the supplied relative arrangement in the whole-room overview and the kitchen preset.
- Direct mouse drag from the counter into the relocated pot increased additions; accessible Add to pot, heat, stir and reset worked.
- Floor pan, mouse-wheel zoom, whole-room/kitchen presets and the geometry overlay were exercised.
- Responsive viewports 390×844, 320×740 and 844×390 were checked. Content width matched viewport width. Ingredient controls were roughly 63×82px at 390px; cooking controls were 54px high; zoom controls are at least 44×44px.
- Fixed an observed resize issue where the canvas's intrinsic height prevented the scene container from shrinking after a viewport change.
- Browser console showed no warnings or errors during these checks.
- Physical phone touch/pinch, hardware frame rate, a full customer navigation system and static TypeScript checking remain unverified/unimplemented. Automated pointer/pinch regression tests pass.

## Review and Git

Use this feature branch because the increment replaces the provisional map's spatial data across several files. Commit and publish the branch for review, then merge only after reviewing the pull request and playable layout.

Suggested commit message:

```text
feat: implement the reference restaurant floor plan
```

No recipe rules, economy, progression, authentication, cloud saves or additional environments are added. This increment ends within Sprint 002.
