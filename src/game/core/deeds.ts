// Deeds (achievements) are derived purely from existing save progress: no save field,
// so old saves earn them instantly and nothing can be claimed twice. Definitions live in deeds JSON.
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { renown } from "./renown";

export interface Deed extends RegistryEntry { category: string; metric: string; goal: number }
export interface DeedProgress { deed: Deed; value: number; done: boolean }

const sum = (values: number[]) => values.reduce((s, n) => s + n, 0);

export function deedMetrics(e: EstateState, party: Character[]): Record<string, number> {
  return {
    day: e.day,
    gold: e.gold,
    household: party.length,
    oldest: Math.max(0, ...party.map((c) => c.age)),
    roomLevels: sum(Object.values(e.rooms)),
    visited: new Set(e.journeyProgress?.visited ?? []).size,
    cleared: new Set(e.journeyProgress?.cleared ?? []).size,
    quests: Object.values(e.quests ?? {}).filter((q) => q.claimedDay !== undefined).length,
    pets: (e.pets ?? []).length,
    artifacts: new Set(e.artifactsFound ?? []).size,
    overseas: new Set((e.travel?.visited ?? []).filter((id) => id !== "mainland")).size,
    sanctuaries: new Set(e.refuge?.claimed ?? []).size,
    renown: renown(e),
    loansRepaid: e.lending?.repaid ?? 0,
    deliveries: Math.floor(sum(Object.values(e.caravans?.reputation ?? {})) / 2),
    farmPlots: sum(Object.values(e.farming?.holdings ?? {}).map((h) => h.count)),
    lands: Object.keys(e.governance?.holdings ?? {}).length,
    vessels: Object.keys(e.fleet?.owned ?? {}).length,
    successions: (e.dynasty?.successions ?? []).length,
  };
}

export const allDeeds = () => registries.all<Deed>("deeds");

/** Unknown metrics (for example from a mod) simply stay at zero. */
export function deedProgress(e: EstateState, party: Character[]): DeedProgress[] {
  const metrics = deedMetrics(e, party);
  return allDeeds().map((deed) => {
    const value = metrics[deed.metric] ?? 0;
    return { deed, value, done: Number(deed.goal) > 0 && value >= Number(deed.goal) };
  });
}

export const deedsEarned = (e: EstateState, party: Character[]): string[] =>
  deedProgress(e, party).filter((p) => p.done).map((p) => p.deed.id);
