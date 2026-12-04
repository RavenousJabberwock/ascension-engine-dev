import { registries } from "../registries/registry";
import type { EstateState } from "./estate";
import { challengeXp } from "./minigames";

export interface BattlePet { id: string; speciesId: string; name: string; level: number; xp: number; evolved: boolean }
export const petTemplate = (p: BattlePet) => registries.get("pets", p.speciesId);
export function petStats(p: BattlePet) {
  const t = petTemplate(p);
  const bonus = p.evolved ? 5 : 0;
  return { hp: Number(t?.["hp"] ?? 20) + (p.level - 1) * 4 + bonus, attack: Number(t?.["attack"] ?? 5) + p.level - 1 + bonus, defense: Number(t?.["defense"] ?? 1) + Math.floor(p.level / 2) };
}
export function petXp(p: BattlePet, xp: number): BattlePet {
  let total = p.xp + xp, level = p.level;
  while (total >= 30 && level < 20) { total -= 30; level++; }
  return { ...p, level, xp: total };
}
export function addPet(e: EstateState, speciesId: string, starter = false): EstateState | string {
  const t = registries.get("pets", speciesId);
  if (!t) return "Unknown creature.";
  if (starter && t["wildOnly"]) return "This creature must be befriended in the wild.";
  if (starter && (e.pets?.length ?? 0) > 0) return "You already have a battle pet.";
  if ((e.pets?.length ?? 0) >= 12) return "Your pet sanctuary is full.";
  const p: BattlePet = { id: crypto.randomUUID(), speciesId, name: t.name, level: 1, xp: 0, evolved: false };
  return { ...e, pets: [...(e.pets ?? []), p], activePetId: e.activePetId ?? p.id, log: [{ day: e.day, text: `${p.name} joined your pet sanctuary.` }, ...e.log].slice(0, 60) };
}
export function trainPet(e: EstateState, id: string, bonus = 0): EstateState | string {
  const p = e.pets?.find((p) => p.id === id);
  if (!p) return "No such pet.";
  if (e.adventure) return "Return home before training.";
  if (e.gold < 15) return "Training costs 15 gold.";
  return { ...e, gold: e.gold - 15, pets: e.pets?.map((x) => x.id === id ? petXp(x, 15 + challengeXp(bonus)) : x) };
}
export function evolvePet(e: EstateState, id: string): EstateState | string {
  const p = e.pets?.find((p) => p.id === id);
  const t = p && petTemplate(p);
  if (!p || !t) return "No such pet.";
  if (e.adventure) return "Return home before evolving.";
  if (p.evolved || p.level < 3) return "Evolution requires level 3 and an unevolved pet.";
  if (e.gold < 50) return "Evolution costs 50 gold.";
  return { ...e, gold: e.gold - 50, pets: e.pets?.map((x) => x.id === id ? { ...x, evolved: true, name: String(t["evolution"]) } : x) };
}
