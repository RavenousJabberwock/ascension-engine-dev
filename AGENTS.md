<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.
<!-- LOVABLE:END -->

## Architecture

- Forging uses JSON recipes and pure core/forging.ts for consistent costs. Caravan risk is registry-driven; core/caravans.ts saves losses and settles claims once to prevent rerolls.

- Dynasty uses estate.dynasty and core/dynasty.ts; registry laws share core/succession.ts for previews/deaths. Chosen heirs override laws; sleep persists party order for reload safety.

- Shop, pack and equipment item details share core/itemDetails.ts and play/ItemDetails.tsx; resolve registry definitions and saved enchantments on display instead of copying properties into inventory or interface-specific lists, so content changes remain consistent.

- Investment tracking derives calendar dates and portfolio totals in core/investments.ts; optional exchange settlement and transaction arrays retain accounting without parsing the capped narrative ledger or breaking older saves.

- Faction diplomacy and council decrees use pure core/politics.ts transitions, JSON factions/decrees, and optional estate.politics; guild quest favor feeds standing without changing guild ranks, and dawn-only grant payments prevent duplicate rewards.

- Seeded frontier generation lives in core/frontier.ts with JSON generation pools; optional estate seed/count fields regenerate namespaced registry content before store notifications, keeping imports, reloads, generated loot, and contracts consistent without saving arbitrary registry overrides.

- Quest definitions live in the quests JSON registry; pure core/quests.ts helpers evaluate optional estate journey history and existing inventory/pets, consuming deliveries and recording claims atomically so saves cannot duplicate rewards.

- Navigable adventure sessions and turn battles are pure transitions in core/adventure.ts, with ROT.js visibility and authored adventures JSON; optional estate fields persist sessions and pets so old saves load and mid-battle reloads do not reroll.
- The world atlas derives biome groups and filters from biomes/adventures JSON via core/atlas.ts; gathering and shrine landmarks use the existing saved cleared-tile list so reloads cannot duplicate rewards.
- Battle pets use dedicated estate records and core/pets.ts, separate from household followers; species stats and evolutions are registry content so pet balance and roster changes need no UI edits.
- Journey recovery uses item `battle` blocks and core/battleItems.ts for both turn commands and travel; spell `battle` blocks define tactical effects independently of estate effects, preserving shared content and old potion ids.

- Ascension Engine game code lives in `src/game/`: `engine/` (types, fixed-timestep loop), `core/` (entities, world, lineage, crafting, combat), `registries/` (JSON content registries + mod hooks, data in `registries/data/`), `sim/` (async delta-ticker), `persistence/` (localStorage + JSON export/import), `state/` (observable store), `components/` (React shell). The loop, store, and core systems are framework-agnostic; React binds via `useSyncExternalStore` — keeps game logic testable and decoupled from rendering.
- Game content (races, items, events, tiles) is data-driven via JSON registries loaded in `registries/bootstrap.ts`; new content goes in `registries/data/*.json`, never hardcoded in components.
- The full game spec is at `docs/ascension-spec.md`; section numbers in code comments refer to it.

- Character portraits are either procedurally drawn from appearance data or stored as a downscaled image inside the character record, so saves stay self-contained JSON with no external files.
- Early-game estate loop (gold, day, energy, manor rooms, jobs, market, training) lives in `src/game/core/estate.ts` as pure functions over `EstateState`; jobs and rooms are JSON registries — keeps balance tweakable without touching UI.
- Expeditions and captives live in `src/game/core/expedition.ts` as pure functions; locations and enemies are JSON registries — combat balance stays data-driven.
- The authored region uses the mapSites JSON registry; pure helpers in core/region.ts add compatible world defaults and record expedition visits in the existing save payload, keeping old saves playable.
- Town landmarks use the townSites JSON registry and open existing town services or expeditions; map selection is presentation-only so no save migration or duplicate economy is needed.
- Equipment lives in src/game/core/equipment.ts; gear stats sit in each item's `equip` block in items.json and Character.equipment is optional — new gear needs no code and old saves load. Items may carry a `grade` (crude/standard/fine/masterwork/legendary) for display and price signaling; absent means standard.
- Household duties use the assignments JSON registry and pure core/assignments.ts helpers; endDay resolves optional estate assignment orders before nightly recovery so rewards persist in existing saves and cannot use tomorrow's energy.
- Daily household choices live in the events JSON registry and core/dailyEvents.ts; optional estate fields persist pending visitors, while endDay draws after recovery so choices never duplicate on reload.
- Regional conditions use the worldEvents JSON registry and core/livingWorld.ts, advancing only at estate dawn; prices and news live in optional estate save fields so reloads never reroll markets and older saves retain base prices.
- Household lineage (marriage, heirs) uses pure core/family.ts over existing Character.kinship links, so no save migration is needed.
- Household social activities use the socialActivities JSON registry and pure core/social.ts; optional estate bonds store unordered character pairs and last activity day, and mentorship uses ordinary class progress so saves preserve daily limits and learning.
- Household renown and noble titles are derived in core/renown.ts from existing journey, quest, room and pet progress, with title thresholds in the titles JSON registry; no save fields so old saves gain titles instantly.
- Seasons are derived from estate day via core/seasons.ts and the seasons JSON registry, stacking with regional price multipliers; no save fields so old saves gain seasons instantly.

- Port freight uses optional passage cargo blocks and vessel hold capacities with pure core/portTrade.ts; locked cargo prices and a settled-day marker live in the saved voyage, and cargo income precedes due-loan collection so reloads cannot repay twice or trigger a false default.

- Connected rival campaigns use core/rivalCampaigns.ts over optional RivalRecord grudges/pacts and rivalStances JSON; rivalMoves.ts locks stance damage and reckoning text at issue, retaining legacy defaults so reloads and content edits cannot reprice an existing challenge.

- Household stewardship uses stewardPolicies JSON and pure core/stewardship.ts over optional estate.stewardship; endDay applies standing orders before duty settlement and size strain after recovery, and previews reuse the same planner so screens and nightfall cannot disagree.
