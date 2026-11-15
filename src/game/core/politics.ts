/** Saved diplomacy; guild quest favor remains independently derived. */
import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";
import { organizationFavor } from "./organizations";

export interface Faction extends RegistryEntry { organization?: string; opponent?: string; offering: string }
export interface Decree extends RegistryEntry { marketMultiplier: number; income: number; rivalMultiplier: number }
export interface PoliticsState {
  influence: number;
  factions: Record<string, { standing: number; lastActionDay?: number; allied?: boolean }>;
  decree?: { id: string; startDay: number; untilDay: number };
  lastTickDay?: number;
}
export const allFactions = () => registries.all<Faction>("factions");
export const allDecrees = () => registries.all<Decree>("decrees");
export const politicsFor = (e: EstateState): PoliticsState => e.politics ?? { influence: 0, factions: {} };
export function factionStanding(e: EstateState, id: string): number {
  const faction = registries.get<Faction>("factions", id);
  const questStanding = faction?.organization ? Math.floor(organizationFavor(e, faction.organization) / 2) : 0;
  return Math.max(-100, Math.min(100, questStanding + (e.politics?.factions[id]?.standing ?? 0)));
}
export const standingLabel = (value: number) => value < -30 ? "Hostile" : value < 0 ? "Distrustful" : value < 30 ? "Neutral" : value < 60 ? "Friendly" : "Trusted";
export const councilSeats = (e: EstateState) => allFactions().filter(f => e.politics?.factions[f.id]?.allied && factionStanding(e, f.id) >= 60).length;
const chronicle = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

export function conductDiplomacy(e: EstateState, id: string, action: "envoy" | "offering" | "alliance" | "withdraw"): EstateState | string {
  if (e.adventure) return "Return home before attending court.";
  const f = registries.get<Faction>("factions", id);
  if (!f) return "Unknown faction.";
  const p = politicsFor(e), rec = p.factions[id] ?? { standing: 0 };
  if (rec.lastActionDay === e.day) return "This faction has already received your delegation today.";
  let gold = e.gold, inventory = e.inventory, influence = p.influence, gain = 0, allied = Boolean(rec.allied);
  if (action === "envoy") {
    if (gold < 15) return "An envoy needs 15 gold.";
    gold -= 15; gain = 10; influence += 5;
  } else if (action === "offering") {
    if ((inventory[f.offering] ?? 0) < 3) return "The delegation needs three offering items.";
    inventory = { ...inventory, [f.offering]: (inventory[f.offering] ?? 0) - 3 };
    gain = 15; influence += 8;
  } else if (action === "alliance") {
    if (allied) return "You already have this alliance.";
    if (factionStanding(e, id) < 60) return "An alliance requires 60 standing.";
    if (influence < 20) return "An alliance requires 20 influence.";
    if (allFactions().some(other => p.factions[other.id]?.allied && (other.opponent === id || f.opponent === other.id))) return "Withdraw from the opposing alliance first.";
    influence -= 20; allied = true;
  } else {
    if (!allied) return "There is no alliance to withdraw from.";
    allied = false; gain = -20;
  }
  const factions = { ...p.factions, [id]: { ...rec, standing: rec.standing + gain, allied, lastActionDay: e.day } };
  if (action === "alliance") {
    for (const other of allFactions().filter(other => other.opponent === id || f.opponent === other.id)) {
      const opposed = factions[other.id] ?? { standing: 0 };
      factions[other.id] = { ...opposed, standing: opposed.standing - 15 };
    }
  }
  return chronicle({ ...e, gold, inventory, politics: { ...p, influence, factions } }, `${f.name}: ${action === "alliance" ? "alliance signed" : action === "withdraw" ? "alliance withdrawn" : `${action} welcomed (+${gain} standing)`}. Influence: ${influence}.`);
}

export function activeDecree(e: EstateState | undefined): Decree | undefined {
  const saved = e?.politics?.decree;
  return e && saved && e.day >= saved.startDay && e.day <= saved.untilDay ? registries.get<Decree>("decrees", saved.id) : undefined;
}
export function petitionCouncil(e: EstateState, id: string): EstateState | string {
  if (e.adventure) return "Return home before attending council.";
  const decree = registries.get<Decree>("decrees", id), p = politicsFor(e);
  if (!decree) return "Unknown decree.";
  if (activeDecree(e)) return "The council already has an active decree.";
  if (councilSeats(e) < 2) return "You need two trusted faction alliances.";
  if (p.influence < 30) return "A council petition requires 30 influence.";
  return chronicle({ ...e, politics: { ...p, influence: p.influence - 30, decree: { id, startDay: e.day, untilDay: e.day + 9 } } }, `Council enacted ${decree.name}.`);
}
/** Called before markets/exchange at dawn. Grants only on the ten following dawns. */
export function advancePolitics(e: EstateState): EstateState {
  if (!e.politics || (e.politics.lastTickDay ?? 0) >= e.day) return e;
  const p = e.politics, saved = p.decree;
  const decree = saved && e.day > saved.startDay && e.day <= saved.untilDay + 1 ? registries.get<Decree>("decrees", saved.id) : undefined;
  const income = decree?.income ?? 0;
  const next = { ...e, gold: e.gold + income, politics: { ...p, lastTickDay: e.day } };
  return income ? chronicle(next, `Council stewardship grant paid ${income} gold.`) : next;
}