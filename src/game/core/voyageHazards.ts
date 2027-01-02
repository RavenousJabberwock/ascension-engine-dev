/**
 * Perils of the crossing: an authored hazard may be rolled once when a passage is boarded and
 * saved on the voyage with its options, so reloads and later content edits cannot reroll or
 * reprice it. It stays hidden until its day, waits one day for orders, and otherwise the
 * free default is applied at the next dawn before cargo is paid or the vessel lands.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";

export interface HazardOption {
  id: string; label: string; outcome: string;
  /** Negative is a cost, positive a windfall. */
  gold?: number;
  /** Extra days at sea or aloft. */
  delay?: number;
  /** Percent of any contracted cargo payment lost. */
  cargoLoss?: number;
  stress?: number; morale?: number;
}
export interface VoyageHazardDef extends RegistryEntry { kind: "ship" | "airship"; options: HazardOption[]; default: string }
export interface VoyagePeril {
  id: string; name: string; description: string;
  /** The day it is met; hidden before then. */
  day: number;
  options: HazardOption[]; defaultId: string;
  resolved?: { optionId: string; label: string; day: number; unanswered?: boolean };
}

/** Share of boardings that meet a peril. */
export const HAZARD_CHANCE = 0.4;
const cost = (o: HazardOption) => Math.max(0, -(o.gold ?? 0));
const usable = (d: VoyageHazardDef) => Array.isArray(d.options) && d.options.length >= 2
  && d.options.some((o) => o.id === d.default && cost(o) === 0);
export const voyageHazards = () => registries.all<VoyageHazardDef>("voyageHazards").filter(usable);

/** Rolled once at boarding. Multi-day crossings meet it mid-voyage; one-day crossings meet it on departure. */
export function rollVoyageHazard(kind: string, departedDay: number, days: number, random: () => number = Math.random): VoyagePeril | undefined {
  if (random() >= HAZARD_CHANCE) return undefined;
  const pool = voyageHazards().filter((d) => d.kind === kind);
  const def = pool[Math.min(pool.length - 1, Math.max(0, Math.floor(random() * pool.length)))];
  if (!def) return undefined;
  const span = Math.max(0, days - 1);
  const day = span ? departedDay + 1 + Math.min(span - 1, Math.max(0, Math.floor(random() * span))) : departedDay;
  return { id: def.id, name: def.name, description: String(def.description ?? ""), day, defaultId: def.default,
    options: def.options.map((o) => ({ ...o })) };
}

/** The peril awaiting orders today, if any. Never reveals one whose day has not come. */
export function activePeril(e: EstateState): VoyagePeril | undefined {
  const h = e.travel?.voyage?.hazard;
  return h && !h.resolved && e.day >= h.day ? h : undefined;
}

/** Plain summary of what an option does to this voyage. */
export function hazardEffect(e: EstateState, o: HazardOption): string {
  const cargo = e.travel?.voyage?.cargo;
  const signed = (n: number, unit: string) => `${n > 0 ? "+" : "−"}${Math.abs(n)}${unit}`;
  const parts = [
    o.gold ? signed(o.gold, "g") : "",
    o.delay ? `arrive ${o.delay} day${o.delay > 1 ? "s" : ""} later` : "",
    o.cargoLoss && cargo ? `lose ${o.cargoLoss}% of the cargo payment (${Math.floor(cargo.revenue * o.cargoLoss / 100)}g)` : "",
    o.stress ? `${signed(o.stress, "")} stress for everyone` : "",
    o.morale ? `${signed(o.morale, "")} morale for everyone` : "",
  ].filter(Boolean);
  const text = parts.join(" · ");
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : "No cost";
}

export function hazardBlocked(e: EstateState, o: HazardOption): string | null {
  return e.gold < cost(o) ? `Needs ${cost(o)}g` : null;
}

function apply(e: EstateState, party: Character[], h: VoyagePeril, o: HazardOption, unanswered: boolean) {
  const travel = e.travel, voyage = travel?.voyage;
  if (!travel || !voyage) return { estate: e, party };
  const lost = voyage.cargo && voyage.cargo.settledDay === undefined ? Math.floor(voyage.cargo.revenue * (o.cargoLoss ?? 0) / 100) : 0;
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const text = `${h.name}: ${unanswered ? "no orders were given. " : ""}${o.outcome}${lost ? ` ${lost} gold of cargo payment was lost.` : ""}${o.delay ? ` Arrival is now Day ${voyage.arrivalDay + o.delay}.` : ""}`;
  const estate: EstateState = { ...e, gold: Math.max(0, e.gold + (o.gold ?? 0)),
    travel: { ...travel, voyage: { ...voyage, arrivalDay: voyage.arrivalDay + (o.delay ?? 0),
      ...(voyage.cargo && lost ? { cargo: { ...voyage.cargo, revenue: voyage.cargo.revenue - lost } } : {}),
      hazard: { ...h, resolved: { optionId: o.id, label: o.label, day: e.day, ...(unanswered ? { unanswered: true } : {}) } } } },
    log: [{ day: e.day, text }, ...e.log].slice(0, 60) };
  const changed = o.stress || o.morale
    ? party.map((c) => ({ ...c, psyche: { ...c.psyche, stress: clamp(c.psyche.stress + (o.stress ?? 0)), morale: clamp(c.psyche.morale + (o.morale ?? 0)) } }))
    : party;
  return { estate, party: changed, message: text };
}

/** The player's orders; each peril is settled exactly once. */
export function answerVoyageHazard(e: EstateState, party: Character[], optionId: string): { estate: EstateState; party: Character[]; message: string } | string {
  const h = activePeril(e);
  if (!h) return "No peril is awaiting your orders.";
  if (e.adventure) return "Finish the fight at hand first.";
  const o = h.options.find((x) => x.id === optionId);
  if (!o) return "That order is not possible.";
  const blocked = hazardBlocked(e, o); if (blocked) return blocked;
  const done = apply(e, party, h, o, false);
  return { estate: done.estate, party: done.party, message: done.message ?? o.outcome };
}

/** Dawn: a peril left without orders takes its free default before cargo settles or the vessel lands. */
export function advanceVoyageHazard(e: EstateState, party: Character[]): { estate: EstateState; party: Character[] } {
  const h = e.travel?.voyage?.hazard;
  if (!h || h.resolved || e.day <= h.day) return { estate: e, party };
  const o = h.options.find((x) => x.id === h.defaultId && cost(x) === 0) ?? h.options.find((x) => cost(x) === 0);
  if (!o) return { estate: e, party };
  const done = apply(e, party, h, o, true);
  return { estate: done.estate, party: done.party };
}

/** Perils met on finished and current voyages, for reports. */
export const perilsMet = (e: EstateState) =>
  [...(e.travel?.voyage?.hazard?.resolved ? [e.travel.voyage] : []), ...(e.travel?.history ?? [])].filter((v) => v.hazard?.resolved).length;
