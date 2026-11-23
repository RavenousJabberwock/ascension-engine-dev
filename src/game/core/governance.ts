import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";
import { factionStanding, politicsFor } from "./politics";

export interface Territory extends RegistryEntry {
  faction: string; standing: number; gold: number; influence: number;
  income: number; upkeep: number; upgradeCost: number; maxLevel: number; resource: string;
}
export interface LandPolicy extends RegistryEntry { incomeMultiplier: number; unrestChange: number }
export interface LandHolding { level: number; policyId: string; unrest: number; acquiredDay: number; lastActionDay?: number }
export interface GovernanceState {
  holdings: Record<string, LandHolding>;
  lastTickDay?: number;
  totalIncome: number;
  lastIncome?: number;
}
export const allTerritories = () => registries.all<Territory>("territories");
export const allLandPolicies = () => registries.all<LandPolicy>("landPolicies");
export const governanceFor = (e: EstateState): GovernanceState => e.governance ?? { holdings: {}, totalIncome: 0 };
export const landUpgradeCost = (t: Territory, h: LandHolding) => t.upgradeCost * h.level;
export const UNREST_STRIKE = 60;
export function landIncome(t: Territory, h: LandHolding): number {
  const policy = registries.get<LandPolicy>("landPolicies", h.policyId);
  return (h.unrest >= UNREST_STRIKE ? 0 : Math.floor(t.income * h.level * (policy?.incomeMultiplier ?? 1))) - t.upkeep * h.level;
}
const note = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
export function claimBlocked(e: EstateState, t: Territory): string | undefined {
  if (e.adventure) return "Return home before administering land.";
  if (e.governance?.holdings[t.id]) return "This charter already belongs to your house.";
  if (factionStanding(e, t.faction) < t.standing) return `Requires ${t.standing} standing with ${registries.get("factions", t.faction)?.name ?? t.faction}.`;
  if (politicsFor(e).influence < t.influence) return `Requires ${t.influence} influence.`;
  if (e.gold < t.gold) return `Requires ${t.gold} gold.`;
  return undefined;
}
export function claimTerritory(e: EstateState, id: string): EstateState | string {
  const t = registries.get<Territory>("territories", id);
  if (!t) return "Unknown charter.";
  const blocked = claimBlocked(e, t);
  if (blocked) return blocked;
  const g = governanceFor(e), p = politicsFor(e);
  return note({ ...e, gold: e.gold - t.gold, politics: { ...p, influence: p.influence - t.influence }, governance: {
    ...g, holdings: { ...g.holdings, [id]: { level: 1, policyId: "stewardship", unrest: 0, acquiredDay: e.day, lastActionDay: e.day } },
  } }, `Your house received the hereditary charter of ${t.name}.`);
}
export function governTerritory(e: EstateState, id: string, action: "develop" | "policy", policyId?: string): EstateState | string {
  if (e.adventure) return "Return home before administering land.";
  const t = registries.get<Territory>("territories", id), g = governanceFor(e), h = g.holdings[id];
  if (!t || !h) return "Your house does not hold this charter.";
  if (h.lastActionDay === e.day) return "This holding has already received orders today.";
  let gold = e.gold, next = { ...h, lastActionDay: e.day };
  if (action === "develop") {
    if (h.level >= t.maxLevel) return "This holding is fully developed.";
    const cost = landUpgradeCost(t, h);
    if (gold < cost) return `Development requires ${cost} gold.`;
    gold -= cost; next.level++;
  } else {
    const policy = policyId ? registries.get<LandPolicy>("landPolicies", policyId) : undefined;
    if (!policy) return "Unknown land policy.";
    if (policy.id === h.policyId) return "That policy is already in force.";
    next.policyId = policy.id;
  }
  return note({ ...e, gold, governance: { ...g, holdings: { ...g.holdings, [id]: next } } }, `${t.name}: ${action === "develop" ? `developed to level ${next.level}` : `${registries.get("landPolicies", next.policyId)?.name} enacted`}.`);
}
/** Dawn-only collection; orders and unrest are saved with the house, not a character. */
export function advanceGovernance(e: EstateState): EstateState {
  const g = e.governance;
  if (!g || (g.lastTickDay ?? 0) >= e.day) return e;
  const holdings = { ...g.holdings }, inventory = { ...e.inventory };
  let income = 0;
  const notes: string[] = [];
  for (const [id, h] of Object.entries(g.holdings)) {
    const t = registries.get<Territory>("territories", id);
    if (!t || e.day <= h.acquiredDay) continue;
    income += landIncome(t, h);
    if (h.unrest < UNREST_STRIKE && (e.day - h.acquiredDay) % 7 === 0) inventory[t.resource] = (inventory[t.resource] ?? 0) + h.level;
    const policy = registries.get<LandPolicy>("landPolicies", h.policyId);
    const unrest = Math.max(0, Math.min(100, h.unrest + (policy?.unrestChange ?? -1)));
    holdings[id] = { ...h, unrest };
    if (h.unrest < UNREST_STRIKE && unrest >= UNREST_STRIKE) notes.push(`${t.name}: a strike will halt income and goods until unrest falls below ${UNREST_STRIKE}. Upkeep continues.`);
    if (h.unrest >= UNREST_STRIKE && unrest < UNREST_STRIKE) notes.push(`${t.name}: the strike ends; production resumes next dawn.`);
  }
  let next: EstateState = { ...e, gold: Math.max(0, e.gold + income), inventory, governance: { ...g, holdings, lastTickDay: e.day, totalIncome: g.totalIncome + income, lastIncome: income } };
  if (Object.keys(holdings).length) next = note(next, `Landholdings: ${income >= 0 ? "earned" : "cost"} ${Math.abs(income)} gold at dawn.`);
  for (const text of notes) next = note(next, text);
  return next;
}