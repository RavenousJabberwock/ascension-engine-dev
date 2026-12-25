# Completed milestone — household exports and cohesive discovery

All tasks below are complete. Existing gameplay and economic rules are unchanged.

- [x] Add an on-demand household CSV export for offline roster comparison: identity, age/lifespan, attributes, condition, classes/progression, traits, duties, gear and kinship where supported by saved records. Use readable names and spreadsheet-safe escaping; exclude embedded portrait data.
- [x] Make the same roster export discoverable from the household/character area, Assignments and save/options controls rather than introducing different exports at each entry point.
- [x] Add the Lord's Morning Desk: a unified briefing for pending decisions, overnight reports and rival news, with direct links to the relevant screens. Show existing actionable state first; do not invent reports or reveal undiscovered locations.
- [x] Reorganize navigation into Dynasty & Household, Manor & Commerce, World & Frontier, and Grand Realm; preserve access to every existing activity and provide clear selected-screen context.
- [x] Add contextual cross-links between related household, trade, exploration and political screens, using real saved relationships and clear empty/locked states.
- [x] Design the desk to surface consequence-driven story hooks; identify follow-on active rival moves and cadet-house appeals without presenting unimplemented NPC simulation as available.
- [x] Verify CSV contents/escaping and downloads, desk links and reports, keyboard access, phone layout, and save/reload compatibility; update the feature inventory with actual results.

Direction: prioritize emergent stories, NPC opposition and large-scale management challenges over correcting late-game wealth imbalance. Active rival maneuvers and cadet-house appeals remain follow-on story work, not part of this presentation milestone.

Verification: 412 tests across 65 files passed; fresh build OK. Live CSV download/parse, desk and contextual links, keyboard controls, all 32 old screens, normal dawn, export/import, Continue/reload and 390px layout passed without browser errors. Real-device iOS sharing remains unchecked.

## Follow-on story direction

Saved rival maneuvers that react to player land/renown and cadet-house appeals are the next bounded story opportunities. No work is pending within the completed discovery milestone.

## Completed milestone — overseas freight

- [x] Add cargo capacities and eight route-bound freight offers.
- [x] Add upfront purchase, locked arrival payment and optional loading challenge.
- [x] Keep passenger travel independent and settle income before due loan collection.
- [x] Test capacities, costs, challenge bounds, saves and one-time settlement.
- [x] Play loading, arrival, reload and phone layout.
- [x] Update feature inventory and implementation checklist.

Prior landowner petitions and dynasty-depth milestones are complete. Broader priorities remain in docs/feature-inventory.md.

All overseas-freight tasks are complete: 399 checks across 63 files passed, fresh build OK, and live loading/cancel, export/import, Continue/reload, arrival and phone-layout checks passed. Freight hazards, autonomous port markets and long-campaign balance remain future milestones.
