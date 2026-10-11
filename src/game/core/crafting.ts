/**
 * Ascension Engine — biomancy, alchemy & existential crafting (Spec §3).
 * Operations are data transforms over Character nodes, gated by reagents/skill.
 */

import type { AbilityScores, Character, Graft } from "./entities";

export interface Reagent {
  id: string;
  name: string;
  quantity: number;
}

export type CraftingTier = "brewing" | "enchanting" | "biomancy" | "existential";

export interface CraftingOperation {
  id: string;
  name: string;
  tier: CraftingTier;
  reagentCost: Reagent[];
  requiredSkillId: string | null;
  /** The transform applied to the target character, if any. */
  apply: (target: Character) => Character;
}

/** Statistical engineering: raise/lower base ability scores. */
export function adjustAbilities(
  target: Character,
  delta: Partial<AbilityScores>,
): Character {
  const abilities = { ...target.abilities };
  for (const key of Object.keys(delta) as (keyof AbilityScores)[]) {
    abilities[key] = Math.max(1, abilities[key] + (delta[key] ?? 0));
  }
  return { ...target, abilities };
}

/** Identity modification: species, gender, orientation, alignment, loyalty... */
export function rewriteIdentity(
  target: Character,
  patch: Partial<
    Pick<Character, "species" | "gender" | "orientation" | "maxLifespan">
  > & { psyche?: Partial<Character["psyche"]> },
): Character {
  const { psyche, ...rest } = patch;
  return {
    ...target,
    ...rest,
    psyche: psyche ? { ...target.psyche, ...psyche } : target.psyche,
  };
}

/** Anatomical grafting: add/remove structural traits granting unique abilities. */
export function graftTrait(target: Character, graft: Graft): Character {
  return { ...target, grafts: [...target.grafts, graft] };
}

export function removeGraft(target: Character, graftId: string): Character {
  return { ...target, grafts: target.grafts.filter((g) => g.id !== graftId) };
}

export function addSkill(target: Character, skillId: string): Character {
  if (target.skills.includes(skillId)) return target;
  return { ...target, skills: [...target.skills, skillId] };
}

export function removeSkill(target: Character, skillId: string): Character {
  return { ...target, skills: target.skills.filter((s) => s !== skillId) };
}
