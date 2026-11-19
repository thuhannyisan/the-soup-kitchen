# Service clock and customer parties

A session starts at 06:00 and closes at 24:00. Customers are admitted from 07:00 until midnight. The first party arrives at opening; the preceding hour is uninterrupted preparation. During prep, the Open shop button beside the clock skips directly to 07:00 without fast-forwarding cooking or resetting prepared food. It disappears as soon as opening time is reached, including when the clock advances naturally. It cannot rewind an open or closed day. One game minute takes five real seconds, so one hour takes five real minutes and the full 18-hour session takes 90 real minutes. Hidden tabs pause time and resume without catch-up. The displayed clock stops at midnight; the internal timeline continues so served guests receive their full dining time and can finish walking out. New admissions remain closed.

## Arrival timing

| Period | Usual interval (game minutes) | Minimum | Maximum |
| --- | --- | --- | --- |
| Normal service | 15–45 | 5 | 60 |
| 10:00–12:00, 18:00–21:00 | 5–30 | 0 | 60 |

The random distribution puts 80% of gaps in the usual range, 10% in the lower tail and 10% in the upper tail. Rush windows include their starting time and end at noon and 21:00. A phase change reschedules pending arrivals under the new range, preserves the one-hour maximum, and restores the five-minute minimum when leaving rush. One party counts as one arrival, regardless of its size; movement and seating do not reset the timer. A due arrival cannot enter before opening or at/after midnight. Full capacity can prevent admission.

## Parties and seats

| Party size | Probability |
| --- | --- |
| 1 | 45% |
| 2 | 35% |
| 3 | 13% |
| 4 | 7% |

A party reserves an entire available table atomically before entering, including unused chairs. Unrelated parties cannot join that table. The four single counter places are independent and do not accept groups. Customers prefer the smallest suitable table and choose randomly among suitable tables and seats. Groups never split over different tables or shrink to fit.

All members of a party arrive in the same event. They wait off-scene in a spaced line and file through the north entrance to their seats one at a time, preventing collisions with one another and earlier parties. Waiting customers are not rendered until they reach interior floor; the scene has no exterior floor on which to draw a visible queue. A new party can arrive while an earlier one walks. Existing navigation protects seated customers and furniture. Sitting takes 0.65 seconds and occupancy is assigned only when it completes.

A seated customer accepts one bowl at their own table position. Serving a queued/walking customer, empty chair or already served place preserves the carried bowl. Seat markers remain invisible. Each successful serving records a timestamp on that customer’s dining spot. Once all members of a party have bowls, their shared timer starts at the latest successful serving timestamp. The whole party finishes 45 game minutes later (225 real seconds), then stands and walks around furniture to exit. Arrival and seating never start the timer. A partially served party keeps waiting together. Solo customers use their own serving timestamp. Duplicate/failed servings cannot reset the deadline.

Party members become ready to leave at the same shared deadline, then exit in a line. The party start timestamp is retained while individual seats clear, so the remaining members can still leave. Only actual party members count; unused chairs at the table do not delay the timer. A finished diner waits for any active walker before standing, keeping arrivals and departures collision-free. The customer’s bowl, seat occupancy and serving timestamp clear after standing. The whole table remains reserved until the last member is fully outside, then is released for a new party. Served totals and history are preserved. Guests and parties retain unique IDs across table reuse; new occupants start with no bowl or timer. No dialogue, orders or manual clearing controls are included.

Tests also cover the exact serving-based 45-minute deadline, unlimited unserved waiting, rejected attempts, a shared party timer from the last serving, partial-party waiting, reverse serving order and unused table chairs, whole-party table release, fresh occupancy after reuse, late servings past midnight and collision-free exit traffic.

## Customer rendering

Seated models use the same cushion height as their chair or bench. Their hips sit at that surface, knees bend forward, feet stay near the floor, and the torso rises above the tabletop. A far-side backrest (south/east-facing chair) draws behind its sitter; a near-side backrest (north/west-facing chair) draws in front. This prevents chair backs from covering the entire torso. All 36 seats and a queued entrance group were compared using the real scene drawing paths rendered directly for inspection; this is a geometry/render check rather than an interactive browser playthrough.

## Verification

Tests cover the 90-minute day, exact time conversion, prep and midnight, rush boundaries, arrival bounds and distribution, five-minute normal minimum, one-hour maximum across rush boundaries, party-size frequency, atomic table ownership, no strangers sharing, no group splitting, complete collision-free seating and one bowl per seated customer. Three seeded sessions exercise the full day. The live clock test checks elapsed real time, phase labels and background pause. Existing cooking, input, camera, held-item, navigation, bowl-fit, depth-order and standalone build checks remain active.

Run npm test. If the environment blocks local HTTP connections, use node --test --test-skip-pattern="preview serves" tests/*.test.mjs for the remaining checks. Interactive browser verification remains unconfirmed because the preview tools were blocked in this environment.
