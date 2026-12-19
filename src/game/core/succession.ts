import type { Character } from "./entities";
import { ADULT_AGE } from "./family";
import { registries, type RegistryEntry } from "../registries/registry";

export interface SuccessionLaw extends RegistryEntry {
  mode: "eldest" | "youngest" | "seniority" | "merit" | "partition";
}

export const DEFAULT_SUCCESSION_LAW = "eldest-child";
export const successionLaws = () => registries.all<SuccessionLaw>("successionLaws");
export const successionLaw = (id?: string) => registries.get<SuccessionLaw>("successionLaws", id ?? DEFAULT_SUCCESSION_LAW)
  ?? registries.get<SuccessionLaw>("successionLaws", DEFAULT_SUCCESSION_LAW);

/** Caller supplies only surviving candidates during death settlement. */
export function selectSuccessor(head: Character, others: Character[], designatedId?: string, lawId?: string): Character | undefined {
  const byAge = [...others].sort((a, b) => b.age - a.age);
  const adults = byAge.filter((c) => c.age >= ADULT_AGE);
  const chosen = adults.find((c) => c.id === designatedId);
  if (chosen) return chosen;
  const mode = successionLaw(lawId)?.mode ?? "eldest";
  if (mode === "merit") {
    const score = (c: Character) => c.abilities.intellect + c.abilities.willpower + c.abilities.charisma;
    return [...adults].sort((a, b) => score(b) - score(a) || b.age - a.age)[0] ?? byAge[0];
  }
  if (mode === "seniority") return adults[0] ?? byAge[0];
  const children = adults.filter((c) => head.kinship.childIds.includes(c.id));
  if (mode === "youngest") children.sort((a, b) => a.age - b.age);
  return children[0] ?? adults.find((c) => head.kinship.spouseIds.includes(c.id)) ?? adults[0] ?? byAge[0];
}