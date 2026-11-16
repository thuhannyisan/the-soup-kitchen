# Sprint 002 — Hands-on equipment

The player interacts with equipment inside the continuous restaurant. The three detached workstation panels and global empty-pot button were removed.

- Each main pot has its own visible stove dial, wooden spoon and metal ladle. Dials support circular dragging, tapping and keyboard endpoints. Heat, ingredients and stirring stay independent.
- Inventory opens from the storage objects. Held ingredients can be added by touching a pot, dragged from prep bins, or used to finish a filled bowl. Bins accept the ingredient in hand; replacing a bin is an intentional tap while holding a different ingredient.
- A ladle carries an independent soup snapshot from its source pot. Tap an empty bowl or drag the ladle to it. Filled bowls cannot be overwritten. A short ladle-and-pour animation connects the two surfaces.
- Pick up a finished bowl and touch the serving pass, or drag a bowl straight to it. Each serving clears only that bowl. The pass retains the prototype's local log; no customer system was added.
- The sink rinses a carried bowl, or equips a rinse action targeting a pot, bowl or bin. Put down/Escape returns equipment without discarding prepared bowls.
- Accessible DOM hit regions follow the same camera projection as the scene. Distant zoom brings equipment closer before use. Mobile framing keeps controls separated; panning reaches equipment outside the initial view. Cancelled drags release pointer ownership without committing an action.

Changed modules: KitchenInteraction.ts (held equipment and cooking actions), EquipmentControls.ts (physical input), KitchenScene.ts (pour feedback and projection callback), WorldCamera.ts (initial framing), main.ts, index.html and style.css (scene-only interface), plus offline packaging and the preview build identifier.

Validation: the automated suite covers held-ladle snapshots, occupied-bowl protection, carried-bowl routing, independent burner endpoints, physical drag routing, circular knob input, cancellation, pointer ownership, existing cooking behavior, standalone packaging and HTTP serving. Browser checks cover cooking through the physical controls, finishing and serving, inventory, narrow-screen ingredient and ladle dragging, and target overlap at 320 and 390 CSS pixels. No new external artwork or runtime dependencies.
