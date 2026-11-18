# Customer arrivals

Each gameplay session starts empty. After a random 3–8 seconds, a customer enters through the north entrance and randomly reserves an available seat. They follow the existing collision-safe navigation grid to the chair's side, then move into a seated pose over 0.65 seconds. They face the table and stay seated for this increment.

The next 3–8 second countdown begins after seating. This deliberately admits one walking guest at a time, so customer paths never cross or deadlock. Occupied chair footprints keep later routes away from seated customers. Arrival stops when all 36 seats fill. Refresh starts a new session; background frame delays are clamped instead of spawning a crowd on return.

Reservation and occupancy are separate: a guest reserves a seat immediately, but `diningSpots.customerId` is assigned only on completing the sit animation. Serving requires that field and an empty bowl position. Rejected delivery preserves the bowl, hand, original portion and served count. All table spots remain invisible until a real bowl is placed.

Customers use replaceable canvas models with different shirt and hair colors. Walking, seating and facing use plan coordinates independently of camera zoom. Restaurant rendering orders every actor against furniture so wide tables and chair backs occlude them correctly. Reduced motion suppresses walking bob. No customer dialogue, orders, eating, departures or clearing are included.

## Verification

- Three deterministic random sessions fill all 36 seats, checking unique reservations, walkable routes, customer separation, exact seat positions, occupancy and stopping at capacity. Every simulated seated customer then receives one bowl.
- Serving before seating, serving an empty chair and a second bowl at an occupied place are rejected without losing the carried bowl.
- All 36 bowl footprints fit within their tables with separation from neighboring bowls and seated bodies.
- Existing cooking, input, camera, held-item, navigation, serving and standalone build tests remain active, with seated fixtures for tests that focus on serving.

Run `npm test`. On environments that block local HTTP connections, the pre-existing HTTP preview test cannot connect; run `node --test --test-skip-pattern="preview serves" tests/*.test.mjs` for the remaining checks. Browser preview verification was blocked by the computer-use service's URL confidence check; no visual playthrough is claimed.
