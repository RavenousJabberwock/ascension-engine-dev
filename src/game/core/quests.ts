import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";

export interface QuestObjective {
  kind: "visit" | "visits" | "clear" | "biomes" | "item" | "pets" | "species" | "evolved";
  target?: string;
  count: number;
}
export interface Quest extends RegistryEntry {
  giver: string;
  objectives: QuestObjective[];
  requires?: string[];
  reward: { gold: number; items?: Record<string, number>; favor?: Record<string, number>; renown?: number };
}
export const allQuests = () => registries.all<Quest>("quests");
export function objectiveProgress(e: EstateState, o: QuestObjective): number {
  const visited = new Set([...(e.journeyProgress?.visited ?? []), ...(e.adventure ? [e.adventure.siteId] : [])]);
  const cleared = new Set([...(e.journeyProgress?.cleared ?? []), ...(e.adventure?.completed ? [e.adventure.siteId] : [])]);
  switch (o.kind) {
    case "visit": return visited.has(o.target ?? "") ? 1 : 0;
    case "clear": return cleared.has(o.target ?? "") ? 1 : 0;
    case "visits": return visited.size;
    case "biomes": return new Set([...visited].map((id) => registries.get("adventures", id)?.["biome"]).filter((id) => typeof id === "string")).size;
    case "item": return e.inventory[o.target ?? ""] ?? 0;
    case "pets": return e.pets?.length ?? 0;
    case "species": return new Set(e.pets?.map((p) => p.speciesId)).size;
    case "evolved": return e.pets?.filter((p) => p.evolved).length ?? 0;
  }
}
export function objectiveLabel(o: QuestObjective): string {
  const destination = registries.get("adventures", o.target ?? "")?.name ?? o.target;
  switch (o.kind) {
    case "visit": return `Visit ${destination}`;
    case "clear": return `Defeat the leader at ${destination}`;
    case "visits": return "Distinct destinations visited";
    case "biomes": return "Different biomes explored";
    case "item": return `Deliver ${registries.get("items", o.target ?? "")?.name ?? o.target}`;
    case "pets": return "Battle pets in your sanctuary";
    case "species": return "Different pet species";
    case "evolved": return "Evolved pets";
  }
}
export function questLocked(e: EstateState, q: Quest): string | undefined {
  const missing = q.requires?.find((id) => e.quests?.[id]?.claimedDay === undefined);
  return missing ? `Complete ${registries.get("quests", missing)?.name ?? missing} first.` : undefined;
}
export const questReady = (e: EstateState, q: Quest) => q.objectives.every((o) => objectiveProgress(e, o) >= o.count);
export function acceptQuest(e: EstateState, id: string): EstateState | string {
  const q = registries.get<Quest>("quests", id);
  if (!q) return "Unknown quest.";
  if (e.adventure) return "Return to the manor before accepting contracts.";
  if (e.quests?.[id]) return "That quest is already in your journal.";
  const locked = questLocked(e, q); if (locked) return locked;
  return { ...e, quests: { ...e.quests, [id]: { acceptedDay: e.day } }, log: [{ day: e.day, text: `Accepted quest: ${q.name}.` }, ...e.log].slice(0, 60) };
}
export function claimQuest(e: EstateState, id: string): EstateState | string {
  const q = registries.get<Quest>("quests", id), entry = e.quests?.[id];
  if (!q || !entry) return "Accept this quest first.";
  if (entry.claimedDay !== undefined) return "This reward has already been claimed.";
  if (e.adventure) return "Return to the manor to claim your reward.";
  if (!questReady(e, q)) return "The quest objectives are not complete.";
  const inventory = { ...e.inventory };
  for (const o of q.objectives) if (o.kind === "item" && o.target) inventory[o.target] = (inventory[o.target] ?? 0) - o.count;
  for (const [itemId, count] of Object.entries(q.reward.items ?? {})) inventory[itemId] = (inventory[itemId] ?? 0) + count;
  return { ...e, inventory, gold: e.gold + q.reward.gold, quests: { ...e.quests, [id]: { ...entry, claimedDay: e.day } }, log: [{ day: e.day, text: `Completed quest: ${q.name}. Received ${q.reward.gold} gold.` }, ...e.log].slice(0, 60) };
}