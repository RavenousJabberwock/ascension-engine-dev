/**
 * Rival noble houses. Rival renown grows with the estate day (derived), minus
 * setbacks the player inflicts; optional `EstateState.rivals` keeps old saves loading.
 */
import { registries } from "../registries/registry";
import type { EstateState } from "./estate";
import { renown } from "./renown";

export interface RivalHouse { id: string; name: string; motto: string; base: number; growth: number; description: string; maneuver?: { kind: "land" | "council" | "prestige"; name: string; description: string; reckoning?: { name: string; description: string } } }
export interface RivalRecord { setback: number; lastSchemeDay?: number; lastMoveDay?: number; lastOutcome?: string;
  /** Campaign grudge, 0..100; absent means 0. */
  hostility?: number; lastEnvoyDay?: number;
  /** Last day of a non-aggression pact. */
  pactUntilDay?: number }
export type RivalsState = Record<string, RivalRecord>;

export const SCHEME_COST = 40;
export const SCHEME_SETBACK = 20;
/** Market price increase per rival house that outranks you. */
export const RIVAL_PRICE_PRESSURE = 0.02;
/** Rivals ignore a new house for its first month. */
export const RIVAL_GRACE_DAYS = 30;
/** Rumours deepen a house's grudge; against a pact partner they break the pact. */
export const RUMOUR_HOSTILITY = 10;
export const PACT_BREAK_HOSTILITY = 25;

export const allRivals = (): RivalHouse[] => registries.all("rivals") as unknown as RivalHouse[];

export function rivalRenown(e: EstateState, r: RivalHouse): number {
  return Math.max(0, Math.round(r.base + r.growth * e.day - (e.rivals?.[r.id]?.setback ?? 0)));
}

export function rivalsAhead(e: EstateState): RivalHouse[] {
  const mine = renown(e);
  return allRivals().filter((r) => rivalRenown(e, r) > mine);
}

export function rivalPriceMultiplier(e: EstateState | undefined): number {
  return e && e.day > RIVAL_GRACE_DAYS ? 1 + RIVAL_PRICE_PRESSURE * rivalsAhead(e).length : 1;
}

/** Spread rumours against a rival: costs gold, once per rival per day. */
export function schemeAgainst(e: EstateState, rivalId: string): EstateState | string {
  const r = allRivals().find((x) => x.id === rivalId);
  if (!r) return "Unknown house.";
  const rec = e.rivals?.[rivalId] ?? { setback: 0 };
  if (rec.lastSchemeDay === e.day) return `You already moved against ${r.name} today.`;
  if (e.gold < SCHEME_COST) return `You need ${SCHEME_COST} gold.`;
  const { pactUntilDay, ...kept } = rec;
  const broken = pactUntilDay !== undefined && pactUntilDay >= e.day;
  const hostility = Math.min(100, Math.max(0, rec.hostility ?? 0) + (broken ? PACT_BREAK_HOSTILITY : RUMOUR_HOSTILITY));
  return {
    ...e, gold: e.gold - SCHEME_COST,
    rivals: { ...e.rivals, [rivalId]: { ...(broken ? kept : rec), setback: rec.setback + SCHEME_SETBACK, lastSchemeDay: e.day, hostility } },
    log: [{ day: e.day, text: `Rumours about ${r.name} spread through court (-${SCHEME_SETBACK} renown, +${broken ? PACT_BREAK_HOSTILITY : RUMOUR_HOSTILITY} hostility).${broken ? " Your pact with them is broken." : ""}` }, ...e.log].slice(0, 60),
  };
}
