import { FOV } from "rot-js";
import { registries } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { gearBonus } from "./equipment";
import { gainClassXp } from "./progression";
import { canPerformStrenuous, useRecallNexus } from "./combat";
import { prisonCapacity } from "./expedition";
import { addPet, petStats, petTemplate, petXp } from "./pets";
import { knownSpells, spellEffect } from "./magic";
import { battleItem, recoveryMissing, recoverUnit } from "./battleItems";
import { raidOutcome } from "./defense";
import { rollArtifact } from "./artifacts";
import { battleBanter, speechTurnKey, type BattleSpeech } from "./chatter";
import { runModScripts } from "./mods";
import { completeJob, jobBlocked } from "./jobs";
import { bestTent, overloaded } from "./storage";
import { forageExtra } from "./minigames";
import { destinationBlocked, HOME_REGION, travelFor } from "./travel";
import { discoverRefuge, refugeKnown, atRefuge, restAtRefuge } from "./refuge";
import { settleEscortedCaravan } from "./caravans";

export interface BattleUnit {
  id: string; name: string; side: "party" | "enemy"; characterId?: string; petId?: string; enemyId?: string;
  hp: number; maxHp: number; mp: number; maxMp: number; attack: number; defense: number; speed: number;
  guard: boolean; buff: number; element: string; morale: number; spells: string[];
  spellDefense?: number; spellSpeed?: number;
  /** Leaders never break; routed foes leave the field (hp 0) and cannot be captured or looted. */
  leader?: true; fled?: true;
  /** Winged travellers let the party cross chasm tiles ("~"). */
  flies?: true;
}
export interface TurnBattle { units: BattleUnit[]; order: string[]; cursor: number; round: number; result: "active" | "victory" | "defeat" | "fled"; log: string[]; tile: string; lastSpeechTurn?: string }
export interface AdventureState {
  siteId: string; x: number; y: number; seen: string[]; cleared: string[]; units: BattleUnit[];
  battle?: TurnBattle | undefined; messages: string[]; completed: boolean;
  /** Set when this session is a turn-based manor defence rather than a journey. */
  raid?: { who: string } | undefined;
  /** Set when this session is a turn-based town job. */
  job?: { id: string; characterId: string } | undefined;
  /** Set when a household escort is defending a due caravan ambush. */
  caravan?: { orderId: number } | undefined;
  /** Set once a tent has been pitched this journey. */
  camped?: boolean | undefined;
}
export type BattleAction = { kind: "attack" | "guard" | "flee" | "pet" | "capture" | "item" | "spell"; targetId?: string | undefined; spellId?: string | undefined; itemId?: string | undefined };
export const coord = (x: number, y: number) => `${x},${y}`;
/** Flight comes from a graft with a flight effect or a species flagged `flight` in the races registry. */
export function canFly(c: Pick<Character, "species" | "grafts">): boolean {
  return c.grafts.some((g) => g.effects["flight"] === true) || registries.get("races", c.species)?.["flight"] === true;
}
/** Winged travellers carry the party overland: a healthy flyer with energy to spare cuts each traveller's journey cost by a quarter (rounded up). */
export const FLIGHT_COST_RATE = 0.75;
/** Stabled mounts carry the party: each stables level cuts journey energy by 10% (stacks with flight). */
export const MOUNT_RATE_PER_LEVEL = 0.1;
export function journeyCost(e: EstateState, party: Character[], site: { [key: string]: unknown }): { cost: number; flyer?: Character; mounted?: boolean } {
  const base = Number(site["energy"]), mount = 1 - MOUNT_RATE_PER_LEVEL * (e.rooms["stables"] ?? 0);
  const ridden = Math.ceil(base * mount), reduced = Math.ceil(base * mount * FLIGHT_COST_RATE);
  const mounted = ridden < base;
  const flyer = party.find((c) => canFly(c) && canPerformStrenuous(c) && (e.energy[c.id] ?? 0) >= reduced);
  return flyer && reduced < ridden ? { cost: reduced, flyer, mounted } : { cost: ridden, mounted };
}
export const partyFlies = (s: AdventureState) => s.units.some((u) => u.side === "party" && u.flies);
export function adventureGrid(s: AdventureState): string[] { return (registries.get("adventures", s.siteId)?.["grid"] as string[] | undefined) ?? []; }
export function visibleTiles(s: AdventureState): string[] {
  const grid = adventureGrid(s), visible: string[] = [];
  new FOV.PreciseShadowcasting((x, y) => { const t = grid[y]?.[x]; return t !== undefined && t !== "#"; }, { topology: 4 })
    .compute(s.x, s.y, 4, (x, y) => { if (grid[y]?.[x] !== undefined) visible.push(coord(x, y)); });
  return visible;
}
function reveal(s: AdventureState): AdventureState { return { ...s, seen: [...new Set([...s.seen, ...visibleTiles(s)])] }; }
function say(s: AdventureState, text: string): AdventureState { return { ...s, messages: [text, ...s.messages].slice(0, 12) }; }
/** Battle units for household members plus the active battle pet. */
export function partyUnits(e: EstateState, fit: Character[]): BattleUnit[] {
  const units: BattleUnit[] = fit.map((c) => {
    const g = gearBonus(c, e);
    const score = (key: keyof Character["abilities"]) => c.abilities[key] + c.statusEffects.reduce((n, s) => n + (s.modifiers[key] ?? 0), 0);
    const hp = Math.max(10, 12 + score("vitality") + g.hp), mp = 10 + score("intellect");
    return { id: c.id, name: c.name, characterId: c.id, side: "party", hp, maxHp: hp, mp, maxMp: mp,
      attack: Math.max(3, 5 + Math.floor((Math.max(score("might"), score("agility")) - 10) / 2) + g.attack), defense: g.defense,
      speed: score("agility"), guard: false, buff: 0, element: "neutral", morale: c.psyche.morale, spells: knownSpells(c).map((s) => s.id), ...(canFly(c) ? { flies: true as const } : {}) };
  });
  const pet = e.pets?.find((p) => p.id === e.activePetId);
  if (pet) {
    const stats = petStats(pet), t = petTemplate(pet);
    units.push({ id: pet.id, name: pet.name, petId: pet.id, side: "party", hp: stats.hp, maxHp: stats.hp, mp: 20, maxMp: 20, attack: stats.attack,
      defense: stats.defense, speed: 11 + pet.level, guard: false, buff: 0, element: String(t?.["element"] ?? "neutral"), morale: 100, spells: [] });
  }
  return units;
}

/** Starts a turn-based defence of the manor against the raiders at the gates. */
export function startRaidBattle(e: EstateState, party: Character[]): EstateState | string {
  const pending = e.defense?.pending;
  if (!pending) return "No raiders at the gates.";
  if (e.adventure) return "Return from your current journey first.";
  const fit = party.filter((c) => canPerformStrenuous(c)).slice(0, 4);
  if (!fit.length) return "Nobody is fit to fight.";
  const enemies = foeUnits(pending.foes, 1 + e.day / 200);
  const units = [...partyUnits(e, fit), ...enemies];
  const order = [...units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
  const battle: TurnBattle = { units, order, cursor: 0, round: 1, result: "active", tile: "manor", log: [`The ${pending.who} storms the gates!`] };
  finishCheck(battle); enemyTurns(battle, Math.random);
  return { ...e, adventure: { siteId: "manor", x: 0, y: 0, seen: [], cleared: [], units: units.filter((u) => u.side === "party"), battle, messages: [], completed: false, raid: { who: pending.who } } };
}
/** Starts the saved ambush for an escorted caravan. Victory preserves every cargo unit. */
export function startCaravanBattle(e: EstateState, party: Character[], orderId: number): EstateState | string {
  const order = e.caravans?.orders.find(o => o.id === orderId && o.ambushPending);
  if (!order) return "That caravan has no ambush awaiting defence.";
  if (e.adventure) return "Return from your current journey first.";
  const escort = party.find(c => c.id === order.escortId);
  if (!escort) return "The appointed escort is no longer in the household.";
  if (!canPerformStrenuous(escort)) return `${escort.name} is not fit to defend the caravan.`;
  const enemies = foeUnits(order.foes?.length ? order.foes : ["bandit", "cutpurse"], 1 + e.day / 250);
  const units = [...partyUnits(e, [escort]), ...enemies];
  const orderOfBattle = [...units].sort((a, b) => b.speed - a.speed).map(u => u.id);
  const battle: TurnBattle = { units, order: orderOfBattle, cursor: 0, round: 1, result: "active", tile: `caravan-${order.id}`, log: [`Raiders attack caravan #${order.id}! ${escort.name} moves to protect the cargo.`] };
  finishCheck(battle); enemyTurns(battle, Math.random);
  return { ...e, adventure: { siteId: "caravan", x: 0, y: 0, seen: [], cleared: [], units: units.filter(u => u.side === "party"), battle, messages: [], completed: false, caravan: { orderId: order.id } } };
}
function foeUnits(ids: string[], scale: number): BattleUnit[] {
  return ids.flatMap((id, i): BattleUnit[] => {
    const t = registries.get("enemies", id); if (!t) return [];
    const hp = Math.round(Number(t["hp"]) * scale);
    return [{ id: `enemy-${i}`, enemyId: id, name: t.name, side: "enemy", hp, maxHp: hp, mp: 0, maxMp: 0, attack: Math.round(Number(t["power"]) * Math.min(2, scale)),
      defense: 0, speed: 6 + i, guard: false, buff: 0, element: String(t["element"] ?? "neutral"), morale: Number(t["morale"]), spells: [] }];
  });
}
/** Starts a town job as a turn-based fight: the worker (plus active pet) against the job's foes. */
export function startJobBattle(e: EstateState, c: Character, jobId: string): EstateState | string {
  const job = registries.get("jobs", jobId), fight = job?.["battle"] as { foes: string[]; intro: string } | undefined;
  if (!job || !fight) return "That job has no fight.";
  if (e.adventure) return "Return from your current journey first.";
  if (!canPerformStrenuous(c)) return `${c.name} is not fit to fight.`;
  const blocked = jobBlocked(e, c, job); if (blocked) return blocked;
  const cost = Number(job["energy"]);
  const units = [...partyUnits(e, [c]), ...foeUnits(fight.foes, 1 + e.day / 300)];
  const order = [...units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
  const battle: TurnBattle = { units, order, cursor: 0, round: 1, result: "active", tile: "town", log: [fight.intro] };
  finishCheck(battle); enemyTurns(battle, Math.random);
  return { ...e, energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - cost },
    adventure: { siteId: "town", x: 0, y: 0, seen: [], cleared: [], units: units.filter((u) => u.side === "party"), battle, messages: [], completed: false, job: { id: jobId, characterId: c.id } } };
}
export function startAdventure(e: EstateState, party: Character[], siteId: string): EstateState | string {
  if (e.adventure) return "Return from your current journey first.";
  const site = registries.get("adventures", siteId);
  if (!site) return "That destination is not mapped.";
  if (!refugeKnown(e, site)) return "That destination has not been discovered.";
  const blocked = destinationBlocked(e, site); if (blocked) return blocked;
  if (overloaded(e)) return "Your packs are overfull. Sell or use items before setting out.";
  const { cost, flyer, mounted } = journeyCost(e, party, site);
  const able = party.filter((c) => canPerformStrenuous(c) && (e.energy[c.id] ?? 0) >= cost);
  const fit = (flyer ? [flyer, ...able.filter((c) => c.id !== flyer.id)] : able).slice(0, 4);
  if (!fit.length) return "Nobody is rested and healthy enough to travel.";
  const energy = { ...e.energy };
  for (const c of fit) energy[c.id] = (energy[c.id] ?? 0) - cost;
  const units = partyUnits(e, fit);
  const grid = site["grid"] as string[], y = grid.findIndex((r) => r.includes("S")), x = grid[y]?.indexOf("S") ?? -1;
  if (x < 0 || y < 0) return "This map has no entrance.";
  const session = reveal({ siteId, x, y, seen: [], cleared: [], units, messages: [flyer ? `${flyer.name} flew the party to ${site.name}, saving energy.` : mounted ? `Rode from the stables to ${site.name}.` : `Arrived at ${site.name}.`], completed: false });
  return { ...e, energy, adventure: session, journeyProgress: {
    visited: [...new Set([...(e.journeyProgress?.visited ?? []), siteId])],
    cleared: e.journeyProgress?.cleared ?? [],
  } };
}
export const currentActor = (b: TurnBattle): BattleUnit | undefined => b.units.find((u) => u.id === b.order[b.cursor]);
function encounter(s: AdventureState, boss: boolean, random: () => number = Math.random): AdventureState {
  const site = registries.get("adventures", s.siteId);
  const ids = boss ? [String(site?.["boss"])] : (site?.["enemies"] as string[] | undefined)?.slice(0, 2) ?? [];
  const enemies = ids.flatMap((id, i): BattleUnit[] => {
    const t = registries.get("enemies", id); if (!t) return [];
    const hp = Number(t["hp"]) + (boss ? 8 : 0);
    return [{ id: `enemy-${i}`, enemyId: id, name: `${t.name}${boss ? " · Leader" : ""}`, side: "enemy", hp, maxHp: hp, mp: 0, maxMp: 0,
      attack: Number(t["power"]), defense: boss ? 2 : 0, speed: 6 + i, guard: false, buff: 0, element: String(t["element"] ?? "neutral"), morale: Number(t["morale"]), spells: [], ...(boss ? { leader: true as const } : {}) }];
  });
  const units = [...s.units.map((u) => ({ ...u, guard: false, buff: 0 })), ...enemies];
  const order = [...units].sort((a, b) => b.speed - a.speed).map((u) => u.id);
  const battle: TurnBattle = { units, order, cursor: Math.max(0, order.findIndex((id) => units.some((u) => u.id === id && u.hp > 0))), round: 1, result: "active", tile: coord(s.x, s.y), log: [boss ? "The leader blocks your path!" : "Enemies approach!"] };
  finishCheck(battle);
  enemyTurns(battle, random);
  return { ...s, battle };
}
export function moveAdventure(e: EstateState, dx: number, dy: number): EstateState | string {
  const s = e.adventure; if (!s) return "No journey is active.";
  if (s.battle) return "Finish this battle first.";
  if (Math.abs(dx) + Math.abs(dy) !== 1) return "Move one adjacent tile at a time.";
  const x = s.x + dx, y = s.y + dy, tile = adventureGrid(s)[y]?.[x];
  if (!tile || tile === "#") return "A wall blocks the way.";
  if (tile === "~" && !partyFlies(s)) return "A chasm blocks the way — only a winged traveller could carry the party across.";
  let next = reveal({ ...s, x, y });
  if (tile === "~" && s.units.some((u) => u.side === "party" && u.flies)) next = say(next, `${s.units.find((u) => u.side === "party" && u.flies)?.name} flies the party across the chasm.`);
  const key = coord(x, y);
  if (!s.cleared.includes(key)) {
    if (tile === "E" || tile === "B") next = encounter(next, tile === "B");
    if (tile === "C") {
      const itemId = String(registries.get("adventures", s.siteId)?.["chestItem"] ?? "minor-healing-draught");
      next = say({ ...next, cleared: [...next.cleared, key] }, `Opened a chest: 10 gold and ${registries.get("items", itemId)?.name ?? itemId}.`);
      return { ...e, gold: e.gold + 10, inventory: { ...e.inventory, [itemId]: (e.inventory[itemId] ?? 0) + 1 }, adventure: next };
    }
  }
  return discoverRefuge({ ...e, adventure: next });
}
function logBattle(b: TurnBattle, text: string) { b.log = [text, ...b.log].slice(0, 25); }
function finishCheck(b: TurnBattle) {
  if (!b.units.some((u) => u.side === "enemy" && u.hp > 0)) b.result = "victory";
  else if (!b.units.some((u) => u.side === "party" && u.hp > 0)) b.result = "defeat";
}
function nextTurn(b: TurnBattle) {
  finishCheck(b); if (b.result !== "active") return;
  for (let i = 0; i < b.order.length; i++) {
    b.cursor++;
    if (b.cursor >= b.order.length) {
      b.cursor = 0; b.round++;
      b.order = [...b.units].sort((a, z) => (z.speed + (z.spellSpeed ?? 0)) - (a.speed + (a.spellSpeed ?? 0))).map((u) => u.id);
    }
    const u = currentActor(b);
    if (u && u.hp > 0) { u.guard = false; break; }
  }
}
function damage(b: TurnBattle, actor: BattleUnit, target: BattleUnit, power: number, random: () => number) {
  const hit = Math.max(1, Math.floor((power + actor.buff + Math.floor(random() * 3) - target.defense - (target.spellDefense ?? 0)) * (target.guard ? 0.5 : 1)));
  target.hp = Math.max(0, target.hp - hit); target.morale = Math.max(0, target.morale - hit * 2);
  logBattle(b, `${actor.name} hits ${target.name} for ${hit} damage${target.hp === 0 ? " — knocked out!" : "."}`);
  if (target.hp === 0 && target.side === "enemy") {
    for (const foe of b.units) if (foe.side === "enemy" && foe.hp > 0) foe.morale = Math.max(0, foe.morale - FALLEN_ALLY_MORALE);
  }
}
/** Enemies at or below this morale flee on their turn instead of attacking. */
export const ROUT_MORALE = 10;
export const FALLEN_ALLY_MORALE = 15;
function enemyTurns(b: TurnBattle, random: () => number) {
  // A bounded loop prevents malformed imported orders from locking the UI.
  for (let i = 0; i < b.order.length && b.result === "active"; i++) {
    const actor = currentActor(b); if (!actor || actor.side === "party") break;
    if (!actor.leader && actor.morale <= ROUT_MORALE) {
      actor.hp = 0; actor.fled = true;
      logBattle(b, `${actor.name}'s nerve breaks — they flee the battle!`);
      nextTurn(b); continue;
    }
    const targets = b.units.filter((u) => u.side === "party" && u.hp > 0);
    const target = targets[Math.min(targets.length - 1, Math.floor(random() * targets.length))];
    if (target) {
      battleBanter(b, actor, "enemy", target);
      damage(b, actor, target, actor.attack, random);
      if (target.hp > 0 && target.hp <= target.maxHp / 3) battleBanter(b, target, "hurt");
    }
    nextTurn(b);
  }
}
/** Spoken commands are flavour only: one per acting unit's turn, without spending that turn. */
export function battleSpeak(e: EstateState, tone: BattleSpeech, targetId: string): EstateState | string {
  const s = e.adventure, original = s?.battle;
  if (!s || !original || original.result !== "active") return "No active battle.";
  const actor = currentActor(original);
  if (!actor || actor.side !== "party" || actor.hp <= 0 || actor.petId) return "A standing household member must be acting.";
  if (!["taunt", "rally", "warning"].includes(tone)) return "Unknown battlefield comment.";
  if (original.lastSpeechTurn === speechTurnKey(original, actor)) return "Already spoken this turn.";
  const target = original.units.find((u) => u.id === targetId && u.hp > 0);
  if (!target || (tone === "taunt" ? target.side !== "enemy" : target.side !== "party" || target.id === actor.id)) return tone === "taunt" ? "Choose a standing enemy." : "Choose another standing ally.";
  const battle = { ...original, log: [...original.log], lastSpeechTurn: speechTurnKey(original, actor) };
  battleBanter(battle, actor, tone, target);
  battleBanter(battle, target, target.side === "enemy" ? "retort" : "reply", actor);
  return { ...e, adventure: { ...s, battle } };
}
export function battleAction(e: EstateState, action: BattleAction, random: () => number = Math.random): EstateState | string {
  const s = e.adventure, original = s?.battle;
  if (!s || !original || original.result !== "active") return "No active battle.";
  const b: TurnBattle = { ...original, units: original.units.map((u) => ({ ...u })), log: [...original.log] };
  const actor = currentActor(b);
  if (!actor || actor.side !== "party" || actor.hp <= 0) return "It is not your turn.";
  const target = b.units.find((u) => u.id === action.targetId);
  let inventory = { ...e.inventory }, prisoners = [...(e.prisoners ?? [])];
  const enemyTarget = target && target.side === "enemy" && target.hp > 0;
  const allyTarget = target && target.side === "party" && target.hp > 0;
  if (action.kind === "flee") { b.result = "fled"; logBattle(b, "The party retreats from the encounter."); }
  else if (action.kind === "guard") { actor.guard = true; logBattle(b, `${actor.name} guards until their next turn.`); }
  else if (action.kind === "attack" || action.kind === "pet") {
    if (!enemyTarget) return "Choose a standing enemy.";
    let power = actor.attack;
    if (action.kind === "pet") {
      const pet = e.pets?.find((p) => p.id === actor.petId), t = pet && petTemplate(pet);
      if (!t || actor.mp < 5) return "Pet technique requires 5 MP.";
      actor.mp -= 5;
      power += 4;
      if (target.element === t["strongAgainst"]) power = Math.floor(power * 1.5);
      if (target.element === t["weakAgainst"]) power = Math.floor(power * 0.75);
      logBattle(b, `${actor.name} uses ${String(t["move"])}!`);
    }
    damage(b, actor, target, power, random);
  } else if (action.kind === "capture") {
    if (!enemyTarget) return "Choose a standing enemy.";
    const t = registries.get("enemies", target.enemyId ?? "");
    if (!t?.["capturable"]) return "That foe cannot be taken prisoner.";
    if (target.hp > target.maxHp / 2 && target.morale >= 25) return "Weaken the foe below half health or break their morale first.";
    if (prisoners.length >= prisonCapacity(e)) return "No prisoner space available.";
    prisoners.push({ id: crypto.randomUUID(), enemyId: t.id, name: t.name, species: t["species"] as string | undefined, value: Number(t["value"]), capturedDay: e.day });
    target.hp = 0; logBattle(b, `${actor.name} binds the defeated ${t.name}.`);
  } else if (action.kind === "item") {
    if (!target || target.side !== "party") return "Choose an ally.";
    const id = action.itemId ?? "";
    if ((inventory[id] ?? 0) < 1) return "None left.";
    const missing = recoveryMissing(target, id); if (missing) return missing;
    inventory[id] = (inventory[id] ?? 0) - 1;
    Object.assign(target, recoverUnit(target, id));
    logBattle(b, `${actor.name} uses ${battleItem(id)?.name} on ${target.name}.`);
  } else if (action.kind === "spell") {
    const spell = registries.get("spells", action.spellId ?? "");
    if (!spell || !actor.spells.includes(spell.id)) return "That spell is not known.";
    const cost = Number(spell["energy"]);
    if (actor.mp < cost) return "Not enough MP.";
    const fx = spellEffect(spell);
    const tactical = spell["battle"] as { allEnemies?: boolean; moraleDamage?: number; heal?: number; speed?: number; defense?: number } | undefined;
    if (fx.kind === "attack") {
      if (!enemyTarget) return "Choose a standing enemy.";
      const targets = tactical?.allEnemies ? b.units.filter((u) => u.side === "enemy" && u.hp > 0) : [target];
      for (const foe of targets) {
        damage(b, actor, foe, actor.attack + (fx.power ?? 0), random);
        if (tactical?.moraleDamage) { foe.morale = Math.max(0, foe.morale - tactical.moraleDamage); logBattle(b, `${foe.name}'s morale falls to ${foe.morale}.`); }
      }
    } else {
      if (!allyTarget) return "Choose a standing ally.";
      if (fx.kind === "cure") {
        if (target.hp === target.maxHp) return "That ally is already healthy.";
        target.hp = Math.min(target.maxHp, target.hp + (tactical?.heal ?? 15));
      }
      if (fx.kind === "buff") {
        if (tactical?.speed) target.spellSpeed = tactical.speed;
        else if (tactical?.defense) target.spellDefense = tactical.defense;
        else target.buff = fx.amount ?? 2;
      }
      if (fx.kind === "calm") { target.guard = true; target.morale = Math.min(100, target.morale + 30); }
    }
    actor.mp -= cost; logBattle(b, `${actor.name} casts ${spell.name}.`);
  }
  if (["attack", "guard", "spell", "item"].includes(action.kind)) battleBanter(b, actor, action.kind, target);
  nextTurn(b);
  if (b.result === "victory") battleBanter(b, actor, "victory");
  enemyTurns(b, random);
  return { ...e, inventory, prisoners, adventure: { ...s, battle: b } };
}
function battleVictoryMods(e: EstateState, party: Character[], won: boolean) {
  return won ? runModScripts("onBattleVictory", e, party) : { estate: e, party };
}

export function resolveBattle(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } | string {
  const s = e.adventure, b = s?.battle;
  if (!s || !b || b.result === "active") return "Finish the battle first.";
  let inventory = { ...e.inventory };
  const down = b.units.filter((u) => u.side === "party" && u.hp === 0);
  const raid = s.raid;
  let nextParty = party.map((c) => {
    if (!b.units.some((u) => u.characterId === c.id)) return c;
    let next = c;
    if (down.some((u) => u.characterId === c.id)) {
      if (c.recallAnchorId && (inventory["recall-nexus"] ?? 0) > 0) {
        inventory["recall-nexus"] = (inventory["recall-nexus"] ?? 0) - 1;
        next = useRecallNexus(c, random).character;
      } else next = { ...c, statusEffects: [...c.statusEffects.filter((x) => x.id !== "wounded"), { id: "wounded", name: "Wounded", daysRemaining: 2, blocksStrenuous: true, modifiers: {} }] };
    }
    return b.result === "victory" ? gainClassXp(next, 20) : next;
  });
  if (s.caravan) {
    const won = b.result === "victory";
    const pets = e.pets?.map(p => won && b.units.some(u => u.petId === p.id) ? petXp(p, 20) : p);
    const settled = settleEscortedCaravan({ ...e, inventory, pets, adventure: undefined }, s.caravan.orderId, won ? "victory" : b.result === "fled" ? "yield" : "defeat");
    if (typeof settled === "string") return settled;
    return battleVictoryMods(settled, nextParty, won);
  }
  if (s.job) {
    const job = registries.get("jobs", s.job.id), won = b.result === "victory";
    const min = Number(job?.["payMin"] ?? 0), max = Number(job?.["payMax"] ?? 0);
    const pay = won ? max + Math.floor(random() * 6) : Math.floor(min / 3);
    if (won && job?.["loot"]) inventory[String(job["loot"])] = (inventory[String(job["loot"])] ?? 0) + 1;
    const pets = e.pets?.map((p) => won && b.units.some((u) => u.petId === p.id) ? petXp(p, 15) : p);
    const workerId = s.job.characterId;
    const worker = party.find((c) => c.id === workerId);
    let estate: EstateState = { ...e, gold: e.gold + pay, inventory, pets, adventure: undefined,
      log: [{ day: e.day, text: won ? `${worker?.name} fought through "${job?.name}" and earned ${pay} gold.` : `${worker?.name} was beaten during "${job?.name}" and got only ${pay} gold.` }, ...e.log].slice(0, 60) };
    if (won) estate = rollArtifact(estate, { jobId: s.job.id }, random).estate;
    const scripted = battleVictoryMods(estate, nextParty, won);
    // Battle-only pay, loot, artifact and victory scripts stay above; completion itself is shared with ordinary jobs.
    return completeJob(scripted.estate, scripted.party, won);
  }
  if (raid) {
    const pets = e.pets?.map((p) => b.units.some((u) => u.petId === p.id) && b.result === "victory" ? petXp(p, 20) : p);
    const r = raidOutcome({ ...e, inventory, pets, adventure: undefined }, nextParty, b.result === "victory", raid.who, random, " in open battle");
    return battleVictoryMods(r.estate, r.party, b.result === "victory");
  }
  if (b.result !== "victory") {
    return { estate: { ...e, inventory, adventure: undefined, log: [{ day: e.day, text: `${b.result === "fled" ? "Retreated" : "Driven back"} from ${registries.get("adventures", s.siteId)?.name}.` }, ...e.log].slice(0, 60) }, party: nextParty };
  }
  const grid = adventureGrid(s), boss = grid[s.y]?.[s.x] === "B";
  const gold = Number(registries.get("adventures", s.siteId)?.["gold"] ?? 8) * (boss ? 2 : 1);
  const units = b.units.filter((u) => u.side === "party").map((u) => ({ ...u, guard: false, buff: 0, spellDefense: 0, spellSpeed: 0 }));
  const pets = e.pets?.map((p) => b.units.some((u) => u.petId === p.id) ? petXp(p, 20) : p);
  const adventure = say({ ...s, units, battle: undefined, cleared: [...new Set([...s.cleared, b.tile])], completed: s.completed || boss }, `Victory! Recovered ${gold} gold and gained 20 XP${boss ? "; destination cleared." : "."}`);
  const won: EstateState = { ...e, gold: e.gold + gold, inventory, pets, adventure, journeyProgress: {
    visited: [...new Set([...(e.journeyProgress?.visited ?? []), s.siteId])],
    cleared: [...new Set([...(e.journeyProgress?.cleared ?? []), ...(boss ? [s.siteId] : [])])],
  } };
  const art = rollArtifact(won, { boss }, random);
  const estate = art.found && art.estate.adventure ? { ...art.estate, adventure: say(art.estate.adventure, `Among the spoils: ${registries.get("items", art.found)?.name}, a unique artifact!`) } : art.estate;
  return battleVictoryMods(estate, nextParty, true);
}
export function tameWildPet(e: EstateState): EstateState | string {
  const s = e.adventure;
  if (!s || s.battle || adventureGrid(s)[s.y]?.[s.x] !== "P") return "No wild pet here.";
  if (registries.get("adventures", s.siteId)?.["kind"] === "settlement") return "Visit the sanctuary at home to choose a starter.";
  const key = coord(s.x, s.y); if (s.cleared.includes(key)) return "This creature already joined you.";
  if ((e.inventory["bread-loaf"] ?? 0) < 1) return "Taming requires one loaf of bread.";
  const result = addPet(e, String(registries.get("adventures", s.siteId)?.["pet"]));
  if (typeof result === "string") return result;
  return { ...result, inventory: { ...result.inventory, "bread-loaf": (result.inventory["bread-loaf"] ?? 0) - 1 }, adventure: say({ ...s, cleared: [...s.cleared, key] }, "The wild creature accepts your offering and joins your sanctuary.") };
}
export function restAtInn(e: EstateState): EstateState | string {
  const s = e.adventure;
  if (!s || s.battle || adventureGrid(s)[s.y]?.[s.x] !== "I") return "You must be at an inn.";
  if (e.gold < 10) return "A stay costs 10 gold.";
  return { ...e, gold: e.gold - 10, adventure: say({ ...s, units: s.units.map((u) => ({ ...u, hp: u.maxHp, mp: u.maxMp })) }, "Rested at the inn. HP and MP restored.") };
}
export const CAMP_AMBUSH_CHANCE = 0.25;
export function makeCamp(e: EstateState, random: () => number = Math.random): EstateState | string {
  const s = e.adventure;
  if (atRefuge(e)) return restAtRefuge(e);
  if (!s || s.raid || s.job || s.caravan) return "You can only camp on a journey.";
  if (s.battle) return "Finish your encounter first.";
  if (s.camped) return "You have already camped on this journey.";
  const tent = bestTent(e); if (!tent) return "You need a tent to make camp.";
  const rested = say({ ...s, camped: true, units: s.units.map((u) => u.side === "party" && u.hp > 0 ? { ...u, hp: Math.min(u.maxHp, u.hp + tent.hp), mp: Math.min(u.maxMp, u.mp + tent.mp) } : u) }, `Pitched the ${tent.name} and rested.`);
  // Only ordinary ground: victory must never consume a landmark or pay a leader reward twice.
  const tile = adventureGrid(s)[s.y]?.[s.x], site = registries.get("adventures", s.siteId);
  const enemies = site?.["enemies"] as string[] | undefined;
  if (tile === "." && site?.["kind"] !== "settlement" && enemies?.some((id) => registries.get("enemies", id)) && random() < CAMP_AMBUSH_CHANCE) {
    const fight = encounter(say(rested, "Night raiders strike the camp!"), false, random);
    if (fight.battle) return { ...e, adventure: { ...fight, battle: { ...fight.battle, log: ["Night raiders strike the camp!", ...fight.battle.log] } } };
  }
  return { ...e, adventure: rested };
}
export function useAdventureLandmark(e: EstateState, bonus = 0): EstateState | string {
  const s = e.adventure;
  if (!s || s.battle) return "Finish your encounter first.";
  const tile = adventureGrid(s)[s.y]?.[s.x], key = coord(s.x, s.y);
  if (tile !== "R" && tile !== "H") return "No gathering site or shrine here.";
  if (s.cleared.includes(key)) return "This landmark is already spent.";
  const site = registries.get("adventures", s.siteId);
  const adventure = { ...s, cleared: [...s.cleared, key] };
  if (tile === "R") {
    const base = (site?.["forage"] as Record<string, number> | undefined) ?? { "wild-herbs": 2 };
    const extra = forageExtra(bonus), first = Object.keys(base)[0];
    const resources = first && extra ? { ...base, [first]: (base[first] ?? 0) + extra } : base;
    const inventory = { ...e.inventory };
    for (const [id, count] of Object.entries(resources)) inventory[id] = (inventory[id] ?? 0) + count;
    const rewards = Object.entries(resources).map(([id, n]) => `${n} ${registries.get("items", id)?.name ?? id}`).join(", ");
    return { ...e, inventory, adventure: say(adventure, `Gathered ${rewards}.`) };
  }
  const effect = (site?.["shrine"] as { hp: number; mp: number } | undefined) ?? { hp: 8, mp: 6 };
  return { ...e, adventure: say({ ...adventure, units: s.units.map((u) => u.hp > 0 ? { ...u, hp: Math.min(u.maxHp, u.hp + effect.hp), mp: Math.min(u.maxMp, u.mp + effect.mp) } : u) }, `Shrine blessing: +${effect.hp} HP and +${effect.mp} MP to standing travellers.`) };
}
export function useTravelItem(e: EstateState, itemId: string, targetId: string): EstateState | string {
  const s = e.adventure;
  if (!s || s.battle) return "Use battle commands during an encounter.";
  const target = s.units.find((u) => u.id === targetId);
  if (!target) return "Choose a traveller.";
  if ((e.inventory[itemId] ?? 0) < 1) return "None left.";
  const missing = recoveryMissing(target, itemId); if (missing) return missing;
  return { ...e, inventory: { ...e.inventory, [itemId]: (e.inventory[itemId] ?? 0) - 1 }, adventure: say({ ...s, units: s.units.map((u) => u.id === targetId ? recoverUnit(u, itemId) : u) }, `${target.name} used ${battleItem(itemId)?.name}.`) };
}
export function leaveAdventure(e: EstateState): EstateState | string {
  if (!e.adventure) return "No journey is active.";
  if (e.adventure.battle) return "Finish the encounter or flee first.";
  return { ...e, adventure: undefined, log: [{ day: e.day, text: `Returned from ${registries.get("adventures", e.adventure.siteId)?.name}${e.adventure.completed ? " after clearing its leader" : ""}.` }, ...e.log].slice(0, 60) };
}
/** Voluntary instant recall from any journey situation, including mid-battle (spec: recall freedom).
 *  Consumes one Recall Nexus; anchored travellers suffer Severe Strain, unanchored ones arrive wounded. */
export function recallFromAdventure(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } | string {
  const s = e.adventure;
  if (!s) return "No journey is active.";
  if (s.raid) return "You are already at the manor.";
  if ((e.inventory["recall-nexus"] ?? 0) < 1) return "You need a Recall Nexus.";
  const ids = new Set(s.units.map((u) => u.characterId).filter(Boolean));
  const nextParty = party.map((c) => !ids.has(c.id) ? c : c.recallAnchorId ? useRecallNexus(c, random).character
    : { ...c, statusEffects: [...c.statusEffects.filter((x) => x.id !== "wounded"), { id: "wounded", name: "Wounded", daysRemaining: 1, blocksStrenuous: true, modifiers: {} }] });
  const where = s.caravan ? `caravan #${s.caravan.orderId}` : s.job ? registries.get("jobs", s.job.id)?.name : registries.get("adventures", s.siteId)?.name;
  let estate: EstateState = { ...e, travel: { ...travelFor(e), regionId: HOME_REGION }, inventory: { ...e.inventory, "recall-nexus": (e.inventory["recall-nexus"] ?? 1) - 1 }, adventure: undefined,
    log: [{ day: e.day, text: `Shattered a Recall Nexus and vanished from ${where ?? "the journey"}.` }, ...e.log].slice(0, 60) };
  if (s.caravan) {
    const settled = settleEscortedCaravan(estate, s.caravan.orderId, "yield");
    if (typeof settled === "string") return settled;
    estate = settled;
  }
  return { estate, party: nextParty };
}
