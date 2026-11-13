# The Soup Kitchen — Visual Prototype 001

**Current feature branch: Sprint 002 — The Living Kitchen.** Pick ingredients directly from the prep counter, drop them into a simmering pot, and stir with a wooden spoon. Heat builds and settles gradually; droplets, ripples and a blended broth respond to your additions. Warm light, drifting steam, soft ingredient shadows and a few new room details bring the kitchen to life.

The Sprint 001 baseline remains on `main` until this feature branch is reviewed and merged. See [Sprint 002 notes](docs/sprint-002.md) for changes and verification limits. The generated offline filename remains `Kitchen-001.html` for compatibility.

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
| `src/main.ts` | DOM controls, pointer drag/tap handling, status announcements |
| `src/state.js` | Independent cooking state and ingredient definitions |
| `src/geometry.js` | Shared camera, hit regions and single-pointer gesture ownership |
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

Fixed oblique composition with sage tilework, subdued warm wood, stone flooring and brushed metal. The room is baked into one textured SVG layer; the pot, soup, falling ingredients and steam are composited in explicit back-to-front order. There is no moving actor requiring per-frame world depth sorting. The mobile camera crops the room's outer edges while keeping the pot central. Controls stack below the scene.

The brief provisionally selected Phaser. Registry DNS failed in the available environment, so this version uses Canvas 2D and TypeScript to guarantee a runnable, reproducible offline build. It proves composition and interaction, **not Phaser performance or integration**. Keeping state and DOM input separate permits a later Phaser scene adapter.

## Verification and limitations

- Build passed on Node 24.19.0.
- Eleven automated tests pass across state, renderer, pointer gestures, heat response and offline packaging. `npm test` rebuilds first to avoid stale generated test inputs.
- Additional renderer and packaging tests cover asset loading, animation calls, reset, desktop/mobile hit coordinates, and standalone script syntax.
- Actual desktop/mobile browser visual and interaction QA could not be completed: the browser could not connect to the local server and its security policy blocked file URLs. Mock renderer tests do not establish browser rendering quality, touch usability or frame rate.
- No audio, chemistry, customers, persistence, accounts or cloud services. All five ingredients contribute to a blended broth color as simple visual feedback.
- Artwork is restrained procedural illustration, not photorealistic 3D. Lighting is baked; steam and soup are live. The whole background SVG rasterizes once per image load in the browser.

Next practical step: review the actual scene on desktop and a physical phone, tune scale and touch targets, then replace the most visible procedural props with production-quality painted/rendered assets before expanding gameplay.

All SVG artwork was created for this prototype. A read-only copy of the earlier First Service prototype and its screenshots is preserved in [docs/prototypes/first-service](docs/prototypes/first-service/README.md); the originals in the parent directory remain untouched.
