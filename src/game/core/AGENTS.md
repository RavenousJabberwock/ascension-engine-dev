# Core module notes
- Farming uses farms JSON and pure core/farming.ts; optional estate.farming keeps plots, separate harvest stock, investment accounting and dawn markers to prevent repeated yields or sales.
- Hidden refuges are adventures JSON discovered at authored exploration coordinates through core/refuge.ts; atlas and journey starts share discovery gates, and claimed sessions provide safe recovery without advancing dawn or rolling ambushes.
- Campsite ambushes reuse adventure turn battles only on ordinary ground; restored units and the camp-used marker save with the encounter, preventing reload rerolls and duplicate leader rewards. Gathering challenges use existing landmark claims, so skipping preserves normal rewards and claims remain one-time.
- Tavern invitations, table balance and dialogue use tavern JSON and pure core/tavern.ts; optional estate.tavern saves dawn checks, finite wagers, winnings and collector claims so reloads never repeat settlements. Challenges only offer a capped optional advantage to normal wagers.
- Chatter uses JSON dialogue pools and pure core/chatter.ts; home conversations and per-turn battle speech markers persist without changing economy, affinity or combat stats, so reloads cannot repeat a limited interaction.
- Passenger travel uses JSON travelRegions/passages and core/travel.ts; paid fares and arrival dates persist in optional estate.travel, dawn settles once, and adventure starts enforce the current region. Household services remain remotely managed; return berths prevent stranding.

- Regional cargo uses tradeMarkets JSON and pure core/caravans.ts; optional estate.caravans reserves supply and settles after dawn prices. Dispatch saves ambush losses and premiums so reloads never reroll; settlement removes due orders atomically, includes claims and premiums in profit, and treats legacy missing losses as zero.

- Laboratory alchemy lives in `src/game/core/alchemy.ts` (brew, useItem); recipes are a JSON registry and consumable effects sit in each item's `use` block — new potions need no code.
- Class progression (xp, mastery, prestige unlocks) lives in `src/game/core/progression.ts`; prestige requirements come from classes.json `requires`.
- Magic lives in src/game/core/magic.ts; spells are a JSON registry, tomes teach them via an item's `teaches` field (spell ids live in Character.skills), attack spells add expedition damage, utility spells (cure/calm/buff) cast from the Arcanum tab.
- Enchanting lives in src/game/core/enchanting.ts; enchants are a JSON registry recorded on the optional `EstateState.enchants` map (item id -> enchant ids), and gearBonus takes the estate to include them — old saves load with no enchants.
- Follower creation lives in src/game/core/followers.ts; follower types are a JSON registry (golems, familiars, undead, constructs, plants, living spells) producing ordinary Characters with loyalty/obedience 100, gated by lab level, gold, reagents and spare beds.
- Raids: core/defense.ts rolls at dawn into optional estate.defense.pending; players fight via startRaidBattle (adventure session with `raid` flag) or auto-resolve, and sleeping auto-resolves so raids never linger or duplicate.
- Rival houses: core/rivals.ts; rival renown derived from day minus saved setbacks in optional estate.rivals.
- Artifacts: unique items with an `artifact` block in items JSON, rolled by core/artifacts.ts after battle victories and recorded in optional estate.artifactsFound so each drops once per save. Town jobs with a `battle` block can be fought via startJobBattle (adventure session with `job` flag).
- Bonds: JSON bonds registry; holdings in optional exchange.bonds, paid out by advanceExchange at dawn so maturity never duplicates on reload.
- Longevity consumables use item `use` lifespan/rejuvenate/immortal fields; immortality sets maxLifespan to IMMORTAL_LIFESPAN so no new save field.
- Ageing: core/ageing.ts applies yearly age statuses and resolves deaths as one batch before selecting a surviving heir; core/dynasty.ts records settlement, returns worn gear and clears departed duty/energy records. party[0] is head of house; adulthood uses family.ADULT_AGE.
- Childhood: newborn heirs carry a strenuous-blocking Child status that applyAgeStatus keeps until ADULT_AGE, so no save field is needed.
- Battle morale: non-leader enemies at or below ROUT_MORALE flee on their turn (hp 0 + fled flag, counted as defeated); a fallen foe lowers the others' morale. Optional unit fields keep mid-battle saves loadable.
- Flight: chasm tiles ("~") in adventure grids need a party unit with `flies`, set from wing-graft `flight` effects or races JSON `flight`; optional unit field keeps old saves loadable.
- Journey cost: journeyCost applies stables mounts (-10%/level) then a healthy flyer's quarter-off; atlas and journey start both use it so they always agree.
- Storage: core/storage.ts derives carry space from base + item `storage` blocks + storeroom room level; buying respects space, loot may overfill but blocks new journeys. Tents (`camp` blocks) restore once per journey via optional adventure.camped.
- Mini-games: optional, skippable timing games score via pure core/minigames.ts and only add a capped bonus to existing rolls (doJob bonus param), so automatic play stays fully viable and no save field is needed.
- Lending: pure core/lending.ts over optional estate.lending; one loan at a time; credit score (renown + repay history) sets a rate locked on the loan; interest and due-day collection settle at dawn via loan.lastDay so reloads never double-charge.
- Short selling: pure core/shorts.ts over optional exchange.shorts; sale proceeds plus collateral stay locked so margin calls never take more than posted; dawn settles once via exchange.shortsDay.
