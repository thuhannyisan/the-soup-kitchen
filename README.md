# The Soup Kitchen — Sprint 002 Restaurant Prototype

## Latest increment: ingredient reserves

The kitchen now has 32 Earth test ingredients and three clickable storage inventories: chilled ingredients in the fridge; produce, dry goods and bulk spices in the pantry; ready spices in the new overhead cupboard. Storage opens a searchable modal with category filters. Take an ingredient, then add it to either pot, use it as a finish or stock a prep bin. Refill sesame or black pepper from the pantry before taking it from the cupboard. Supplies remain unlimited.

See [current implementation and validation notes](docs/sprint-002-reserves-implementation.md). All 32 automated tests and the offline build pass. Browser review verified physical storage clicks, overlays, search, categories, spice refills and chicken/pepper cooking and serving. A stale preview was replaced and a new-ingredient simmer crash was fixed. The scene heading identifies the 32-ingredient build. The sections below describe the preceding workstation increment; its five-ingredient counts and inline inventory presentation are historical.

**Sprint 002 continuation — kitchen workstations and storage.** The reference restaurant layout is preserved with two independent main pots, five reusable clay finishing bowls, pantry/fridge inventories and four quick-access prep bins. Ingredients can go directly from storage or via a bin into either pot, then into an individual serving.

Work is isolated on `feature/sprint-002-workstations`. See [workstation implementation notes](docs/sprint-002-workstations.md) for changed files, controls, prototype rules and verification. The earlier floor-plan increment is already on GitHub main; local and GitHub commit histories differ because previous publication used browser uploads. Do not force-push local main to reconcile them.

The repository is intentionally small and dependency-free. `main` is the stable branch; larger increments use short-lived feature branches. See [the development workflow](docs/development-workflow.md) before starting a new increment.

## Build an offline copy

Run `npm run build`, then double-click **Kitchen-001.html**. This generated, self-contained build includes all code and artwork and needs no internet. If a browser restricts local files, use the server below. The file is intentionally ignored by Git, so each fresh clone builds its own copy.

## Run from source

Requires **Node.js 24 or later**. No dependencies to install; `npm install` is unnecessary.

```sh
cd kitchen-001
npm run dev
```

Open http://localhost:5173. Stop with Ctrl+C. `npm run dev` builds once; after editing, run `npm run build` and refresh. `npm run preview` serves an existing build. The server binds all interfaces for testing on a phone on the same network, where permitted by local network/firewall settings; use the computer's LAN address and port 5173. No network settings are changed by this project.

```sh
npm run build
npm test
```

## Open in VS Code

1. In VS Code, choose **File → Open Folder…** and select the `kitchen-001` folder itself, not its parent folder.
2. Open **Source Control** with `Ctrl+Shift+G`. VS Code should show the `main` branch automatically because `.git` lives in this folder.
3. Choose **Terminal → Run Task** to run **Soup Kitchen: Run locally**, **Build**, or **Test**.
4. Work only in source folders. `dist/` and `Kitchen-001.html` are generated and intentionally ignored by Git.

No extension is required. VS Code's built-in Git support is sufficient.

The build writes a modular static site in `dist/` and the single-file `Kitchen-001.html`. Node strips TypeScript syntax; **this is not a static type-check**. It may print Node's experimental type-stripping warning. Production deployment can serve `dist/` on any static host.

## Controls

- Tap the physical pantry or fridge, or its **Open** button below the world. The inventory appears in the Gather & prepare panel. Select an ingredient; close with **Close** or Escape.
- Tap **Pot A / Pot B** in the world or the controls to select. Tap **Add ingredient**, or drag an ingredient from inventory/a stocked prep bin onto either pot. Tapping a pot only selects it.
- **Heat**, **Stir gently** and **Empty Pot A/B** affect only the selected pot. Each pot holds up to 24 ingredient additions.
- Bins have unlimited prototype refills. Select food in storage and **Stock** an empty bin. **Replace** deliberately changes an occupied bin; **Clear** empties it. Tap a stocked bin to select its food, or drag into a pot.
- Select a numbered clay bowl in the world or the five bowl buttons. **Ladle from Pot A/B** copies the selected soup into an empty bowl. At least one ingredient is required in the source pot. Portions are unlimited for this prototype.
- **Add finish** adds the held ingredient to that bowl (maximum eight finishing additions). Inspect the source soup and finishing additions in the readout. **Complete serving** records it locally and frees only that bowl; **Clear bowl** discards it. No customer is simulated.
- Drag empty floor to pan. Wheel or pinch on empty floor to zoom; the **− / +**, **Whole restaurant** and **Kitchen** buttons provide alternatives. With the canvas focused, arrow keys pan, +/− zoom and 0 fits the room.
- Keyboard: Tab through storage, ingredient, bin, pot and bowl controls; Enter/Space activates them. Refresh resets this unsaved prototype.

## Source organization

| File | Responsibility |
| --- | --- |
| `src/KitchenScene.ts` | Canvas renderer, camera scaling, pot hit-testing, steam, falling ingredients and ripples |
| `src/WorldCamera.ts` | Shared world/screen transform, bounded pan and zoom, overview and kitchen framing |
| `src/Restaurant.ts` | Data-driven static room and furniture, cached separately from cooking effects |
| `src/RestaurantLayout.ts` | Reference-based room, zones, furniture dimensions, seat approaches and collision geometry |
| `src/IsoGeometry.ts` | Shared top-down plan to isometric world projection and its inverse |
| `src/KitchenWorkspace.ts` | Independent pots, portion snapshots, bins, storage selection and local serving log |
| `src/worldTypes.ts` | Shared point and bounds types |
| `src/main.ts` | DOM controls, pointer drag/tap handling, status announcements |
| `src/state.js` | Independent cooking state and ingredient definitions |
| `src/geometry.js` | Physical workstation hit regions and single-pointer gesture ownership |
| `src/Simmer.js` | Frame-rate-independent heat response and broth color blending |
| `src/assets.js` | Asset lookup shared by modular and embedded offline builds |
| `src/style.css` | Desktop and mobile presentation, visible keyboard focus |
| `public/assets/` | Seven original SVG assets; no external artwork or fonts |
| `create-art.mjs` | Reproducible source for all SVG artwork |
| `build.mjs`, `server.mjs` | Dependency-free compilation/packaging and local static server |
| `tests/` | State, renderer contract, mobile coordinate mapping and offline packaging checks |
| `docs/` | Workflow notes and the archived First Service prototype |
| `.vscode/` | Shared project tasks and safe editor defaults |

Generated files belong in `dist/` and `Kitchen-001.html`; neither is committed. The ZIP in the parent folder is an external snapshot and is not part of this repository.

## Git workflow at a glance

- Commit directly to `main` for tiny, obvious, low-risk maintenance changes.
- Create a short-lived branch for gameplay, art, architecture, experiments, multi-file work, or anything likely to need more than one commit.
- Use names such as `feature/customer-requests`, `fix/mobile-drag`, or `art/kitchen-lighting`.
- Test before every behavior-changing commit and build before merging a branch.
- Push at the end of each useful session after reviewing the diff.

Full commands and examples are in [docs/development-workflow.md](docs/development-workflow.md).

## Visual and technical decisions

The supplied overhead plan is represented in a 26×14 planning coordinate system. One projection turns its floor, walls, windows, fixtures and furniture into the existing isometric view. Dimensions and solid footprints drive both rendering and clearance tests. The established pot animation is reused per burner with independent effect state. Ingredient containers sit in a prep rack; clay bowls occupy the finishing counter. Both cooking and inventory state are independent of rendering. The room is cached once where OffscreenCanvas is available, while soup and interaction effects stay live. Desktop starts with the whole restaurant; narrow screens start near the kitchen. Cooking reset preserves the camera.

TypeScript is introduced gradually: new camera, restaurant layout and shared types are typed modules; existing JavaScript cooking state and simmer logic are retained. The Node build strips types. A TypeScript compiler and static type-check are not installed in this dependency-free prototype.

The brief provisionally selected Phaser. Registry DNS failed in the available environment, so this version uses Canvas 2D and TypeScript to guarantee a runnable, reproducible offline build. It proves composition and interaction, **not Phaser performance or integration**. Keeping state and DOM input separate permits a later Phaser scene adapter.

## Verification and limitations

- Build passed on Node 24.19.0.
- Twenty-six automated tests pass across camera transforms, seating counts, footprint overlaps, clearance connectivity, cooking, pointer gestures, heat and offline packaging. `npm test` rebuilds first.
- Additional renderer and packaging tests cover asset loading, animation calls, reset, desktop/mobile hit coordinates, and standalone script syntax.
- Browser verified: full scene, counter-to-pot dragging, add/heat/stir/reset controls, pan/wheel zoom, presets and geometry overlay. Responsive widths 320/390 and landscape 844 were inspected with no horizontal overflow. A canvas resize bug was found and fixed. Physical touch/pinch and device performance remain untested.
- No audio, chemistry, customers, persistence, accounts or cloud services. All five ingredients contribute to a blended broth color as simple visual feedback.
- Artwork is restrained procedural illustration, not photorealistic 3D. Lighting is baked; steam and soup are live. The whole background SVG rasterizes once per image load in the browser.

Next practical step: review the connected floor's proportions, the entrance-to-counter aisle and camera controls on desktop and a physical phone. This continuation ends at the spatial prototype; it does not start another sprint.

All SVG artwork was created for this prototype. A read-only copy of the earlier First Service prototype and its screenshots is preserved in [docs/prototypes/first-service](docs/prototypes/first-service/README.md); the originals in the parent directory remain untouched.
