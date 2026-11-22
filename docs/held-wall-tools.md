# Customer counter, movement and held tools

Movement remains 4 plan units per second, up from 3.22. The raised gray finishing worktop stays inside the kitchen, with all five clay bowls approached from the kitchen side. A lower wooden customer counter extends its front and provides empty eating space. Four backed chairs face this surface at x = 3.6, 5.2, 6.8 and 8.4, y = 9.55. These replace the earlier stools positioned directly against the finishing bowls.

The customer ledge meets the kitchen worktop at y = 7.6 and extends to y = 8.8. Its height is 53, below the kitchen worktop's 62, and it carries no prep bowls or bins. The room is now 26 by 16 plan units; the four regular dining tables and their chairs move two units farther from the counter. All eight dining tables remain, giving 36 total seating places. The aisle behind the single chairs and every seat and kitchen approach remain connected. The serving pass is also operated from the kitchen side.

## Equip, then use

- A single ladle and a single spatula hang on the west kitchen wall beside the pantry and sink. Tapping a tool equips it without changing any pot. Distant taps walk closer first.
- With the spatula equipped, tap either nearby pot to stir. The spatula stays equipped and can be used on the other pot.
- With the ladle equipped, tap either nearby pot to scoop. Walk to the clay bowls and tap up to two empty bowls to pour. Each receives an independent copy of the same broth. After the second pour the ladle is empty and remains equipped.
- Put down/Escape returns a tool to its hook. Taking an ingredient switches the hand back to that ingredient. A carried bowl must be put down or served before equipping a tool.
- Dragging a wall tool does not cook. The old per-pot spoon/ladle action icons have been removed. Circular burner knobs remain per-pot.

## Model feedback

Ingredients use their existing artwork in the model's hand. The same utensil drawing appears either on its wall hook or in the hand, with filled ladles showing broth. Carried bowls show their soup, and rinsing shows a cloth. The carrying arm holds its pose while the player walks. Drops and pour streams start at the model's hand.

The visible in-hand text readout has been replaced by the model artwork. A visually hidden description remains for assistive technology, alongside the Put down control and normal action feedback. Shared held-item descriptors keep model rendering and wall-hook availability synchronized.

During stirring, the same equipped spatula moves around the active pot's soup. Its action layer renders after both pot graphics, steam and workstations, preventing the pot rim from hiding it. The ordinary hand copy is hidden only during this action; the wall hook remains empty. The spatula returns to normal hand rendering when the animation ends, equipment changes, range is lost or walking starts. Reduced motion keeps a visible stationary stirring pose. Cooking ripples and a pour stream remain as additional feedback.

## Verification

Coverage includes equip-before-use, both pots using the same utensil, range guards, empty-ladle rejection, occupied-bowl protection, retained equipment after pouring, tool return, hand-state rendering, wall-hook visibility, stirring-tool layering, separate kitchen and customer surfaces, backed-chair positions, counter-aisle clearance and whole-floor connectivity. Build and 73 automated checks pass. The existing preview-server test is blocked by loopback `EACCES`; browser and physical-device verification remain pending.
