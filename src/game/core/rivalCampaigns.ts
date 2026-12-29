/**
 * Connected rival campaigns: each house keeps a saved grudge that its challenges,
 * your answers and your diplomacy move. Stances are registry content; every field
 * on RivalRecord is optional so older saves start every house at Wary.
 */
import type { EstateState } from "./estate";
import { allRivals, type RivalRecord } from "./rivals";
import { politicsFor } from "./politics";
import { registries } from "../registries/registry";

export interface RivalStance { id: string; name: string; hostility: number; severity: number; description: string }

export const HOSTILITY_COUNTER = 15;
export const HOSTILITY_NEGOTIATE = -10;
export const HOSTILITY_REFUSE = 5;
export const HOSTILITY_EXPIRED = 10;
export const RECKONING_HOSTILITY = 75;
export const RECKONING_SETBACK = 40;
export const RECKONING_RESET = 25;
/** Houses at or above this grudge move ahead of the ordinary rotation. */
export const FEUD_PRIORITY = 50;
export const ENVOY_COST = 50;
export const ENVOY_RELIEF = 15;
export const ENVOY_INTERVAL = 7;
export const PACT_INFLUENCE = 15;
export const PACT_DAYS = 30;
export const PACT_MAX_HOSTILITY = 24;

const clamp = (n: number) => Math.max(0, Math.min(100, Math.round(n)));
const record = (e: EstateState, id: string): RivalRecord => e.rivals?.[id] ?? { setback: 0 };
const houseName = (id: string) => registries.get("rivals", id)?.name ?? id;
const note = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

export const rivalHostility = (e: EstateState, id: string): number => clamp(e.rivals?.[id]?.hostility ?? 0);

export function allStances(): RivalStance[] {
  const list = (registries.all("rivalStances") as unknown as RivalStance[])
    .filter(s => Number.isFinite(s.hostility) && Number.isFinite(s.severity) && s.severity > 0)
    .slice().sort((a, b) => a.hostility - b.hostility);
  return list.length ? list : [{ id: "wary", name: "Wary", hostility: 0, severity: 1, description: "They watch your house." }];
}
export function stanceFor(hostility: number): RivalStance {
  const list = allStances();
  return list.filter(s => s.hostility <= hostility).pop() ?? list[0]!;
}
export const rivalStance = (e: EstateState, id: string): RivalStance => stanceFor(rivalHostility(e, id));
export const pactActive = (e: EstateState, id: string): boolean => (e.rivals?.[id]?.pactUntilDay ?? 0) >= e.day;

/** Record with its grudge moved by `delta`, or set outright with `setTo`. */
export function withHostility(rec: RivalRecord, delta: number, setTo?: number): RivalRecord {
  return { ...rec, hostility: clamp(setTo ?? (rec.hostility ?? 0) + delta) };
}

export function envoyBlocked(e: EstateState, id: string): string | undefined {
  if (!allRivals().some(r => r.id === id)) return "Unknown house.";
  if (e.adventure) return "Return home to send an envoy.";
  if (e.rivalMoves?.pending?.rivalId === id) return "Answer their challenge first.";
  if (rivalHostility(e, id) <= 0) return "There is no grudge to soothe.";
  const last = e.rivals?.[id]?.lastEnvoyDay;
  if (last !== undefined && e.day - last < ENVOY_INTERVAL) return `They will receive another envoy on Day ${last + ENVOY_INTERVAL}.`;
  if (e.gold < ENVOY_COST) return `Requires ${ENVOY_COST} gold.`;
  return undefined;
}

/** A peace envoy with gifts: costs gold, cools the house's grudge. */
export function sendRivalEnvoy(e: EstateState, id: string): EstateState | string {
  const blocked = envoyBlocked(e, id);
  if (blocked) return blocked;
  const rec = withHostility({ ...record(e, id), lastEnvoyDay: e.day }, -ENVOY_RELIEF);
  return note({ ...e, gold: e.gold - ENVOY_COST, rivals: { ...e.rivals, [id]: rec } },
    `Your envoy carried gifts to ${houseName(id)} (−${ENVOY_COST}g): hostility falls to ${rec.hostility ?? 0} (${stanceFor(rec.hostility ?? 0).name}).`);
}

export function pactBlocked(e: EstateState, id: string): string | undefined {
  if (!allRivals().some(r => r.id === id)) return "Unknown house.";
  if (e.adventure) return "Return home to negotiate a pact.";
  if (pactActive(e, id)) return `A pact already holds through Day ${e.rivals?.[id]?.pactUntilDay}.`;
  if (e.rivalMoves?.pending?.rivalId === id) return "Answer their challenge first.";
  if (rivalHostility(e, id) > PACT_MAX_HOSTILITY) return `They refuse while hostility is above ${PACT_MAX_HOSTILITY}.`;
  if (politicsFor(e).influence < PACT_INFLUENCE) return `Requires ${PACT_INFLUENCE} influence.`;
  return undefined;
}

/** A non-aggression pact: the house issues no challenges while it holds. */
export function signRivalPact(e: EstateState, id: string): EstateState | string {
  const blocked = pactBlocked(e, id);
  if (blocked) return blocked;
  const p = politicsFor(e), until = e.day + PACT_DAYS;
  return note({ ...e, politics: { ...p, influence: p.influence - PACT_INFLUENCE }, rivals: { ...e.rivals, [id]: { ...record(e, id), pactUntilDay: until } } },
    `A non-aggression pact with ${houseName(id)} is sealed (−${PACT_INFLUENCE} influence). They will not challenge you through Day ${until}; spreading rumours about them breaks it.`);
}
