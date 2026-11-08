import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";
import { allQuests } from "./quests";

export interface Organization extends RegistryEntry {
  ranks: { name: string; favor: number }[];
}
export const allOrganizations = () => registries.all<Organization>("organizations");
// Derived from claimed contracts: old saves gain credit and rewards cannot be farmed.
export function organizationFavor(e: EstateState, id: string): number {
  return allQuests().reduce((sum, q) => sum + (e.quests?.[q.id]?.claimedDay !== undefined ? q.reward.favor?.[id] ?? 0 : 0), 0);
}
export function organizationRank(e: EstateState, organization: Organization) {
  const favor = organizationFavor(e, organization.id);
  return organization.ranks.filter(r => favor >= r.favor).at(-1);
}