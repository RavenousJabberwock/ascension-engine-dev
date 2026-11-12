# Core module notes

- Laboratory alchemy lives in `src/game/core/alchemy.ts` (brew, useItem); recipes are a JSON registry and consumable effects sit in each item's `use` block — new potions need no code.
- Class progression (xp, mastery, prestige unlocks) lives in `src/game/core/progression.ts`; prestige requirements come from classes.json `requires`.
- Magic lives in src/game/core/magic.ts; spells are a JSON registry, tomes teach them via an item's `teaches` field (spell ids live in Character.skills), attack spells add expedition damage, utility spells (cure/calm/buff) cast from the Arcanum tab.
- Enchanting lives in src/game/core/enchanting.ts; enchants are a JSON registry recorded on the optional `EstateState.enchants` map (item id -> enchant ids), and gearBonus takes the estate to include them — old saves load with no enchants.
- Follower creation lives in src/game/core/followers.ts; follower types are a JSON registry (golems, familiars, undead, constructs, plants, living spells) producing ordinary Characters with loyalty/obedience 100, gated by lab level, gold, reagents and spare beds.
- Raids: core/defense.ts, rolled in endDay; optional estate.defense keeps old saves loading.
- Rival houses: core/rivals.ts; rival renown derived from day minus saved setbacks in optional estate.rivals.
