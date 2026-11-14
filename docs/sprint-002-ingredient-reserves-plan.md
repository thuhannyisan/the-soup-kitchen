# Sprint 002 continuation: ingredient reserves

Update, 14 November 2026: the user's later three-storage decision supersedes the two-storage allocation below. Fridge holds chilled ingredients; pantry holds vegetables, fruits, dry goods and bulk spices; ceiling cupboard holds ready spices and future special items. Milk brings the proposed Earth test stock to 32. See `sprint-002-reserves-implementation.md` for the implemented state and validation limits. The remaining text preserves the earlier proposal.

Status: proposed implementation plan, 13 November 2026. This document does not select fictional ingredients as canon or change gameplay.

## Goal

Turn the existing pantry and refrigerator into browsable reserves of the ingredient families and varieties already discussed. A stocked item must be selectable, usable in either main pot, assignable to a prep bin, usable as a finishing addition, and recognizable in portions and serving records.

The player-facing milestone is a stocked kitchen that can support future cooking experiments. Soup qualities and customer preferences have not been decided.

## Evidence and source limits

- Current source: `src/state.js` contains Carrot, Mushroom, Tomato, Onion and Herbs. Pantry: Tomato and Onion. Refrigerator: Carrot, Mushroom and Herbs.
- Current workflow: `src/KitchenWorkspace.ts` supports unlimited supplies, four prep bins, two independent pots and five finishing bowls.
- Uploaded source: `Soup_Kitchen_Ingredient_Registry_v1(1).xlsx`, Library ID `libfile_4c539c9212c88191b876aad5e77f604c`.
- Earlier conversation described the registry as 41 Earth references, 95 fictional proposals and zero canon selections. Its rows could not be read or downloaded during this planning session. These counts and recovered names are conversation evidence, not a completed workbook audit.
- Thirty named Earth anchors were recovered from the discussion. The proposed 31-item baseline below combines those anchors with the current generic Herbs item; it is not the complete 41-reference registry.
- Fictional varieties were left for the user to choose. They remain proposals.

## Proposed scope

Build a catalogue and stock the Earth baseline in two reviewable batches, then add a user-selected fictional batch. Keep the pantry, fridge and existing four bins. Supplies remain visibly unlimited for this prototype. Purchasing, stock depletion, spoilage, preparation mechanics, customer systems and flavor simulation require separate design decisions.

## 1. Reconcile the registry before expanding the manifest

Read all source sheets when file access is available. Preserve original IDs, spelling, descriptions, family relationships and selection statuses. Check duplicates, aliases and any existing conflict/review queue. Reconcile the full Earth list against the 30 recovered anchors and the five implemented ingredients.

Produce a single working manifest with explicit source references. Do not infer fictional traits or storage from names alone. Missing descriptions and ambiguous storage remain review items. Preserve registry content and identity if it is later edited.

Completion: every source entry has an accounted-for status; the user can distinguish original proposals from implementation choices.

## 2. Define the catalogue and availability separately

| Field | Purpose |
| --- | --- |
| Stable ingredient ID | Keep existing five IDs; portions and logs refer to these identities |
| Display name | The actual selected ingredient or variety |
| Family ID and category | Group relatives without treating category labels as selectable food |
| Variety / reference description | Distinguish ordinary, real-world and fictional varieties using verified source descriptions |
| Storage and stocked form | Pantry or fridge for the form stocked in this prototype |
| Source reference | Registry sheet/row/ID when verified; conversation recovery marked explicitly until then |
| Selection status | Proposed or selected for testing; canon approval is recorded separately if given |
| Build availability | Whether the current build actually stocks the item |
| Visual asset and fallback color | Recognizable inventory image and soup appearance |

Catalogue records must not create inventory buttons until they are available in the build. Keep unselected fictional proposals in the design catalogue. No flavor scores, rarity levels, prices or unlock requirements are assigned in this increment.

Generic Mushroom and Herbs remain the existing prototype ingredients. Later specific varieties must receive distinct identities rather than silently changing old ingredients' meanings.

## 3. Proposed Earth stock: 31 items

This is a proposed test manifest, subject to source reconciliation. Storage describes the stocked form in this game increment.

| Section | Items | Storage |
| --- | --- | --- |
| Meat, seafood and eggs | Chicken, Beef, Pork, Fish, Shrimp, Egg | Fridge |
| Chilled produce | Carrot, Celery, Leek, Cabbage, Mushroom, Strawberry, Herbs | Fridge |
| Whole produce and aromatics | Potato, Sweet potato, Onion, Garlic, Ginger, Pumpkin, Tomato, Lemon, Coconut | Pantry |
| Dry grains and legumes | Rice, Wheat, Barley, Corn, Peas, Lentils | Pantry; dry forms |
| Seeds and seasonings | Sesame, Black pepper, Tamarind | Pantry; dried tamarind |

Total: 18 pantry items and 13 fridge items. Preserve current storage assignments. Preparation is abstracted: stocking a whole or dry form does not add chopping, soaking or processing requirements.

Batch A: keep the current five and add Chicken, Beef, Pork, Fish, Shrimp, Egg, Garlic, Ginger, Potato and Rice. Total: 15. This covers protein, seafood, roots, aromatics, fungi, produce, herbs and grain using a manageable first art/data batch.

Batch B: add the remaining 16 proposed Earth ingredients, reaching 31. Reconcile any additional Earth references from the workbook before declaring the Earth catalogue complete.

## 4. Organize the reserves

- Open the existing physical pantry or fridge to browse only items stocked there.
- Group items into categories; show an ingredient name and image on each item.
- Show varieties within their family once multiple available varieties exist. A family is a browsing group, not an extra ingredient.
- Provide name search when the full baseline is stocked; search names and family labels within the open storage.
- Keep selection visible when changing sections. Preserve direct-to-pot and prep-bin routes.
- Each prep bin references the same ingredient identity as storage. Stock, replace and clear remain deliberate actions, with unlimited prototype refills.
- Provide keyboard/touch equivalents. A larger catalogue must remain browsable without requiring all icons to fit on screen simultaneously.

## 5. Add fictional varieties after selection

Recovered poultry proposals: Reedhen, Stoneclaw, Cloudfowl, Cliffhen, Pebblehen and Crownfowl. The real-world comparison included commercial white chicken and black chicken. Real-world variety selection is also explicit; it must not be silently conflated with fictional varieties.

| Family | Recovered proposals |
| --- | --- |
| Roots and tubers | Wheelroot, Knuckletuber, Lattice Yam, Bellroot, Threadroot |
| Vegetables and aromatics | Fanbulb, Beadgarlic, Ribleaf, Cupcabbage, Spoonstem |
| Fungi | Hearthcap, Slatecap, Threadveil, Drumstem, Pearlcluster |
| Fruits and berries | Cupberry, Beadmelon, Foldplum, Shellberry, Ribbonfruit |
| Grains and legumes | Ribbonrice, Fanmillet, Pocketbean, Clusterpea, Shellgrain |
| Seeds and seasonings | Frillseed, Spiralpod, Barkseed, Puffpepper, Saltleaf |

These are recovered proposal names, not the full fictional manifest. Source descriptions must be recovered before selecting or implementing them. The intended direction is ordinary biological relatives across universes. Do not invent magical effects to distinguish them.

Proposed first fictional batch: six user-selected varieties spread across several families. Six is a planning suggestion, not an agreed cap. Confirm names, original traits, stocked forms and storage; then add data and recognizable assets through the same pipeline as Earth ingredients.

## Implementation order and completion gates

| Stage | Deliverable | Completion gate |
| --- | --- | --- |
| A: source reconciliation | Verified manifest and review list | All source rows accounted for; proposed and selected entries distinguished |
| B: catalogue foundation | Separate ingredient data, family/category structure and build availability | Existing five IDs and all existing kitchen actions continue working |
| C: first stock | Batch A: 15 ingredients with usable images | Every item can pass through storage, bin, both pots, bowl and serving record |
| D: baseline reserves | Batch B: 31 ingredients with sections and search | Counts match manifest; every item reachable; no unintended duplicates |
| E: selected varieties | First agreed fictional batch | User selections and verified descriptions preserved; relatives remain distinguishable |

Suggested implementation branch: `feature/sprint-002-ingredient-reserves`. Review the existing divergence between local main and GitHub before publishing; preserve both histories.

Expected source boundaries: a dedicated ingredient catalogue replacing the inline definitions in `src/state.js`; inventory rendering in `src/main.ts`; storage presentation in `index.html` and `src/style.css`; ingredient assets and asset lookup. Adapt `src/KitchenWorkspace.ts` only where grouping and selection require it. Keep cooking state separate from catalogue metadata.

Verification should cover unique IDs, valid family/storage references, availability filtering, source counts, selection across categories, stocking/replacement, additions to either pot, and ingredient identity through portion snapshots and serving records. Run existing tests and build. Browser-check representative items from every category and distinct varieties on desktop and narrow screens.

Success: the player can browse stocked reserves, recognize and select ingredients and varieties, organize four prep bins, and use every stocked item throughout the existing kitchen workflow. Source audit and fictional selection are explicit outstanding dependencies, rather than guessed content.
