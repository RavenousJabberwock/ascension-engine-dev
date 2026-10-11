/**
 * Ascension Engine — lineage, genetics & kinship matrix (Spec §4).
 */

import type { Character, Graft, KinshipLinks } from "./entities";

export interface Title {
  id: string;
  name: string;
  regionId: string;
  holderId: string | null;
  heirId: string | null;
}

export interface SuccessionLaw {
  id: string;
  name: string;
  /** e.g. "primogeniture" | "elective" | "tanistry" — interpreted by resolver. */
  rule: string;
}

/**
 * Genetic cross-over: combines inheritable traits/grafts from two parents.
 * Biomantic grafts are inheritable per the spec. Mutation chance applied here.
 */
export function crossoverTraits(
  parentA: Character,
  parentB: Character,
  mutationChance = 0.05,
  random: () => number = Math.random,
): { grafts: Graft[]; skills: string[] } {
  const graftPool = [...parentA.grafts, ...parentB.grafts];
  const inheritedGrafts = graftPool.filter(() => random() < 0.5);
  const skillPool = Array.from(new Set([...parentA.skills, ...parentB.skills]));
  const inheritedSkills = skillPool.filter(() => random() < 0.5 + mutationChance);
  return { grafts: inheritedGrafts, skills: inheritedSkills };
}

/** Link a newborn into both parents' kinship matrices (handles close-kin unions). */
export function linkOffspring(
  child: Character,
  parentA: Character,
  parentB: Character,
): void {
  child.kinship.parentIds = [parentA.id, parentB.id];
  for (const parent of [parentA, parentB]) {
    if (!parent.kinship.childIds.includes(child.id)) parent.kinship.childIds.push(child.id);
  }
  const siblings = new Set<string>([
    ...parentA.kinship.childIds,
    ...parentB.kinship.childIds,
  ]);
  siblings.delete(child.id);
  child.kinship.siblingIds = [...siblings];
}

/**
 * Dynastic succession: on a ruler's death, titles/territory/vaults pass to the
 * designated heir per the region's succession law. Resolver stub — the full
 * law evaluation lands with the political dashboard.
 */
export function resolveSuccession(
  title: Title,
  _law: SuccessionLaw,
  _candidates: Character[],
): string | null {
  return title.heirId;
}

export function emptyKinship(): KinshipLinks {
  return { parentIds: [], childIds: [], spouseIds: [], siblingIds: [] };
}
