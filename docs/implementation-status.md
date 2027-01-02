# Ascension Forge — implementation checklist

Updated for the perils-of-the-crossing milestone. The maintained inventory is [feature-inventory.md](feature-inventory.md); use it for current scope, counts and remaining priorities. “Implemented” means a playable system exists; it does not mean the final game is complete or fully balanced.

## Implemented

- [x] Perils of the crossing: seven JSON sea/airship hazards rolled once at boarding and saved with the voyage; hidden until met, one day to give orders from any screen or the Morning Desk, and a free default at the next dawn before cargo payment, loan collection and landing. No boarding battles yet.
- [x] Finance and job consistency: one dividend calendar, one short-sale dawn forecast shared by settlement and both finance screens, and one town-job eligibility and completion rule shared by ordinary work, the mini-game and job fights.

- [x] Household CSV roster: one readable, spreadsheet-safe 36-column export shared by Morning Desk, Household, Family, Assignments and save controls; existing saved identity, abilities, progression, condition, duties, lessons, enchanted gear and known kinship. Portraits and non-household rows are excluded.
- [x] Lord's Morning Desk: real pending decisions, current/overnight reports and derived rival standings with direct screen links; default on Continue and after the normal sleep transition. No hidden-destination leaks or invented NPC moves.
- [x] Cohesive navigation: four domains, selected-screen context and related-screen links; all 32 existing screens remain reachable, with adventure restrictions preserved.

- [x] Owned-vessel port freight: eight sealed-cargo offers, 12/30/8-crate holds, shared affordability and loading limits, upfront cargo purchase, locked arrival payment and optional stowing challenge (up to 5% extra payment). Saved one-time settlement precedes due loan collection; passenger travel and free return berths remain independent. Crossings can meet saved perils that delay arrival or cost part of the payment; no dynamic port economies yet.

- [x] Three optional landowner petitions: owned-charter-only morning disputes over water, quarry safety and wharf tolls; atomic gold, faction standing, influence and local unrest effects. Free neutral responses and unanswered expiry carry no penalty; normal dawn and saved alliance/delegation rules remain intact.

- [x] Hidden overseas sanctuary: discovered only by reaching a particular wilderness trail, then shown in the atlas. Claim it on arrival for free, repeatable full health/magic/energy recovery without ambushes. Returning still requires passage to its island and journey energy; staying does not advance the calendar.
- [x] Farming investments: 16 livestock, fruit, vegetable and commercial-crop options, including flax for linen, jute, cotton and tobacco. Farm/pasture levels each provide two investment plots; saved production cycles, daily running costs, separate harvest storage, event/season/weather-sensitive sales quotes and investment/sales ledger. Existing manor farm income is retained.

- [x] Invitation-only tavern back room: occasional saved dawn invitations, three limited wagers, rare 3,000g payouts, optional relaxed/untimed table-reading challenges, retained gambling history and underworld attention. Repeated wins or 500g accumulated profit trigger a repayment demand; pay voluntarily or accept a capped purse seizure and seven-day ban. All stakes use fictional gold, not real money.
- [x] Two-character Awakening: customizable avatar and loyal starting companion; generated portraits and custom image uploads.
- [x] Character content: 66 species, 22 backgrounds, 29 classes across base/prestige/exclusive categories, and 36 bonus/flaw traits. One starting bonus; a second requires a flaw.
- [x] Manor management: starting rooms, nine room types, construction/upgrades, beds, energy, daily recovery, income and upkeep.
- [x] Town economy: ten odd jobs, buying/selling, recruitment, ability training, class experience, mastery and prestige requirements.
- [x] Equipment: slots, extra hand slots for extra arms, five grades, gear bonuses and magical items; 79 authored items.
- [x] Alchemy and magic: fifteen recipes, ten spells, learnable tomes, utility casting, tactical spells, recovery and revival items.
- [x] Workshop: six enchantments and nine created follower types, including undead, familiars, golems, constructs, plants and living spells.
- [x] Equipment forge: twelve deterministic recipes for weapons, armor, shields and magical accessories, progressing from laboratory level 1 to 5 and standard through legendary gear. Materials, gold and energy are consumed together; forging earns class XP. Item properties share the shop/equipment resolver. Enchanted ingredients cannot be reforged and unique artifacts cannot be crafted.
- [x] Biomancy: ability improvements, lifespan changes, stress relief, gender changes and anatomical grafts.
- [x] World and town maps, searchable atlas, nine biomes and 42 authored adventure destinations: settlements, villages, wilderness, camps and dungeons.
- [x] Navigable tile exploration with fog of war, resources, shrines, treasure and encounters.
- [x] Turn-based party battles: attacks, guard, spells, items, fleeing, weakened-foe capture and battle pets; saved mid-battle state.
- [x] Automated expedition combat helpers with enemy morale breaks, interrupted escapes, wounds and captives; captive selling. The current destination buttons primarily enter navigable adventures.
- [x] Eight battle-pet species, taming, training, evolution and battle participation.
- [x] Seeded frontier generation: additional maps, NPCs, hireable companions, graded gear and local contracts restored from saved generation data.
- [x] Quest journal: acceptance, progress tracking, prerequisite chains, deliveries and one-time rewards; 22 authored quests plus generated contracts.
- [x] Five organizations with quest-earned favor and positions; seven noble title tiers, household renown and market discounts.
- [x] Eight political factions with quest-informed standing, envoys, material offerings, influence, incompatible alliances and council seats. Three council decrees grant temporary market relief, estate funding or protection from rival price pressure.
- [x] Household assignments, bonds, shared activities and mentorship.
- [x] Contextual household conversations at the hearth, saved daily history and automatic dawn chatter. Battle participants exchange attack/guard/spell remarks, enemy jeers and low-health warnings; household actors can taunt enemies, rally allies or warn allies once per turn without spending the turn or changing stats.
- [x] Marriage, parent/child links, heirs and basic ability/graft/skill inheritance.
- [x] Yearly ageing, elder/failing health stages, lifespan deaths, chosen adult heirs, automatic bloodline succession, permanent succession history and household memorials; surviving heirs retain estate assets and departed gear returns to the pack.
- [x] Five selectable succession laws: partitioned inheritance, eldest adult child, youngest adult child, household seniority and merit (base intellect + willpower + charisma). Chosen adult heirs override the law; previews and death settlement share selection rules, and succession history records the law used. Old saves default to eldest bloodline; existing laws leave assets undivided. Partition divides the purse among the successor and other adult children, who leave as cadet houses; property stays with the successor.
- [x] Daily visitors and household choices; regional news and temporary trade conditions.
- [x] Four 90-day seasons, daily saved weather, seasonal/weather market effects and weather-sensitive expedition risk.
- [x] four annual seasonal festivals, one on day 45 of each season (absolute days 45, 135, 225 and 315). Choices cost resources or improve household wellbeing; claims survive reload and cannot repeat that year. The Market shows the next festival.
- [x] Stock exchange: six company shares, buy/sell orders, brokerage fees, holdings, price history, dividends and a ledger. Quotes react at dawn to events, seasons and player actions.
- [x] territorial governance: three hereditary land charters gated by faction standing, influence and gold; development to level 3, stewardship/tax relief/heavy levy policies, unrest strikes, weekly local goods, dawn-only net income and preservation through succession.
- [x] Caravan protection: route risks of 8–25%, saved ambush outcomes, half-cargo losses rounded up, and optional insurance costing 10% of cargo purchase cost rounded up. Claims reimburse lost cargo at purchase cost, excluding freight and missed profit. Older in-transit orders remain risk-free; the trade ledger includes premiums and claims. A household member can personally escort for 20 extra energy; an ambushed escorted order waits at arrival for a saved turn battle. Victory preserves all cargo, while defeat, fleeing, yielding or Recall Nexus retreat keeps the predetermined losses and insurance claim.
- [x] Regional caravan trade: four trading posts with six commodities, distinct bid/ask spreads, limited daily source supply, freight and preparation costs, one-to-three-day deliveries, arrival-day sales, profit estimates and a persistent realized-profit ledger. Regional quote CSV export is available; trade activity also affects stocks.
- [x] Investment exposure: current loan debt and locked-rate maturity estimate, short positions with net broker equity, fees and margin risk, separate upcoming obligations and estimated net financial value; no settlement behavior changes.
- [x] Moneylender credit-based loans and collateralized short selling with daily fees, dividend obligations and dawn margin calls.
- [x] Storage bags, storerooms, journey tents, optional campsite ambushes and optional skippable mini-games across jobs, shopping, training, crafting, pets, foraging and tavern tables.
- [x] On-demand CSV downloads for shop inventory, market prices, stock quotes and portfolio holdings.
- [x] Independent character recall anchors on the regional map and automatic Recall Nexus rescue on defeat, with temporary strain.
- [x] Debug drawer: economy, recovery, status, experience, supplies, laboratory and event controls.
- [x] Browser autosave, continuation and editable JSON save import/export.
- [x] Abstract fade-to-black handling for discreet events; no explicit visuals.
- [x] Data-driven JSON content registries and internal mod-injection hooks.
- [x] Owned fleet: three commissionable ships/airships, custom naming and departure counts, shared owned fares/timing on existing passages; free return berths remain free.
- [x] Book of Deeds: 29 optional goals, current progress, unfinished filter and dismissible session notices; no rewards, permanent claims or activity gates.

- [x] Six optional childhood upbringings with annual tuition from age 6, capped ability gains, pause/change retention and missed lessons when unaffordable.

## Partial — playable foundations, more depth needed

- [ ] **Dynasties/genetics:** family links, basic inheritance, ageing, deaths and chosen-heir succession exist; newborn heirs now grow up yearly (child status until 16); full genetic modeling remains unfinished; close-kin unions are allowed (pure lines) with compounding heir weakness.
- [ ] **Political power:** favor, guild positions, noble ranks, rival houses, faction alliances and council decrees exist; comprehensive laws, political marriages and succession remain unfinished.
- [ ] **Organic role paths:** class mastery and registered prestige requirements work, but emergent Monarch/Dictator/Holy Figure/Merchant Baron paths are not a complete system.
- [ ] **Character rewriting:** existing biomancy is a subset; species changes, broad skill removal/editing, personality, alignment, orientation and loyalty/obedience rewriting remain unfinished.
- [~] **Graft mechanics:** extra arms affect slots and hardened skin affects defense; wings and winged species fly the party over journey chasms and cut overland journey energy by a quarter.
- [x] **Recall freedom:** voluntary instant recall from any journey or battle by using a Recall Nexus, and a laboratory recipe (2 soul shards + 2 glowcap) to craft them cheaply.
- [~] **Psychological combat:** shaken enemies flee manual battles and fallen foes shake the rest (leaders stand firm); formation breaking and interrupted escapes remain.
- [ ] **Living world:** dawn events, market shifts, weather and stocks work; autonomous NPC schedules, independent settlement economies, faction conflict and off-screen dynasty simulation do not.
- [ ] **World scale:** four lands are playable (Hearthlands, Tideglass Isles, Sunreach, Cloudspire Island) with eight ship/airship passages, saved fares, dawn arrivals, free homebound berths and six overseas destinations. Owned sea vessels and airships now save fares/crew wages, reduce crossing times and retain custom names/voyage counts. Still unfinished: procedurally populated continents, port-gated caravans and free-roaming sailing.
- [ ] **Crafting:** brewing/enchanting/follower creation and twelve equipment-forging recipes work; recipe discovery, dedicated smithing facilities, and a broader material economy remain unfinished.
- [x] **Modding:** player-facing Mod Workshop imports/enables/disables/removes namespaced JSON packs, with an example download and declarative dawn/job/victory scripts. Enabled packs travel in saves. Arbitrary JavaScript, dependency management and a full editor are intentionally not included; see [modding.md](modding.md).

## Not implemented yet

- [x] Cadet branches and partitioned cash inheritance: voluntary adult kin departures with endowments, saved 30-day tribute and fifth succession law. Independent branch families, land division and returning founders remain future depth.
- [ ] Autonomous off-screen NPC life cycles, trade routes, faction wars and macroeconomic delta simulation; the ticker/world foundations are scaffolding, not the complete simulation.
- [x] Manor defense: dawn raids with Debug perfect-defence toggle.
- [x] Rival houses: three rivals with growing renown, rumour schemes, and price pressure when they outrank you. Active saved maneuvers target real charters, allied delegations or renown; three-day deadlines, influence counterplay, paid mediation, free refusal and one-time consequences are accessible through Politics and the Morning Desk. Saved grudges now connect maneuvers into escalating feuds and authored vendetta reckonings; peace envoys and 30-day pacts offer alternatives, rumours can betray a pact, and issued damage remains locked.
- [x] Household stewardship: free appointed steward, five standing policies, nightfall preview, personal-order protection, bulk duty orders, roster filters and duty forecast. Gentle strain adds 2 nightly stress per resident beyond the management span; no income or desertion penalties.
- [x] Cadet-house stories: three authored letters for relief, titles and rival feuds; saved targets/costs/deadlines, full support, compromise and free refusal. Family ties alter tribute, gifts mend estrangement, titles and full relief retain branch progress. Letters appear at the Morning Desk and Family; visitors and rival challenges remain independent.
- [ ] Full diplomacy and faction-driven access to locations; hostile standing, incompatible alliances and council petitions now work.
- [~] Town shops and trading routes: regional commodity spreads, contracted arbitrage, reserved cargo, insurance and personally escorted turn-battle defences work. Fully independent town shop stock and additional route hazards remain unfinished.
- [ ] Exchange commodity contracts and derivatives (physical caravan commodities, company stocks, short selling with collateral and margin calls, three fixed-term bonds and credit-based moneylender loans work).
- [ ] Cloud accounts, cross-device saves and multiplayer; saves currently stay in the browser or exported files.
- [ ] Final balancing, extensive narrative/dialogue content and release-wide accessibility/performance testing.

## Suggested next milestones

1. Genetic depth and childhood stories beyond optional upbringings.
2. Expand regional caravan markets with additional route hazards and port connections; trading-post reputation now works.
3. Land-related political events, cadet family simulation and divided lands beyond the implemented purse partition.
4. Autonomous faction/NPC simulation and deeper diplomacy.
5. A connected multi-continent world with islands, ports, sea-vessel voyages and airship travel; staged around saved travel routes before full procedural world population.

## Verification for this update

- Household stewardship: **490 tests across 69 files passed**; build OK. Live appointment, strain figures, preview, personal orders, bulk orders, filters, nightly settlement, export/import, Continue and 390px fit passed. Larger-than-manor management and long campaigns remain untested/future work.

- Connected rival campaigns: **468 tests across 68 files passed**; fresh build OK. Live exact-cost envoys/pacts, cooldown, peaceful dawn, pact betrayal, imported reckoning, keyboard counter, post-reckoning peace, free feud refusal, deadline settlement, JSON exports, Continue/reload and legacy-save loading passed. Desktop/390px screenshots reviewed with no overflow or browser/request errors. Pact expiry, rival rotation and council/prestige effects have automatic coverage; long campaigns, independent NPC economies and large-scale management remain future work.

- Cadet-house appeals: **450 tests across 67 files passed**; fresh build OK. Live dawn letters, desk→Family, full support, compromise, keyboard refusal, exact costs/capital/ties, title sponsorship and real rival feud, JSON export/import, Continue/reload, one-time expiry, estranged tribute and once-per-day gifts passed. Desktop/390px letter screenshots were reviewed with no overflow or browser errors. Rotation, paid blocking, mod validation and tribute ordering are automatically covered; independent branch generations and multi-stage rival campaigns remain future work.

- Active rivals: 429 tests across 66 files passed; fresh build OK. Live Varrow challenge creation, desk link, counterplay, mediation, keyboard refusal, exact consequences, deadline dawn, exported-file import and Continue/reload passed without browser errors. 390px controls and page-width checks passed, but the screenshot was not retained for visual review. Lisle/Morrow and rival rotation have automatic coverage; full campaigns, cadet appeals and rival battles remain future work.

- Household export/discovery: all 412 tests across 65 files passed; fresh build OK. Live desktop/390px checks downloaded and parsed the CSV, followed desk and contextual links, used keyboard controls, visited every old screen, slept to the desk, exported/imported a save and continued after reload without browser errors. iOS sharing and long-campaign UI density remain untested; active rival maneuvers and cadet appeals are follow-on work, not claimed as implemented.

- Landowner petitions: all 390 checks across 62 files passed, including 12 new rule checks; fresh build OK. Played paid irrigation, saved gold/standing/unrest, Continue/reload, free neutral response, normal dawn and 390px layout without browser errors. Quarry/wharf choices, strike effects, mod validation and portable saves were tested automatically rather than separate manual campaigns. Long-campaign balance remains untested.

- Dynasty depth: played annual upbringing tuition/gains, confirmed permanent cadet departure, export, Continue/reload, partition succession, file-import tribute and phone layout without page errors. Rule checks cover costs, caps, insufficient funds, pauses, eligibility, tribute dates, heir overrides, property retention and old-save behavior. Final totals are in the maintained feature inventory.

- Owned vessels/deeds: all 362 checks across 60 files passed and the fresh build reported OK. Played commissioning/naming a sloop, both atlas entries, a three-day 10g Sunreach crossing, reload mid-passage and after arrival, free homebound quotes, fulfilled-deed notices and filtering. Phone fleet/deeds layouts fit at 390px without browser errors. Galleon/skiff rules were tested automatically, not separate manual voyages; full exported-file import and long campaigns remain untested here.

- Mod Workshop/trade ranks: played example download/import, invalid script rejection, item purchase, disabling/enabling, dawn rewards, exported-save reload and fresh-browser save import. Three settled shipments earned Known rank; the phone layout fit without browser errors. Automated checks also cover job/victory script hooks, exact enabled-pack restoration and other household members' energy. Final test/build totals are maintained in the ongoing inventory.

- Escorted caravans: 330 checks across 56 files passed, fresh build OK. Played a new household through an insured personal escort, forced test ambush, saved-order reload, turn-based victory and full-cargo sale; another reload retained one settlement with no repeated ambush. Phone-width overflow check passed at 390px with no page errors. Defeat, yielding, Recall Nexus retreat, energy limits and insurance accounting are covered by rule tests.

- Refuge and farming: 313 game checks passed, fresh build OK. Played new-household farming construction, hens and flax investments, two dawns, egg sales and reload; boarded an airship, discovered the hidden trail, reached and claimed the sanctuary, rested repeatedly, and retained the claim after reload. Phone farming and sanctuary layouts fit. All other crop definitions are covered by registry/rule checks rather than individual playthroughs.

- Tavern: 295 game checks pass; fresh build report OK. Played a created household through a dawn invitation, normal wager, forced test jackpot, collector demand, repayment, reload and the town-map entrance. Phone-width overflow check passed with no page errors. Deadline collection and repeated-win escalation are covered by tests.

- Travel and chatter: 265 tests passed; played a voyage to Tideglass Isles, reload mid-passage, arrival, overseas exploration and travel conversations; phone width fit.

- Succession laws: 243 tests passed across 42 files, including 11 new law checks; fresh build report OK. Played a saved Day 360 household through youngest-bloodline selection, a chosen-heir override, clearing the override, dawn inheritance, recorded law/memorial, reload and another dawn without duplicate succession. Phone-width overflow check passed with no page errors. Seniority and merit selection are covered by tests, not a full playthrough.

- Territorial governance: 14 new rule checks plus political and dynasty checks passed; fresh build report OK. Played a new household through claiming Greenmere Fields, a dawn payment, enacting a heavy levy and reload; phone width had no overflow or page errors.

- Regional caravan milestone: 218 tests passed across 40 files, including 14 caravan checks; fresh build report OK. Created a household, dispatched five Clockwork Parts from Ironvale to Greenmere for 187g including freight, reloaded while in transit, slept to Day 2, and received 365g (178g net profit). Confirmed one-time settlement after another reload and exported all 24 regional commodity quotes. Desktop and 384px phone layout passed without page errors or horizontal page overflow.

- Equipment forging: 204 tests passed across 39 files, including ten new crafting checks; fresh build report OK. Created a household, confirmed laboratory locks, supplied test materials through Debug, forged a dagger and longsword, verified exact costs, equipped the sword and reloaded successfully. Ready-only filtering and phone crafting passed with no horizontal overflow or browser errors.

- Dynasty milestone: 190 tests passed across 37 files; played a saved household through chosen-heir designation, Day 361 death/succession, returned equipment, memorial/history, reload and a second dawn without duplicate deaths. Phone-width overflow check passed and no browser errors occurred. Fresh build report: OK.

- Political expansion: 166 tests passed across 32 files, including 12 political rule checks. Played a newly created household through 18 envoys, two alliances, a council grant, its dawn payment and Day 8 reload; phone-width overflow check passed with no page errors. Existing perfect manor defence was used during the playtest.

- 132 tests passed across 27 test files, including festival scheduling, affordability, one-time rewards and JSON save restoration.
- Browser-verified two-character creation, normal sleep progression to the day-45 Seedfair, purchase costs and goods, one-time claiming, and reload persistence; checked desktop and phone layouts with no horizontal overflow or runtime errors.
- Overseas freight milestone: 399 checks across 63 files passed; fresh build OK. Live loading/over-capacity blocking, optional cancel, exact purchase, exported voyage, Continue/reload, dawn arrival, one payment, file import and 390px layout passed without browser errors. Full challenge rewards, alternate vessel rules and shared-loan dawn have automated coverage; long-campaign balance remains untested.
