/** Saved, bounded NPC challenges; ordinary visitors remain independent. */
import type { EstateState } from "./estate";
import { allRivals, RIVAL_GRACE_DAYS, type RivalHouse } from "./rivals";
import { renown } from "./renown";
import { politicsFor } from "./politics";
import { registries } from "../registries/registry";
import { FEUD_PRIORITY, HOSTILITY_COUNTER, HOSTILITY_EXPIRED, HOSTILITY_NEGOTIATE, HOSTILITY_REFUSE, RECKONING_HOSTILITY, RECKONING_RESET, RECKONING_SETBACK, pactActive, rivalHostility, rivalStance, withHostility } from "./rivalCampaigns";

export interface RivalMove {
  rivalId: string;
  kind: "land" | "council" | "prestige";
  name: string;
  description: string;
  targetId?: string;
  targetName: string;
  startedDay: number;
  dueDay: number;
  /** Damage multiplier locked from the house's stance when issued; absent means 1. */
  severity?: number;
  stance?: string;
  /** The climax of a vendetta: exposing it humbles the house. */
  reckoning?: boolean;
}
export interface RivalMovesState { pending?: RivalMove; lastTickDay: number; lastMoveDay?: number }
export type RivalResponse = "counter" | "negotiate" | "refuse";
export const RIVAL_MOVE_INTERVAL = 14;
export const RIVAL_COUNTER_INFLUENCE = 10;
export const RIVAL_NEGOTIATION_GOLD = 60;
export const RIVAL_COUNTER_SETBACK = 15;

const note = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
const BASE_DAMAGE = { land: 12, council: 10, prestige: 8 } as const;
export const rivalMoveDamage = (move: RivalMove): number => Math.round(BASE_DAMAGE[move.kind] * (move.severity ?? 1));
export const rivalCounterSetback = (move: RivalMove): number => (move.reckoning ? RECKONING_SETBACK : RIVAL_COUNTER_SETBACK);
export function rivalMoveConsequence(move: RivalMove): string {
  const n = rivalMoveDamage(move);
  return move.kind === "land" ? `${move.targetName}: +${n} unrest` : move.kind === "council" ? `${move.targetName}: −${n} standing` : `−${n} influence (cannot fall below zero)`;
}

function candidate(e: EstateState, r: RivalHouse): RivalMove | undefined {
  const m = r.maneuver;
  if (!m || !["land", "council", "prestige"].includes(m.kind)) return undefined;
  let targetId: string | undefined;
  let targetName = "Your reputation at court";
  if (m.kind === "land") {
    targetId = Object.keys(e.governance?.holdings ?? {}).sort().find(id => registries.get("territories", id));
    if (!targetId) return undefined;
    targetName = registries.get("territories", targetId)?.name ?? targetId;
  } else if (m.kind === "council") {
    targetId = Object.keys(e.politics?.factions ?? {}).sort().find(id => e.politics?.factions[id]?.allied && registries.get("factions", id));
    if (!targetId) return undefined;
    targetName = registries.get("factions", targetId)?.name ?? targetId;
  } else if (renown(e) < 40) return undefined;
  const stance = rivalStance(e, r.id), reckoning = rivalHostility(e, r.id) >= RECKONING_HOSTILITY;
  const text = reckoning ? { name: m.reckoning?.name ?? `${m.name}: the Reckoning`, description: m.reckoning?.description ?? m.description } : { name: m.name, description: m.description };
  return { rivalId: r.id, kind: m.kind, ...text, ...(targetId ? { targetId } : {}), targetName, startedDay: e.day, dueDay: e.day + 3, severity: stance.severity, stance: stance.name, ...(reckoning ? { reckoning: true } : {}) };
}

/** Only requested paid responses require being home; a refusal is always free. */
export function rivalResponseBlocked(e: EstateState, response: RivalResponse): string | undefined {
  if (!e.rivalMoves?.pending) return "No rival challenge awaits an answer.";
  if (e.day > e.rivalMoves.pending.dueDay) return "The deadline has passed.";
  if (response !== "refuse" && e.adventure) return "Return home to organize a response.";
  if (response === "counter" && politicsFor(e).influence < RIVAL_COUNTER_INFLUENCE) return "Requires 10 influence.";
  if (response === "negotiate" && e.gold < RIVAL_NEGOTIATION_GOLD) return "Requires 60 gold.";
  return undefined;
}

function settle(e: EstateState, response: RivalResponse | "expired"): EstateState {
  const state = e.rivalMoves, move = state?.pending;
  if (!state || !move) return e;
  const p = politicsFor(e), rec = e.rivals?.[move.rivalId] ?? { setback: 0 };
  let next: EstateState = { ...e, rivalMoves: { lastTickDay: state.lastTickDay, ...(state.lastMoveDay !== undefined ? { lastMoveDay: state.lastMoveDay } : {}) } };
  let outcome: string;
  if (response === "counter") {
    next = { ...next, politics: { ...p, influence: p.influence - RIVAL_COUNTER_INFLUENCE } };
    outcome = `Your delegates exposed the maneuver: −10 influence, rival renown −${rivalCounterSetback(move)}; no threatened damage.${move.reckoning ? " Humbled before the court, the house abandons its vendetta." : ""}`;
  } else if (response === "negotiate") {
    next = { ...next, gold: e.gold - RIVAL_NEGOTIATION_GOLD };
    outcome = "A mediated settlement cost 60g; no threatened damage.";
  } else {
    const id = move.targetId, g = e.governance, h = id ? g?.holdings[id] : undefined;
    const faction = id ? p.factions[id] : undefined;
    if (move.kind === "land" && id && g && h) {
      next = { ...next, governance: { ...g, holdings: { ...g.holdings, [id]: { ...h, unrest: Math.min(100, h.unrest + rivalMoveDamage(move)) } } } };
    } else if (move.kind === "council" && id && faction) {
      next = { ...next, politics: { ...p, factions: { ...p.factions, [id]: { ...faction, standing: Math.max(-100, faction.standing - rivalMoveDamage(move)) } } } };
    } else if (move.kind === "prestige") next = { ...next, politics: { ...p, influence: Math.max(0, p.influence - rivalMoveDamage(move)) } };
    outcome = `${response === "expired" ? "The unanswered challenge took effect" : "You refused to yield"}: ${rivalMoveConsequence(move)}. Missing targets suffer no damage.`;
  }
  const house = registries.get("rivals", move.rivalId)?.name ?? move.rivalId;
  const grudge = response === "counter" ? (move.reckoning ? withHostility(rec, 0, RECKONING_RESET) : withHostility(rec, HOSTILITY_COUNTER))
    : withHostility(rec, response === "negotiate" ? HOSTILITY_NEGOTIATE : response === "refuse" ? HOSTILITY_REFUSE : HOSTILITY_EXPIRED);
  next = { ...next, rivals: { ...next.rivals, [move.rivalId]: { ...grudge, setback: rec.setback + (response === "counter" ? rivalCounterSetback(move) : 0), lastOutcome: `${move.name}: ${outcome}` } } };
  return note(next, `${house} — ${move.name}: ${outcome}`);
}

export function respondToRival(e: EstateState, response: RivalResponse): EstateState | string {
  if (!["counter", "negotiate", "refuse"].includes(response)) return "Unknown response.";
  const blocked = rivalResponseBlocked(e, response);
  return blocked ?? settle(e, response);
}

/** Run once at dawn, before governance so deadline unrest affects today's production. */
export function advanceRivalMoves(e: EstateState): EstateState {
  if ((e.rivalMoves?.lastTickDay ?? 0) >= e.day) return e;
  let next: EstateState = { ...e, rivalMoves: { ...e.rivalMoves, lastTickDay: e.day } };
  if (next.rivalMoves?.pending) return e.day > next.rivalMoves.pending.dueDay ? settle(next, "expired") : next;
  if (e.day <= RIVAL_GRACE_DAYS || e.day - (e.rivalMoves?.lastMoveDay ?? RIVAL_GRACE_DAYS - RIVAL_MOVE_INTERVAL + 1) < RIVAL_MOVE_INTERVAL) return next;
  // Least recently active eligible house moves next; stable tie-break prevents rerolls.
  // Houses in a feud press their campaign first; pact partners hold their peace.
  const feud = (id: string) => (rivalHostility(e, id) >= FEUD_PRIORITY ? rivalHostility(e, id) : 0);
  const rivals = allRivals().filter(r => !pactActive(e, r.id)).sort((a, b) => feud(b.id) - feud(a.id) || (e.rivals?.[a.id]?.lastMoveDay ?? 0) - (e.rivals?.[b.id]?.lastMoveDay ?? 0) || a.id.localeCompare(b.id));
  for (const r of rivals) {
    const move = candidate(e, r);
    if (!move) continue;
    next = { ...next, rivalMoves: { pending: move, lastTickDay: e.day, lastMoveDay: e.day }, rivals: { ...next.rivals, [r.id]: { ...(next.rivals?.[r.id] ?? { setback: 0 }), lastMoveDay: e.day } } };
    return note(next, `${r.name} — ${move.name}${move.reckoning ? " (a reckoning)" : ""}: targets ${move.targetName}. Answer through Day ${move.dueDay}; otherwise ${rivalMoveConsequence(move)}.`);
  }
  return next;
}