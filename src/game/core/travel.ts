import type { EstateState } from "./estate";
import { registries, type RegistryEntry } from "../registries/registry";
import { fleetFor, passageTerms } from "./vessels";
import { rollVoyageHazard, type VoyagePeril } from "./voyageHazards";

export interface Passage extends RegistryEntry { kind: "ship" | "airship"; from: string; to: string; days: number; fare: number; cargo?: { name: string; unitCost: number; unitRevenue: number } }
export interface PortCargo { name: string; quantity: number; cost: number; revenue: number; settledDay?: number }
export interface Voyage { passageId: string; from: string; to: string; departedDay: number; arrivalDay: number; fare: number; vesselId?: string; cargo?: PortCargo;
  /** A peril rolled once at boarding; optional so older saves and calm crossings load unchanged. */
  hazard?: VoyagePeril }
export interface TravelState { regionId: string; visited: string[]; voyage?: Voyage; history: Voyage[] }
export const HOME_REGION = "mainland";
export const travelFor = (e: EstateState): TravelState => e.travel ?? { regionId: HOME_REGION, visited: [HOME_REGION], history: [] };
export const availablePassages = (e: EstateState) => registries.all<Passage>("passages").filter((p) => p.from === travelFor(e).regionId);
export function passageBlocked(e: EstateState, id: string): string | null {
  const p = registries.get<Passage>("passages", id), travel = travelFor(e);
  if (!p) return "That passage is not scheduled.";
  if (e.adventure) return "Finish your adventure before boarding.";
  if (travel.voyage) return "A passage is already underway.";
  if (p.from !== travel.regionId) return "That vessel departs from another region.";
  if (e.defense?.pending) return "Resolve the manor raid before departing.";
  const terms = passageTerms(e, p);
  if (e.gold < terms.fare) return terms.vessel ? "Not enough gold for the crew's wages." : "Not enough gold for this passage.";
  return null;
}
/** Save the paid fare and dates once; dawn arrival is deterministic and atomic. */
export function boardPassage(e: EstateState, id: string, random: () => number = Math.random): EstateState | string {
  const blocked = passageBlocked(e, id); if (blocked) return blocked;
  const p = registries.get<Passage>("passages", id); if (!p) return "That passage is not scheduled.";
  const terms = passageTerms(e, p), v = terms.vessel, fleet = fleetFor(e), own = v ? fleet.owned[v.id] : undefined;
  const voyage: Voyage = { passageId: p.id, from: p.from, to: p.to, departedDay: e.day, arrivalDay: e.day + terms.days, fare: terms.fare, ...(v ? { vesselId: v.id } : {}) };
  const hazard = rollVoyageHazard(p.kind, e.day, terms.days, random);
  if (hazard) voyage.hazard = hazard;
  const text = v && own ? `Set out aboard ${own.name} for ${registries.get("travelRegions", p.to)?.name ?? p.to}; crew wages ${terms.fare} gold, arrival on day ${voyage.arrivalDay}.`
    : `Boarded ${p.name} for ${p.fare} gold; arrival on day ${voyage.arrivalDay}.`;
  return { ...e, gold: e.gold - terms.fare, travel: { ...travelFor(e), voyage },
    ...(v && own ? { fleet: { owned: { ...fleet.owned, [v.id]: { ...own, voyages: own.voyages + 1 } } } } : {}),
    log: [{ day: e.day, text }, ...e.log].slice(0, 60) };
}
/** Cargo income precedes loan collection on a shared due dawn, while arrival still uses the full day transition. */
export function settlePortCargo(e: EstateState): EstateState {
  const travel = travelFor(e), voyage = travel.voyage, cargo = voyage?.cargo;
  if (!voyage || !cargo || e.day < voyage.arrivalDay || cargo.settledDay !== undefined) return e;
  return { ...e, gold: e.gold + cargo.revenue,
    travel: { ...travel, voyage: { ...voyage, cargo: { ...cargo, settledDay: e.day } } },
    log: [{ day: e.day, text: `Delivered ${cargo.quantity} crates of ${cargo.name}; received ${cargo.revenue} gold (${cargo.revenue - cargo.cost - voyage.fare} gold net after cargo and crossing).` }, ...e.log].slice(0, 60) };
}
export function advanceTravel(e: EstateState): EstateState {
  e = settlePortCargo(e);
  const travel = travelFor(e), voyage = travel.voyage;
  if (!voyage || e.day < voyage.arrivalDay) return e;
  return { ...e, travel: { regionId: voyage.to, visited: [...new Set([...travel.visited, voyage.to])], history: [voyage, ...travel.history].slice(0, 20) },
    log: [{ day: e.day, text: `Disembarked in ${registries.get("travelRegions", voyage.to)?.name ?? voyage.to}.` }, ...e.log].slice(0, 60) };
}
export function destinationBlocked(e: EstateState, site: RegistryEntry): string | null {
  if (travelFor(e).voyage) return "Disembark before exploring.";
  const region = String(site["continent"] ?? HOME_REGION);
  return region === travelFor(e).regionId ? null : `Take passage to ${registries.get("travelRegions", region)?.name ?? region} first.`;
}