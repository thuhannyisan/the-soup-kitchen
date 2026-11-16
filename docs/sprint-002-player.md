# Sprint 002: Walking around the restaurant

The player is a small procedural placeholder with an apron, ground shadow, facing changes and walking legs. It starts inside the expanded kitchen. Its position and movement use the shared restaurant plan, so camera pan, zoom, resize and pixel density do not alter destinations.

## Controls

- Tap or click open floor to walk. Tap again to replace the destination immediately.
- A dotted route and ring show the destination. Nearby blocked taps resolve to reachable floor within 1.1 plan units. Taps outside the restaurant are rejected and preserve the current route.
- Drag floor to pan; wheel or pinch to zoom. These gestures do not issue walking commands. Equipment taps and drags retain their existing cooking behavior.
- Player recenters the camera on the character. While walking, the camera gently recenters when the player approaches a screen edge. Manual camera gestures or presets suspend this assistance.
- With the canvas focused, W/A/S/D choose nearby plan-space destinations and Space stops walking. Arrow keys still pan.

## Layout and navigation

The finishing counter and stools moved 1.5 plan units toward dining, the prep bins moved .75 units forward and the stove moved .3 units toward the rear wall. This creates two wider work aisles. The return counter remains open on its dining side. The model can reach all kitchen equipment approaches, all seat approaches, both far dining corners and the booth side without teleporting. Both main pots, five bowls and all 36 planned seats are retained.

`Navigation.ts` builds a .2-unit grid from the existing solid furniture footprints and .28-unit player clearance. It identifies the spawn's connected component, finds routes with A*, and smooths them only when exact segment tests confirm clearance. Diagonal steps cannot cross obstacle corners. All open grid cells are connected. Movement consumes plan distance over elapsed time, clamps long pauses and can accept a new route from an intermediate position.

The room floor and individual static props are cached separately. Plan-space ordering lets furniture hide a player standing behind it while preserving the character in front of wide counters and tables. Walking bob and limb motion are disabled for reduced motion; navigation still works.

## Validation and limits

Automated coverage includes whole-floor connectivity, all equipment and seat approaches, furniture detours, invalid and blocked taps, collision-free simulated movement, changing destinations mid-walk, speed consistency, pan/zoom coordinate mapping, pointer cancellation, pinch isolation, keyboard movement and furniture ordering. Existing cooking, inventory and offline packaging tests remain in place.

The local build succeeds. Browser verification of the updated build was blocked by preview connection timeouts. The existing preview-server integration test also encountered `EACCES` connecting to loopback in the execution environment; this is a verification limitation, not a passing check. Restart `npm run dev` from this checkout to inspect the rebuilt preview. Physical touch and device performance remain unverified.

This increment adds locomotion only. Equipment remains directly usable through its existing controls; approaching equipment before using it, customers, physics and character customization are future work.
