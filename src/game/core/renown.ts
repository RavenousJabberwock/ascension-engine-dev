// Household renown and noble titles, derived purely from existing save progress.
import { registries } from "../registries/registry";
import type { EstateState } from "./estate";
import { allQuests } from "./quests";

export interface RenownSource { label: string; points: number }
export interface Title { id: string; name: string; renown: number; discount: number; description: string }

export const RENOWN = { visit: 2, clear: 15, quest: 20, roomLevel: 5, pet: 3 };

export function renownSources(e: EstateState): RenownSource[] {
  const visited = new Set(e.journeyProgress?.visited ?? []).size;
  const cleared = new Set(e.journeyProgress?.cleared ?? []).size;
  const quests = Object.values(e.quests ?? {}).filter((q) => q.claimedDay !== undefined).length;
  const rooms = Object.values(e.rooms).reduce((s, l) => s + l, 0);
  const pets = (e.pets ?? []).length;
  return [
    { label: `Places visited (${visited})`, points: visited * RENOWN.visit },
    { label: `Leaders defeated (${cleared})`, points: cleared * RENOWN.clear },
    { label: `Quests completed (${quests})`, points: quests * RENOWN.quest },
    { label: "Royal writs and honors", points: allQuests().reduce((sum, q) => sum + (e.quests?.[q.id]?.claimedDay !== undefined ? q.reward.renown ?? 0 : 0), 0) },
    { label: `Manor room levels (${rooms})`, points: rooms * RENOWN.roomLevel },
    { label: `Battle pets (${pets})`, points: pets * RENOWN.pet },
  ];
}

export function renown(e: EstateState): number {
  return renownSources(e).reduce((s, r) => s + r.points, 0);
}

export function allTitles(): Title[] {
  return (registries.all("titles") as unknown as Title[]).slice().sort((a, b) => a.renown - b.renown);
}

export function currentTitle(e: EstateState): Title {
  const r = renown(e);
  const titles = allTitles();
  return titles.filter((t) => r >= t.renown).pop() ?? titles[0]!;
}

export function nextTitle(e: EstateState): Title | undefined {
  const r = renown(e);
  return allTitles().find((t) => t.renown > r);
}

export function titleDiscount(e: EstateState | undefined): number {
  return e ? Number(currentTitle(e)?.discount ?? 0) : 0;
}
