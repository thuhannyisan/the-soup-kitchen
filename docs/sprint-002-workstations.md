# Sprint 002 continuation — kitchen workstations and ingredient storage

This increment extends the existing Canvas 2D/TypeScript restaurant. The dining furniture, 36 seating anchors, entrance, shared world and camera architecture remain intact. No framework migration or customer system is introduced.

## Implemented workflow

Pantry/fridge → direct ingredient selection or prep bin → Pot A/B → clay bowl 1–5 → completed-serving log.

- Two large pots share a widened range. Contents, heat, simmer, falling ingredients, splashes, stirring and reset are independent.
- Five numbered clay bowls occupy the staff-facing surface of the existing serving counter. They have independent soup snapshots and finishing additions. Complete serving records the bowl locally and frees it; clear discards only that bowl.
- Pantry and fridge are clickable physical fixtures, with equivalent keyboard/touch buttons. Inventory appears below the world in Gather & prepare, with ingredient names, SVG thumbnails and Close/Escape controls.
- Four open bins sit in a dedicated prep rack. Three starter bins contain onion, carrot and herbs; one starts empty. Select from a stocked bin or drag its contents to either pot. Stock/Replace/Clear buttons manage each bin explicitly.
- The sink, fridge and pantry are locally repositioned to keep the pantry accessible. The range is widened; no dining table or stool is removed. Entrance and kitchen access are labelled separately.

## Prototype rules

All supplies and ladled portions are unlimited. Bins are reusable shortcuts, not stock quantities. Every ingredient has exactly one source category: onion and room-temperature tomato in pantry; carrot, fresh mushroom and fresh herbs in fridge. These are prototype classifications, not a general food-storage simulation.

Fresh broth cannot be ladled until at least one ingredient is added. An occupied bowl cannot be overwritten. An empty bowl cannot be finished or served. Each bowl supports up to eight finishing additions. Ladling takes a copy of the soup's ingredients and heat setting; later cooking and resets cannot change the portion or completed log. Completing a serving does not claim that a customer was served. The last eight records are retained in memory; the latest three are displayed. Reload resets everything.

Pot taps select; they never add ingredients accidentally. Add ingredient or a deliberate drop adds food. Physical storage, bowl and bin targets own their pointer gesture, so they do not start camera pans. A second touch can pinch only during an empty-floor pan. DOM ingredient drags and canvas gestures exclude each other. Off-target and cancelled drops add nothing.

## Architecture and files

| File | Change |
| --- | --- |
| `src/KitchenWorkspace.ts` | New typed state/orchestration: pot instances, ingredient selection, storage, four bin assignments, portion snapshots, five bowls, validation and bounded serving log |
| `src/state.js` | Adds storage category metadata to the existing five ingredients; retains the original single-pot state class |
| `src/RestaurantLayout.ts` | Central workstation positions/counts, surface heights, per-pot transforms, bin/bowl approaches and local fixture adjustments |
| `src/geometry.js` | Shared pot and physical workstation hit tests; existing pointer ownership/drag threshold |
| `src/KitchenScene.ts` | Reuses existing pot animation per burner with separate effects; draws grounded bins and clay bowls; routes world interactions |
| `src/Simmer.js` | Shared broth-color helper for portion rendering |
| `src/Restaurant.ts` | Two burner rings and kitchen-access label; existing room cache retained |
| `src/main.ts`, `index.html`, `src/style.css` | Inventory, bin controls, pot selection, finishing workflow, inspection, serving log and responsive presentation |
| `build.mjs` | Includes the new state module in the dependency-free offline bundle |
| `tests/workspace.test.mjs` | Pot/portion isolation, invalid actions, reusable bowls, storage categories, intentional replacement and all world targets |
| Existing layout/renderer/simmer tests | Updated bin interactions; independent effects, reset, physical fixture ownership and all bin/bowl approach routes |
| `README.md` | Current running instructions and controls |

Counts are defined by the layout's `MAIN_POTS`, `FINISHING_STATIONS` and `BUFFER_SLOTS` arrays; the state and UI iterate those definitions. Plan coordinates, projected world coordinates and screen coordinates remain separate. No new asset downloads or dependencies are required.

## Running

Node.js 24 or newer; no installation step is needed.

```sh
npm run dev
```

Open http://localhost:5173. `npm run build` also creates `Kitchen-001.html` for offline play. The active QA preview uses http://127.0.0.1:5174/ because port 5173 was already occupied.

## Verification

- Build and 26 automated tests pass. Tests cover independent pot contents/heat/effects, cancelled drops, reset isolation, five reusable snapshot servings, storage/bin validation, pointer ownership, camera pan/pinch, offline bundle syntax and asset embedding.
- All solid furniture footprints remain disjoint and within the room. Entrance flood tests with the existing .28-unit actor radius reach every dining seat, workstation anchor and individual bin/bowl approach.
- Browser inspection exercised the whole room and kitchen preset, physical pantry/fridge opening, a direct prep-bin drag into Pot B, separate soups and heat settings, stirring, all five bowls, ladling from both pots, garnish, serving, reuse, bin stocking/clearing and selected-pot reset.
- 390×844, 320×740 and 844×390 layouts were inspected. No horizontal overflow was found; visible buttons were at least 44px high. Desktop floor pan and mouse-wheel zoom worked. Console warnings/errors were empty during QA.
- No lint or TypeScript static-check scripts/compiler are configured or available. Node type stripping/build parsing is not a static type-check. Physical phone touch/pinch and device performance remain unverified; touch-pointer and pinch routing have automated regression coverage.

## Review and next step

Work is isolated on `feature/sprint-002-workstations`; do not merge or publish this increment automatically. Suggested commit: `feat: add independent pots, finishing bowls and ingredient storage`.

The previous GitHub merge and local merge have different histories because publication used browser uploads while Git networking failed. Preserve both histories; avoid force-pushing main. This increment's working files are ready for review before deciding the publishing route.

Next practical step: play the gather/cook/finish loop on a physical phone and review the scale and reachability of the kitchen surfaces. Customer orders, chemistry, persistence and economy remain outside this increment.
