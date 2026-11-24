# The Soup Kitchen — Sprint 002 Restaurant Prototype

## Latest increment: served customers finish and leave

Sessions begin at **06:00**, open to customers at **07:00**, and close at **24:00**. Each game minute takes five real seconds: one game hour takes five real minutes, prep lasts five real minutes, and the full session takes 90 real minutes. The header shows the clock and Prep, Open, Lunch rush, Dinner rush or Closed. During prep, **Open shop** beside the clock skips directly to 07:00 while preserving your kitchen preparation. The button disappears at 07:00 whether you use it or wait. Hidden tabs pause the clock.

Outside 10:00–12:00 and 18:00–21:00, party arrivals are usually 15–45 game minutes apart, with a five-minute minimum and one-hour maximum. During those rush windows, usual gaps shorten to 5–30 minutes with no fixed minimum. The one-hour maximum still applies. Scheduling is independent of how long the preceding party takes to sit.

Party sizes are weighted 45% singles, 35% duos, 13% trios and 7% groups of four. A party arrives as one event and reserves a whole table; unrelated parties never share a dining table, even if chairs remain empty. Single counter places are independent. Members enter in a short line and walk to their own seats without overlapping. A party stays for 45 game minutes (3 minutes 45 real seconds) starting only when its last member receives their bowl. Partially served parties keep waiting together. A solo customer counts from their own serving. At the deadline they stand and walk out through the entrance, yielding to the current walker. Their bowl and seat clear when they stand; the table stays private until the entire party has exited, then becomes available to another party. Party members finish together, then leave in a line. Late servings receive the full 45 minutes even after midnight; the visible clock stays Closed at 24:00. No orders or dialogue yet.

Seats are reserved before entering and become serveable only after the customer has fully sat down. Each customer accepts one bowl directly in front of their seat. Empty chairs and already served places reject delivery without using a carried bowl. Seat numbers and markers remain invisible. Choose **Whole restaurant** to watch arrivals.

See [customer behavior and verification](docs/customers.md).

## Serving each chair and discarding mistakes

All 36 seats now have an individually mapped, invisible bowl spot on the surface directly in front of them. Each seat has capacity for one customer and its own bowl state. Tap up to two filled finishing bowls to carry one in each hand. Walk to a seated customer (or tap their distant bowl spot to walk over), then tap the empty spot to place the first bowl you picked up. The shared serving pass is removed. A placed bowl stays visible and blocks any second bowl or replacement. Other seats at the same table remain independent.

The trash can beside the sink discards one bowl per tap in pickup order, freeing its finishing station. Escape or Put down returns all carried bowls to their reserved stations. Carried bowls disappear from the prep surface and keep their own soup and garnishes. Picking up ingredients or another tool cannot silently lose a carried bowl. No bowl teleporting through drag-and-drop.

The finishing station extends into a lower wooden customer counter with four eating places and four backed chairs. The five finishing bowls stay on the raised gray kitchen worktop, with working positions only on the kitchen side. All eight dining tables remain, for 36 total seating places.

See [seat mapping, controls and verification](docs/chair-serving.md).

Walking remains **4 plan units/second**. The player model visibly carries ingredients, utensils and bowls, replacing the visible in-hand readout.

One ladle and one spatula hang on the kitchen wall beside the pantry and sink. Tap to equip a tool first, then tap either nearby pot to scoop or stir. One scoop fills up to two empty clay bowls with the same broth. The empty ladle stays equipped after the second pour. Put down/Escape returns tools to their hooks. See [held-tool controls and verification](docs/held-wall-tools.md).

While stirring, the equipped spatula visibly moves through the selected pot. It renders above both pot graphics and steam, with the hand copy temporarily hidden. When stirring ends, equipment changes or the player walks away, it returns to normal held-item rendering.

## Cupboard ingredients for cooking

Cupboard spices now have a clear **Take to cook** action separate from **Refill cupboard**, including on their pantry cards after refilling. Take a ready item, walk to either pot, an empty prep cup/bin or a filled clay bowl, then tap to add it. Item metadata drives the same path for future spices and non-spice cupboard ingredients. See [cupboard item setup and verification](docs/cupboard-items.md).

## Eight unique prep bins

The prep rack now has two rows of four bins. Tap a stocked bin to take its ingredient, replacing the ingredient in hand without changing either bin. Tap an empty bin to stock it. Double tap a bin to place the ingredient held before the first tap; if it already occupies another bin, the two bins swap contents. Moving it into an empty bin clears its previous slot. Shift+Enter on a focused bin offers explicit keyboard placement. No duplicate ingredients are created in the rack.

## Tap-to-move player

Movement speed is now **4 plan units/second**, increased from 3.22. Equipment can only be used nearby. Tapping distant equipment walks the model to an accessible working position; tap again on arrival to use it. Distant controls appear dimmed. Proximity is enforced for storage, ingredients, burners, utensils, bowls, sink and serving, including drag destinations and burner keyboard controls. Carry ingredients, ladles or bowls between workstations by walking.

A simple animated player now walks around the entire restaurant. Tap or click open floor to set a destination; tap again to change it while walking. A route and floor marker show the destination. The player routes around furniture and stays inside the room. All open navigation cells form one connected area, including the kitchen, booths and dining aisles.

The kitchen is 1.5 plan units deeper, with more space between the stove, prep bins and finishing counter. The existing two pots, five finishing bowls, eight prep bins, three storage inventories and all 32 dining places remain. Dragging floor still pans; wheel/pinch zoom still works. The camera keeps a walking player in view unless you manually pan or choose a camera preset. **Player** brings the camera back. With the canvas focused, W/A/S/D choose nearby destinations and Space stops walking.

See [player movement notes](docs/sprint-002-player.md). This increment is on `feature/tap-to-move-player`.

## Hands-on kitchen equipment

Cooking happens in the restaurant itself. The detached Gather, Stove and Finish panels have been removed. Each pot has a circular burner knob; a single shared spatula and ladle equip from the wall, while clay bowls, prep bins, cabinets, the sink, trash can and individual chair spots are directly interactive. The model shows what the player is carrying; a hidden text description supports assistive technology. Equipment follows the camera while panning, zooming and resizing, and remains keyboard accessible.

The existing two independent pots, five finishing bowls, eight prep bins, 32 ingredients and three searchable storage inventories remain. Supplies and portions are unlimited in this prototype. Served bowls occupy their individual seat spots; customers now arrive and sit automatically.

See [equipment implementation notes](docs/sprint-002-equipment.md). Previous increments are documented in `docs/`.

The repository is dependency-free. Larger gameplay increments use feature branches; see [the development workflow](docs/development-workflow.md).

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

- Touch a physical pantry, fridge or overhead spice cupboard to open its searchable inventory. Take an ingredient, then tap either pot to add it. Tap a stocked prep bin to take its ingredient, or drag the ingredient into a pot or filled bowl.
- Turn each circular stove knob by dragging around its dial. Tap to cycle Off, Low, Medium and High. Focus a knob and use arrow keys, Home or End for keyboard control. Each burner affects only its own pot.
- Equip the wall spatula, then tap either pot to stir. Equip the wall ladle, tap either pot to scoop, then tap up to two empty clay bowls to pour. Both bowls start with the same broth and can be finished separately.
- Take an ingredient and tap a filled bowl to add a finish. Put the ingredient down, then pick up one or two filled bowls. Tap the clear table space in front of a seated customer to serve one bowl at a time in pickup order. Occupied spots reject replacement. Tap the trash can beside the sink to discard one bowl.
- With an ingredient in hand, tap an empty bin to stock it, or double tap a bin to place or swap. Use the sink and then tap a pot, bowl or bin to empty it. The sink rinses one carried bowl per tap in pickup order.
- Put down or Escape returns the held ingredient/tool. Carried bowls go back to their original stations. Pointer cancellation and losing focus cancel drags without adding ingredients or serving bowls.
- Tap empty floor to walk around the restaurant. Drag empty floor to pan. Wheel or pinch to zoom. Player returns the camera to your character. Camera buttons offer alternatives. The initial view is near the kitchen; small screens keep a usable cooking distance and can pan to equipment at the edges. At distant zoom, tap equipment to move closer before using it.
- Tab through equipment and storage, then press Enter or Space to activate buttons. With the canvas focused, use the arrow keys to pan, +/− to zoom, and 0 to open the wide restaurant view. The camera keeps the front cutaway edges outside the viewport. Refresh resets this unsaved prototype.

## Source organization

| File | Responsibility |
| --- | --- |
| `src/KitchenScene.ts` | Canvas renderer, camera scaling, pot hit-testing, steam, falling ingredients and ripples |
| `src/WorldCamera.ts` | Shared world/screen transform, bounded pan and zoom, overview and kitchen framing |
| `src/Player.ts` | Simple animated model, plan-space walking, route marker and destination changes |
| `src/Navigation.ts` | Whole-restaurant A* routing, clearance, exact segment checks and safe path smoothing |
| `src/Restaurant.ts` | Data-driven static room and furniture, cached separately from cooking effects |
| `src/RestaurantLayout.ts` | Reference-based room, zones, furniture dimensions, seat approaches and collision geometry |
| `src/IsoGeometry.ts` | Shared top-down plan to isometric world projection and its inverse |
| `src/KitchenWorkspace.ts` | Independent pots, portion snapshots, bins, storage selection, carried bowls, per-seat bowls and local serving log |
| `src/KitchenInteraction.ts` | Held equipment, ladle snapshots, per-chair serving, discarding and rinsing |
| `src/EquipmentControls.ts` | Camera-anchored equipment, circular knobs and pointer gestures |
| `src/worldTypes.ts` | Shared point and bounds types |
| `src/main.ts` | Storage inventory, in-hand readout and status announcements |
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

The supplied overhead plan is represented in a 26 by 16 planning coordinate system. One projection turns its floor, walls, windows, fixtures and furniture into the existing isometric view. Dimensions and solid footprints drive both rendering and clearance tests. The established pot animation is reused per burner with independent effect state. Ingredient containers sit in a prep rack; clay bowls occupy the kitchen finishing counter. A lower customer counter extends its front, with empty eating space and four individual chairs. Both cooking and inventory state are independent of rendering. The room is cached once where OffscreenCanvas is available, while soup and interaction effects stay live. The initial view starts near the kitchen on every screen. Cooking reset preserves the camera.

TypeScript is introduced gradually: new camera, restaurant layout and shared types are typed modules; existing JavaScript cooking state and simmer logic are retained. The Node build strips types. A TypeScript compiler and static type-check are not installed in this dependency-free prototype.

The brief provisionally selected Phaser. Registry DNS failed in the available environment, so this version uses Canvas 2D and TypeScript to guarantee a runnable, reproducible offline build. It proves composition and interaction, **not Phaser performance or integration**. Keeping state and DOM input separate permits a later Phaser scene adapter.

## Verification and limitations

- Current chair-serving increment: build and 81 automated checks pass, including individual seat mapping, occupied-seat protection, all-seat walking routes, carried-bowl ownership, trash and input/rendering regressions. The existing preview-server integration test remains blocked by loopback `EACCES`; interactive visual and physical-touch verification remain pending. See [chair-serving notes](docs/chair-serving.md).
- Build passed on Node 24.19.0.
- Automated tests cover camera transforms, seating counts, footprint overlaps, clearance connectivity, cooking, pointer gestures, heat and offline packaging. `npm test` rebuilds first.
- Additional renderer and packaging tests cover asset loading, animation calls, reset, desktop/mobile hit coordinates, and standalone script syntax.
- Earlier increments were browser verified for the full scene, counter-to-pot dragging, add/heat/stir/reset controls, pan/wheel zoom, presets and geometry overlay. Responsive widths 320/390 and landscape 844 were inspected with no horizontal overflow. A canvas resize bug was found and fixed. Physical touch/pinch and device performance remain untested.
- No audio, chemistry, customers, persistence, accounts or cloud services. All five ingredients contribute to a blended broth color as simple visual feedback.
- Artwork is restrained procedural illustration, not photorealistic 3D. Lighting is baked; steam and soup are live. The whole background SVG rasterizes once per image load in the browser.

Next practical step: review the connected floor's proportions, the entrance-to-counter aisle and camera controls on desktop and a physical phone. This continuation ends at the spatial prototype; it does not start another sprint.

All SVG artwork was created for this prototype. A read-only copy of the earlier First Service prototype and its screenshots is preserved in [docs/prototypes/first-service](docs/prototypes/first-service/README.md); the originals in the parent directory remain untouched.
