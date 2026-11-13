# The Soup Kitchen — Sprint 002 Restaurant Prototype

**Sprint 002 continuation — the restaurant floor.** The kitchen and a compact dining room now share one continuous 2.5D world. Two tables, four chairs, a waiting bench, entrance and pickup counter establish the spatial layout. All existing ingredient, heat and stirring interactions remain available.

Work is isolated on `feature/sprint-002-restaurant`. GitHub's `main` already contains the earlier Sprint 002 implementation. See [restaurant continuation notes](docs/sprint-002-restaurant.md) for layout, files changed, controls and verification limits. The generated offline filename remains `Kitchen-001.html` for compatibility.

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

- Drag empty floor with a mouse or one finger to pan. Scroll or pinch with two fingers on empty floor to zoom. Ingredients take priority over camera gestures.
- **Whole restaurant** fits the entire continuous world. **Kitchen** smoothly moves the same camera back to the cooking area. Neither action loads a scene or moves a player.
- The **− / +** buttons provide accessible zoom controls. With the canvas focused, use arrow keys to pan, +/− to zoom and 0 for the overview.

- Click/tap an ingredient, then click/tap the pot or **Add to pot**.
- Alternatively drag an ingredient directly from the kitchen counter or from the ingredient buttons into the pot. A highlighted rim marks a valid drop. Dropping elsewhere returns it without adding anything.
- **Heat** cycles Low → Medium → High → Off. Steam and bubbles build and settle over a few seconds.
- **Stir gently** moves a visible wooden spoon and circulates the ingredients for about three seconds.
- **Start fresh** empties the pot, cancels falling ingredients, and restores low heat.
- Keyboard: Tab between ingredient and stove buttons; Enter/Space activates them. The Add to pot button is the keyboard equivalent of clicking the canvas.
- Maximum 24 additions. Repeated ingredients are allowed. Nothing is scored or saved.

## Source organization

| File | Responsibility |
| --- | --- |
| `src/KitchenScene.ts` | Canvas renderer, camera scaling, pot hit-testing, steam, falling ingredients and ripples |
| `src/WorldCamera.ts` | Shared world/screen transform, bounded pan and zoom, overview and kitchen framing |
| `src/Restaurant.ts` | Compact dining props, floor bounds, entrance/pickup/passage anchors |
| `src/worldTypes.ts` | Small shared TypeScript types for points, bounds and restaurant props |
| `src/main.ts` | DOM controls, pointer drag/tap handling, status announcements |
| `src/state.js` | Independent cooking state and ingredient definitions |
| `src/geometry.js` | Kitchen hit regions and single-pointer ingredient gesture ownership |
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

One oblique world with sage tilework, wood, stone flooring and brushed metal. The background floor and outer wall continue directly into the dining room. Kitchen objects keep their existing world positions. Provisional dining furniture is drawn in world coordinates by a small separate module. Every render and hit test uses the same camera transform. Desktop starts with the whole restaurant; narrow screens start near the kitchen, with the full map one button away. Camera bounds prevent losing the room. Cooking reset does not reset the view.

TypeScript is introduced gradually: new camera, restaurant layout and shared types are typed modules; existing JavaScript cooking state and simmer logic are retained. The Node build strips types. A TypeScript compiler and static type-check are not installed in this dependency-free prototype.

The brief provisionally selected Phaser. Registry DNS failed in the available environment, so this version uses Canvas 2D and TypeScript to guarantee a runnable, reproducible offline build. It proves composition and interaction, **not Phaser performance or integration**. Keeping state and DOM input separate permits a later Phaser scene adapter.

## Verification and limitations

- Build passed on Node 24.19.0.
- Sixteen automated tests pass across camera bounds/zoom, restaurant layout, state, renderer, pointer gestures, heat response and offline packaging. `npm test` rebuilds first to avoid stale generated test inputs.
- Additional renderer and packaging tests cover asset loading, animation calls, reset, desktop/mobile hit coordinates, and standalone script syntax.
- Actual desktop/mobile browser visual and interaction QA could not be completed: the browser could not connect to the local server and its security policy blocked file URLs. Mock renderer tests do not establish browser rendering quality, touch usability or frame rate.
- No audio, chemistry, customers, persistence, accounts or cloud services. All five ingredients contribute to a blended broth color as simple visual feedback.
- Artwork is restrained procedural illustration, not photorealistic 3D. Lighting is baked; steam and soup are live. The whole background SVG rasterizes once per image load in the browser.

Next practical step: review the connected floor's proportions, the entrance-to-counter aisle and camera controls on desktop and a physical phone. This continuation ends at the spatial prototype; it does not start another sprint.

All SVG artwork was created for this prototype. A read-only copy of the earlier First Service prototype and its screenshots is preserved in [docs/prototypes/first-service](docs/prototypes/first-service/README.md); the originals in the parent directory remain untouched.
