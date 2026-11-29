import type { EstateState } from "./estate";
import { registries, type RegistryEntry } from "../registries/registry";

export interface Passage extends RegistryEntry { kind: "ship" | "airship"; from: string; to: string; days: number; fare: number }
export interface Voyage { passageId: string; from: string; to: string; departedDay: number; arrivalDay: number; fare: number }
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
  if (e.gold < p.fare) return "Not enough gold for this passage.";
  return null;
}
/** Save the paid fare and dates once; dawn arrival is deterministic and atomic. */
export function boardPassage(e: EstateState, id: string): EstateState | string {
  const blocked = passageBlocked(e, id); if (blocked) return blocked;
  const p = registries.get<Passage>("passages", id); if (!p) return "That passage is not scheduled.";
  const voyage: Voyage = { passageId: p.id, from: p.from, to: p.to, departedDay: e.day, arrivalDay: e.day + p.days, fare: p.fare };
  return { ...e, gold: e.gold - p.fare, travel: { ...travelFor(e), voyage },
    log: [{ day: e.day, text: `Boarded ${p.name} for ${p.fare} gold; arrival on day ${voyage.arrivalDay}.` }, ...e.log].slice(0, 60) };
}
export function advanceTravel(e: EstateState): EstateState {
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