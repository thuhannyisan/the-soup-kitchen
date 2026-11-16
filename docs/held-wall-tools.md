# Faster movement, open bowl frontage and held tools

Movement is now 4 plan units per second, up from 3.22. The four stools directly in front of the bowls have been removed, opening an 8.4 by 1.3 plan-unit customer area. All eight dining tables and 32 dining places remain; the entire open floor stays connected.

## Equip, then use

- A single ladle and a single spatula hang on the west kitchen wall beside the pantry and sink. Tapping a tool equips it without changing any pot. Distant taps walk closer first.
- With the spatula equipped, tap either nearby pot to stir. The spatula stays equipped and can be used on the other pot.
- With the ladle equipped, tap either nearby pot to scoop. Walk to an empty clay bowl and tap to pour. The bowl receives a snapshot of that pot, and the now-empty ladle remains equipped. An empty ladle cannot fill a bowl.
- Put down/Escape returns a tool to its hook. Taking an ingredient switches the hand back to that ingredient. A carried bowl must be put down or served before equipping a tool.
- Dragging a wall tool does not cook. The old per-pot spoon/ladle action icons have been removed. Circular burner knobs remain per-pot.

## Model feedback

Ingredients use their existing artwork in the model's hand. The same utensil drawing appears either on its wall hook or in the hand, with filled ladles showing broth. Carried bowls show their soup, and rinsing shows a cloth. The carrying arm holds its pose while the player walks. Drops and pour streams start at the model's hand.

The visible in-hand text readout has been replaced by the model artwork. A visually hidden description remains for assistive technology, alongside the Put down control and normal action feedback. Shared held-item descriptors keep model rendering and wall-hook availability synchronized. Cooking ripples and a pour stream provide action feedback without drawing duplicate floating utensils.

## Verification

Coverage includes equip-before-use, both pots using the same utensil, range guards, empty-ladle rejection, occupied-bowl protection, retained equipment after pouring, tool return, hand-state rendering, wall-hook visibility, customer-area clearance and whole-floor connectivity. Build and 70 automated checks pass. The existing preview-server test is blocked by loopback `EACCES`; browser and physical-device verification remain pending.
