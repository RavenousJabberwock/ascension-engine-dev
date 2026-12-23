// Owned ships and airships: bought once at the home shipyard, they replace public fares with crew wages
// and shorten crossings. Pure functions over optional estate.fleet; definitions live in vessels JSON.
import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";

export interface Vessel extends RegistryEntry { kind: "ship" | "airship"; price: number; crew: number; daysSaved: number; cargoCapacity?: number }
export interface OwnedVessel { name: string; boughtDay: number; voyages: number }
export interface FleetState { owned: Record<string, OwnedVessel> }
export interface PassageTerms { fare: number; days: number; vessel?: Vessel }

export const SHIPYARD_REGION = "mainland";
export const VESSEL_NAME_MAX = 30;
export const allVessels = () => registries.all<Vessel>("vessels");
export const fleetFor = (e: EstateState): FleetState => e.fleet ?? { owned: {} };

/** The fastest owned vessel of a kind; cheaper crew breaks ties. */
export function bestVessel(e: EstateState, kind: string): Vessel | undefined {
  const owned = fleetFor(e).owned;
  return allVessels().filter((v) => v.kind === kind && owned[v.id])
    .sort((a, b) => b.daysSaved - a.daysSaved || a.crew - b.crew)[0];
}

/** Your own vessel never costs more than the public fare and never takes less than one day. */
export function passageTerms(e: EstateState, p: { kind: string; fare: number; days: number }): PassageTerms {
  const vessel = bestVessel(e, p.kind);
  if (!vessel) return { fare: p.fare, days: p.days };
  return { fare: Math.min(p.fare, vessel.crew), days: Math.max(1, p.days - vessel.daysSaved), vessel };
}

export function vesselBlocked(e: EstateState, id: string): string | null {
  const v = registries.get<Vessel>("vessels", id);
  if (!v) return "No shipwright builds that vessel.";
  if (fleetFor(e).owned[id]) return "You already own this vessel.";
  if (e.adventure) return "Finish your adventure first.";
  if (e.travel?.voyage) return "Wait until your passage ends.";
  if ((e.travel?.regionId ?? SHIPYARD_REGION) !== SHIPYARD_REGION) return "Vessels are built at the Silvercross shipyard in the Hearthlands.";
  if (e.gold < v.price) return "Not enough gold for this vessel.";
  return null;
}

export function buyVessel(e: EstateState, id: string): EstateState | string {
  const blocked = vesselBlocked(e, id); if (blocked) return blocked;
  const v = registries.get<Vessel>("vessels", id); if (!v) return "No shipwright builds that vessel.";
  return { ...e, gold: e.gold - v.price,
    fleet: { owned: { ...fleetFor(e).owned, [id]: { name: v.name, boughtDay: e.day, voyages: 0 } } },
    log: [{ day: e.day, text: `Commissioned the ${v.name} for ${v.price} gold.` }, ...e.log].slice(0, 60) };
}

export function renameVessel(e: EstateState, id: string, name: string): EstateState | string {
  const own = fleetFor(e).owned[id], clean = name.replace(/\s+/g, " ").trim();
  if (!own) return "You do not own that vessel.";
  if (!clean) return "A vessel needs a name.";
  if (clean.length > VESSEL_NAME_MAX) return `Keep the name to ${VESSEL_NAME_MAX} letters or fewer.`;
  if (clean === own.name) return e;
  return { ...e, fleet: { owned: { ...fleetFor(e).owned, [id]: { ...own, name: clean } } },
    log: [{ day: e.day, text: `${own.name} was rechristened ${clean}.` }, ...e.log].slice(0, 60) };
}
