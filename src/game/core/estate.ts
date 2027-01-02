/**
 * Early-game estate loop: the dilapidated manor, town odd jobs, market,
 * training and the day cycle. Pure functions over EstateState + characters.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import type { Prisoner } from "./expedition";
import { gainClassXp } from "./progression";
import { resolveAssignments } from "./assignments";
import { householdStrain, runSteward, type StewardshipState } from "./stewardship";
import { drawDailyEvent } from "./dailyEvents";
import { advanceRegion, buyPrice, type RegionalState } from "./livingWorld";
import type { AdventureState } from "./adventure";
import type { BattlePet } from "./pets";
import type { HouseholdBond } from "./social";
import type { FrontierState } from "./frontier";
import { advanceLending, type LendingState } from "./lending";
import { settleShorts } from "./shorts";
import { advanceExchange, exchangeFor, recordExchangeAction, type ExchangeState } from "./exchange";
import { advanceWeather, type WeatherState } from "./weather";
import { resolveRaid, rollRaid, type DefenseState } from "./defense";
import { advancePolitics, type PoliticsState } from "./politics";
import { advanceRivalMoves, type RivalMovesState } from "./rivalMoves";
import { ageHousehold } from "./ageing";
import { settleDynasty, type DynastyState } from "./dynasty";
import { advanceUpbringing, type UpbringingState } from "./upbringing";
import { advanceCadets } from "./cadets";
import { advanceCadetAppeals, type CadetAppealsState } from "./cadetAppeals";
import { advanceCaravans, type CaravanState } from "./caravans";
import { advanceGovernance, type GovernanceState } from "./governance";
import { homeChatter, type ChatterState } from "./chatter";
import { advanceTravel, settlePortCargo, type TravelState } from "./travel";
import { storeBlocked } from "./storage";
import { challengePrice, challengeXp } from "./minigames";
import { advanceTavern, type TavernState } from "./tavern";
import { advanceFarming, type FarmingState } from "./farming";
import type { RefugeState } from "./refuge";
import { runModScripts, type ModScriptState } from "./mods";
import { completeJob, jobBlocked } from "./jobs";
import { advanceVoyageHazard } from "./voyageHazards";
export { jobBlocked } from "./jobs";

export interface EstateState {
  /** Owned ships and airships; optional for older saves. */
  fleet?: import("./vessels").FleetState;
  /** Dawn guard for declarative mod scripts; optional for older saves. */
  modScripts?: ModScriptState;
  farming?: FarmingState;
  refuge?: RefugeState;
  tavern?: TavernState;
  travel?: TravelState;
  chatter?: ChatterState;
  governance?: GovernanceState;
  caravans?: CaravanState;
  dynasty?: DynastyState;
  upbringing?: UpbringingState;
  /** Unique artifacts already discovered; each drops at most once per save. */
  artifactsFound?: string[];
  exchange?: ExchangeState;
  /** Optional moneylender state; absent in older saves. */
  lending?: LendingState;
  frontier?: FrontierState;
  quests?: Record<string, { acceptedDay: number; claimedDay?: number }>;
  journeyProgress?: { visited: string[]; cleared: string[] };
  bonds?: Record<string, HouseholdBond>;
  adventure?: AdventureState | undefined;
  pets?: BattlePet[] | undefined;
  activePetId?: string | undefined;
  gold: number;
  day: number;
  /** Energy 0–100 per character id; spent by jobs and training. */
  energy: Record<string, number>;
  inventory: Record<string, number>;
  rooms: Record<string, number>;
  /** Captives awaiting sale (optional for older saves). */
  prisoners?: Prisoner[];
  /** Standing household duty orders; absent in older saves. */
  assignments?: Record<string, string>;
  /** Appointed steward, standing policy and members kept under personal orders; optional. */
  stewardship?: StewardshipState;
  /** Enchantments applied to pack items: item id -> enchant ids (optional). */
  enchants?: Record<string, string[]>;
  /** Daily choices, optional so older saves remain playable. */
  pendingEvent?: { id: string; day: number } | null;
  lastEventId?: string;
  /** Absolute festival resolution days prevent duplicate annual rewards. */
  festivalClaims?: Record<string, number>;
  /** Save-compatible regional trade conditions and news. */
  regional?: RegionalState;
  /** Today's weather, drawn at dawn; absent in older saves. */
  weather?: WeatherState;
  /** Manor defence record and the perfect-defence test toggle; optional. */
  defense?: DefenseState;
  rivals?: import("./rivals").RivalsState;
  rivalMoves?: RivalMovesState;
  cadetAppeals?: CadetAppealsState;
  politics?: PoliticsState;
  log: { day: number; text: string; fade?: boolean }[];
}

export const MAX_ENERGY = 100;
export const SELL_RATE = 0.5;

export function newEstate(partyIds: string[]): EstateState {
  const rooms: Record<string, number> = {};
  for (const r of registries.all("rooms")) rooms[r.id] = Number(r["startLevel"] ?? 0);
  return advanceWeather({
    gold: 30,
    day: 1,
    energy: Object.fromEntries(partyIds.map((id) => [id, MAX_ENERGY])),
    inventory: { "bread-loaf": 3, trinket: 1 },
    rooms,
    prisoners: [],
    assignments: {},
    log: [{ day: 1, text: "You arrive at a crumbling manor with 30 gold to your name." }],
  });
}

const roll = (n: number) => Math.floor(Math.random() * n) + 1;
const clamp = (n: number, lo = 0, hi = 100) => Math.max(lo, Math.min(hi, n));
const log = (e: EstateState, text: string, fade = false) => ({ ...e, log: [{ day: e.day, text, fade }, ...e.log].slice(0, 60) });

export interface Result { estate: EstateState; character: Character; fade?: boolean; message: string }

/** Success chance = d20 + ability modifier vs difficulty + 5. */
export function jobChance(c: Character, job: RegistryEntry): number {
  const mod = Math.floor((c.abilities[job["ability"] as keyof AbilityScores] - 10) / 2);
  const need = Number(job["difficulty"]) + 5 - mod;
  return clamp(Math.round(((21 - need) / 20) * 100), 5, 95);
}

export function doJob(e: EstateState, c: Character, job: RegistryEntry, bonus = 0): Result | string {
  const blocked = jobBlocked(e, c, job); if (blocked) return blocked;
  const cost = Number(job["energy"]);
  const chance = bonus > 0 ? Math.min(99, jobChance(c, job) + bonus) : jobChance(c, job);
  const ok = roll(100) <= chance;
  const min = Number(job["payMin"]), max = Number(job["payMax"]);
  const pay = ok ? min + roll(max - min + 1) - 1 : Math.floor(min / 3);
  let next: EstateState = { ...e, gold: e.gold + pay, energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - cost } };
  if (ok && job["loot"]) next.inventory = { ...next.inventory, [String(job["loot"])]: (next.inventory[String(job["loot"])] ?? 0) + 1 };
  const stress = Number(job["stress"]) + (ok ? 0 : 5);
  let character = gainClassXp({ ...c, psyche: { ...c.psyche, stress: clamp(c.psyche.stress + stress) } }, ok ? 20 : 8);
  const message = ok
    ? `${c.name} completed "${job.name}" and earned ${pay} gold.`
    : `${c.name} botched "${job.name}" and got only ${pay} gold.`;
  next = log(next, message, Boolean(job["fadeToBlack"]));
  const scripted = completeJob(next, [character], ok);
  character = scripted.party[0] ?? character;
  return { estate: scripted.estate, character, fade: Boolean(job["fadeToBlack"]), message };
}

export const trainCost = (score: number) => 10 + Math.max(0, score - 8) * 8;
export const TRAIN_ENERGY = 40;

export function train(e: EstateState, c: Character, key: keyof AbilityScores, bonus = 0): Result | string {
  const cost = trainCost(c.abilities[key]);
  if (e.gold < cost) return "Not enough gold.";
  if ((e.energy[c.id] ?? 0) < TRAIN_ENERGY) return `${c.name} is too tired to train.`;
  if (c.abilities[key] >= 20) return "Already at mortal peak.";
  const character = gainClassXp({ ...c, abilities: { ...c.abilities, [key]: c.abilities[key] + 1 } }, 10 + challengeXp(bonus));
  const message = `${c.name} trained ${key} to ${character.abilities[key]}.`;
  const estate = log({ ...e, gold: e.gold - cost, energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - TRAIN_ENERGY } }, message);
  return { estate, character, message };
}

export function buy(e: EstateState, itemId: string, bonus = 0): EstateState | string {
  const it = registries.get("items", itemId);
  const price = challengePrice(buyPrice(e, itemId), bonus);
  if (!it || e.gold < price) return "Not enough gold.";
  const full = storeBlocked(e, itemId); if (full) return full;
  const next = recordExchangeAction({ ...e, gold: e.gold - price, inventory: { ...e.inventory, [itemId]: (e.inventory[itemId] ?? 0) + 1 } }, String(it.kind));
  return log(recordExchangeAction(next, "trade"), `Bought ${it.name} for ${price} gold.`);
}

export const sellPrice = (itemId: string, e?: EstateState) => Math.max(1, Math.floor(buyPrice(e, itemId) * SELL_RATE));

export function sell(e: EstateState, itemId: string): EstateState | string {
  const n = e.inventory[itemId] ?? 0;
  if (n < 1) return "Nothing to sell.";
  const inv = { ...e.inventory, [itemId]: n - 1 };
  if (inv[itemId] === 0) delete inv[itemId];
  const p = sellPrice(itemId, e);
  return log({ ...e, gold: e.gold + p, inventory: inv }, `Sold ${registries.get("items", itemId)?.name} for ${p} gold.`);
}

export const upgradeCost = (room: RegistryEntry, level: number) => Math.round(Number(room["baseCost"]) * Math.pow(1.6, level));

export function upgradeRoom(e: EstateState, roomId: string): EstateState | string {
  const room = registries.get("rooms", roomId);
  const lvl = e.rooms[roomId] ?? 0;
  if (!room || lvl >= Number(room["maxLevel"])) return "Already fully upgraded.";
  const cost = upgradeCost(room, lvl);
  if (e.gold < cost) return "Not enough gold.";
  return log(recordExchangeAction({ ...e, gold: e.gold - cost, rooms: { ...e.rooms, [roomId]: lvl + 1 } }, "build"),
    `${lvl === 0 ? "Built" : "Upgraded"} the ${room.name} (level ${lvl + 1}) for ${cost} gold.`);
}

export function dailyUpkeep(e: EstateState): number {
  return registries.all("rooms").reduce((s, r) => s + Number(r["upkeep"] ?? 0) * (e.rooms[r.id] ?? 0), 0);
}
export function dailyIncome(e: EstateState): number {
  return (e.rooms["crop-farm"] ?? 0) * 6 + (e.rooms["pasture"] ?? 0) * 8;
}

/** Sleep: restore energy, ease stress, apply upkeep/income, tick status effects. */
/** Shorts settle once per dawn; shortsDay guards reloads. */
function settleShortsOnce(e: EstateState): EstateState {
  const x = e.exchange;
  if (!x?.shorts || (x.shortsDay ?? 0) >= e.day) return e;
  const out = settleShorts(e);
  return { ...out, exchange: { ...out.exchange!, shortsDay: e.day } };
}
export function endDay(e: EstateState, party: Character[]): { estate: EstateState; party: Character[] } {
  if (e.adventure) return { estate: e, party };
  e = { ...e, exchange: exchangeFor(e) };
  // The steward's standing orders are set before tonight's duties resolve.
  const stewarded = runSteward(e, party);
  e = stewarded.estate;
  party = stewarded.party;
  const strain = householdStrain(e, party);
  const work = resolveAssignments(e, party);
  e = work.estate;
  party = work.party;
  const recover = 50 + 8 * (e.rooms["master-bedroom"] ?? 0) + work.recovery;
  const calm = 2 + 3 * (e.rooms["kitchen"] ?? 0) + work.calm;
  const net = dailyIncome(e) - dailyUpkeep(e);
  const energy = Object.fromEntries(party.map((c) => [c.id, Math.min(MAX_ENERGY, (e.energy[c.id] ?? 0) + recover)]));
  const nextParty = party.map((c) => ({
    ...c,
    psyche: { ...c.psyche, stress: clamp(clamp(c.psyche.stress - calm) + strain) },
    statusEffects: c.statusEffects
      .map((s) => (s.daysRemaining === undefined ? s : { ...s, daysRemaining: s.daysRemaining - 1 }))
      .filter((s) => s.daysRemaining === undefined || s.daysRemaining > 0),
  }));
  let estate: EstateState = { ...e, day: e.day + 1, energy, gold: Math.max(0, e.gold + net) };
  estate = log(estate, `Day ${estate.day} dawns. Manor ${net >= 0 ? "earned" : "cost"} ${Math.abs(net)} gold overnight.`);
  estate = advanceFarming(estate);
  // Raiders left waiting overnight are met by the household automatically.
  const aged = ageHousehold(e.day, estate.day, nextParty);
  for (const n of aged.notes) estate = log(estate, n);
  const taught = advanceUpbringing(estate, nextParty, aged.party);
  // Tribute is paid at the ties held overnight; a new or lapsed appeal only affects later tribute.
  estate = advanceCadetAppeals(advanceCadets(taught.estate));
  const deaths = settleDynasty(estate, taught.party);
  estate = deaths.estate;
  let raidParty = deaths.party;
  if (e.defense?.pending) { const r = resolveRaid(estate, raidParty); estate = r.estate; raidParty = r.party; }
  const raid = rollRaid(estate, raidParty);
  const rivalDawn = advanceRivalMoves(raid.estate);
  // A peril left without orders is settled first: its delay or cargo loss must precede cargo payment, loan collection and landing.
  const perils = advanceVoyageHazard(rivalDawn, raid.party);
  const dawn = advanceTavern(homeChatter(advanceTravel(drawDailyEvent(advanceLending(settlePortCargo(settleShortsOnce(advanceExchange(advanceCaravans(advanceWeather(advanceRegion(advancePolitics(advanceGovernance(perils.estate))))))))))), perils.party));
  return runModScripts("onDawn", dawn, perils.party);
}
