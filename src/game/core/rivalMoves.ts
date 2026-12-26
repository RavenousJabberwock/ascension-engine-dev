/** Saved, bounded NPC challenges; ordinary visitors remain independent. */
import type { EstateState } from "./estate";
import { allRivals, RIVAL_GRACE_DAYS, type RivalHouse } from "./rivals";
import { renown } from "./renown";
import { politicsFor } from "./politics";
import { registries } from "../registries/registry";

export interface RivalMove {
  rivalId: string;
  kind: "land" | "council" | "prestige";
  name: string;
  description: string;
  targetId?: string;
  targetName: string;
  startedDay: number;
  dueDay: number;
}
export interface RivalMovesState { pending?: RivalMove; lastTickDay: number; lastMoveDay?: number }
export type RivalResponse = "counter" | "negotiate" | "refuse";
export const RIVAL_MOVE_INTERVAL = 14;
export const RIVAL_COUNTER_INFLUENCE = 10;
export const RIVAL_NEGOTIATION_GOLD = 60;
export const RIVAL_COUNTER_SETBACK = 15;

const note = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
export function rivalMoveConsequence(move: RivalMove): string {
  return move.kind === "land" ? `${move.targetName}: +12 unrest` : move.kind === "council" ? `${move.targetName}: −10 standing` : "−8 influence (cannot fall below zero)";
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
  return { rivalId: r.id, kind: m.kind, name: m.name, description: m.description, ...(targetId ? { targetId } : {}), targetName, startedDay: e.day, dueDay: e.day + 3 };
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
    outcome = "Your delegates exposed the maneuver: −10 influence, rival renown −15; no threatened damage.";
  } else if (response === "negotiate") {
    next = { ...next, gold: e.gold - RIVAL_NEGOTIATION_GOLD };
    outcome = "A mediated settlement cost 60g; no threatened damage.";
  } else {
    const id = move.targetId, g = e.governance, h = id ? g?.holdings[id] : undefined;
    const faction = id ? p.factions[id] : undefined;
    if (move.kind === "land" && id && g && h) {
      next = { ...next, governance: { ...g, holdings: { ...g.holdings, [id]: { ...h, unrest: Math.min(100, h.unrest + 12) } } } };
    } else if (move.kind === "council" && id && faction) {
      next = { ...next, politics: { ...p, factions: { ...p.factions, [id]: { ...faction, standing: Math.max(-100, faction.standing - 10) } } } };
    } else if (move.kind === "prestige") next = { ...next, politics: { ...p, influence: Math.max(0, p.influence - 8) } };
    outcome = `${response === "expired" ? "The unanswered challenge took effect" : "You refused to yield"}: ${rivalMoveConsequence(move)}. Missing targets suffer no damage.`;
  }
  const house = registries.get("rivals", move.rivalId)?.name ?? move.rivalId;
  next = { ...next, rivals: { ...next.rivals, [move.rivalId]: { ...rec, setback: rec.setback + (response === "counter" ? RIVAL_COUNTER_SETBACK : 0), lastOutcome: `${move.name}: ${outcome}` } } };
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
  const rivals = allRivals().slice().sort((a, b) => (e.rivals?.[a.id]?.lastMoveDay ?? 0) - (e.rivals?.[b.id]?.lastMoveDay ?? 0) || a.id.localeCompare(b.id));
  for (const r of rivals) {
    const move = candidate(e, r);
    if (!move) continue;
    next = { ...next, rivalMoves: { pending: move, lastTickDay: e.day, lastMoveDay: e.day }, rivals: { ...next.rivals, [r.id]: { ...(next.rivals?.[r.id] ?? { setback: 0 }), lastMoveDay: e.day } } };
    return note(next, `${r.name} — ${move.name}: targets ${move.targetName}. Answer through Day ${move.dueDay}; otherwise ${rivalMoveConsequence(move)}.`);
  }
  return next;
}