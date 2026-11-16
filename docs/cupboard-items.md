# Cupboard ingredients: refill, carry and cook

Pantry cards now separate **Refill cupboard** from **Take to cook**. Refilling prepares the cupboard stock without changing what is held. Taking a ready item closes storage and puts it in hand. The same take action is available in the ceiling cupboard. Walk to either pot, an empty prep cup/bin or a filled clay bowl, then tap to add the held ingredient. Existing nearby-use guards, unique prep bins and independent bowl snapshots still apply.

The pantry previously routed every spice-card click to refilling. That prevented the same card from taking a ready spice. The cooking state already supported spices; the interface now exposes taking and using them as separate actions with readiness feedback and ingredient-specific target labels.

## Adding future items

Add the ingredient to `src/ingredients.js` with its usual identity, category, family, color, note and storage fields. Include its SVG at `public/assets/<id>.svg`; the build packages it with the existing ingredients. Cooking, inventory actions, bins, pots, finishing and rendering use the registry rather than a list of supported spice IDs.

| Field | Behavior |
| --- | --- |
| `cupboard: true` | Makes an item available in the ceiling cupboard, including non-spices. |
| `storage: 'cupboard'` | Stores a ready item directly in the cupboard. |
| `refillFrom: 'pantry'` | Requires a refill from the named reserve storage and exposes that source's refill action. Other existing storage names also work. |
| `refillFrom: null` | Starts ready without requiring refilling. |
| `spice: true` | Retains the existing default of cupboard availability with pantry refills when `refillFrom` is omitted. |

A non-spice item with `cupboard: true` and no refill source is ready by default. Refillable items appear both at their reserve source and in the cupboard. `inventoryActions` generates their take/refill buttons; `useStorageItem` validates membership, readiness, action and player proximity before changing state. `refillSpice` and `readySpices` remain compatibility aliases for the generic cupboard state.

## Verification

Tests cover separate refill/take actions, both current spices carried through nearby storage, prep cups, both pots, filled bowls and serving, as well as future spice and non-spice registry fixtures. Invalid storage actions, wrong refill sources, unready items and distant interactions are rejected. The build and 65 checks pass; the preview-server check remains blocked by loopback `EACCES` in the execution environment. Browser and physical-device verification remain pending.
