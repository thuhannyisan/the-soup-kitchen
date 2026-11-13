# Sprint 002 — The Living Kitchen

Branch: `feature/living-kitchen`, based on `88b3283` (Sprint 001). Keep `main` stable until review. The First Service archive is unchanged.

## What changed

- Five recognizable ingredient objects now sit on the prep counter. Pick up and drag one into the pot with a mouse, pen or finger. A tap selects it for the tap-to-add alternative.
- A valid drop highlights the rim. The ingredient falls from the release point, lands with a short splash and circular ripples, and remains visible in the soup. Failed drops and cancelled gestures add nothing. Reset clears in-flight effects.
- Heat gradually changes bubble density, steam and stove glow. Turning it off lets the simmer settle. The heat caption describes the selected setting; visual heat catches up over a few seconds.
- Broth color blends all additions. A wooden spoon circles through the soup and gently carries floating ingredients.
- Subtle light variation, ingredient contact shadows, a woven mat, folded linen and a kitchen note add atmosphere.
- The portrait camera keeps both the counter and pot in view. Large ingredient buttons and stove controls offer touch and keyboard equivalents. The held ingredient is lifted above the finger. Pointer capture retains the drag outside its starting control; secondary pointers cannot hijack a gesture.
- Reduced-motion preferences remove ambient movement and shorten the ingredient fall. Tap/click controls remain available.

## Run and review

Node.js 24+; no package installation required.

```sh
git switch feature/living-kitchen
npm run dev
```

Open http://localhost:5173. Or run `npm run build` and open `Kitchen-001.html`. The generated filename is retained from Sprint 001. Builds and generated HTML are ignored by Git.

```sh
npm test
```

Tests automatically rebuild first. The build strips TypeScript syntax; it does not run a TypeScript static type-check.

## Verification

Eleven automated tests passed: state validity/capacity, heat cycling, gradual heating/cooling and frame-rate consistency, blended appearance, gesture ownership/cancellation, counter tap/drag/drop, off-target returns, in-flight reset, renderer asset loading, offset and high-DPI coordinate mapping at 320/360/390/600/760/1200px, and standalone packaging/JavaScript syntax. Canvas calls are mocked; these checks do not establish rendering quality or physical touch performance.

Browser QA was attempted but the local preview connection timed out in the available browser environment. No physical mobile device or browser frame-rate test was completed.

Before merging, review on desktop and a phone:

1. Drag each counter ingredient into the pot; release one outside it and cancel one gesture.
2. Use the ingredient buttons and Add to pot with keyboard and touch.
3. Cycle Low → Medium → High → Off; watch it heat and cool, then stir.
4. Reset while an ingredient is falling, and confirm the fresh pot stays empty.
5. Rotate the phone and check that counter, pot and controls remain usable; test reduced motion.

The prototype still uses the small dependency-free Canvas 2D renderer. This sprint adds no backend, recipe rules, accounts or progression.
