/**
 * Ascension Engine — biomancy dashboard operations (Spec §3).
 * Data-driven character rewriting gated by laboratory level, reagents and energy.
 * Operations live in registries/data/biomancy.json; transforms reuse crafting.ts.
 */

import type { RegistryEntry } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import { adjustAbilities, graftTrait, rewriteIdentity } from "./crafting";
import type { EstateState } from "./estate";

export interface BiomancyOutcome {
  estate: EstateState;
  character: Character;
  message: string;
}

interface BiomancyOp {
  type: "ability" | "lifespan" | "graft" | "psyche" | "identity";
  ability?: keyof AbilityScores;
  delta?: number;
  traitId?: string;
  effects?: Record<string, number | string | boolean>;
  stress?: number;
  field?: "gender";
}

export function biomancyOp(entry: RegistryEntry): BiomancyOp {
  return entry["op"] as BiomancyOp;
}

/** Reagent ids the estate is short of for this operation. */
export function biomancyMissing(estate: EstateState, entry: RegistryEntry): string[] {
  const reagents = entry["reagents"] as Record<string, number>;
  return Object.entries(reagents)
    .filter(([id, n]) => (estate.inventory[id] ?? 0) < n)
    .map(([id]) => id);
}

export function performBiomancy(
  estate: EstateState,
  subject: Character,
  entry: RegistryEntry,
  options?: { gender?: string },
): BiomancyOutcome | string {
  const labLevel = estate.rooms["laboratory"] ?? 0;
  const needed = Number(entry["labLevel"]);
  if (labLevel < needed) return `This working needs a laboratory of level ${needed}.`;
  const energy = Number(entry["energy"]);
  if ((estate.energy[subject.id] ?? 0) < energy) return `${subject.name} is too exhausted.`;
  const missing = biomancyMissing(estate, entry);
  if (missing.length > 0) return "You lack the reagents.";

  const op = biomancyOp(entry);
  let next: Character;
  let message: string;
  switch (op.type) {
    case "ability": {
      next = adjustAbilities(subject, { [op.ability!]: op.delta ?? 1 });
      message = `${subject.name}'s ${op.ability} rises to ${next.abilities[op.ability!]}.`;
      break;
    }
    case "lifespan": {
      next = rewriteIdentity(subject, { maxLifespan: subject.maxLifespan + (op.delta ?? 0) });
      message = `${subject.name} may now live to ${next.maxLifespan} years.`;
      break;
    }
    case "graft": {
      if (subject.grafts.some((g) => g.traitId === op.traitId)) return `${subject.name} already bears that graft.`;
      next = graftTrait(subject, { id: crypto.randomUUID(), traitId: op.traitId!, effects: op.effects ?? {} });
      message = `${subject.name} wakes changed — ${entry.name.toLowerCase()} complete.`;
      break;
    }
    case "psyche": {
      next = { ...subject, psyche: { ...subject.psyche, stress: op.stress ?? 0 } };
      message = `${subject.name}'s mind settles into stillness.`;
      break;
    }
    case "identity": {
      const gender = options?.gender;
      if (!gender) return "Choose the subject's new gender first.";
      if (gender === subject.gender) return `${subject.name} is already ${gender}.`;
      next = rewriteIdentity(subject, { gender });
      message = `${subject.name} is now ${gender}.`;
      break;
    }
  }

  const inventory = { ...estate.inventory };
  for (const [id, n] of Object.entries(entry["reagents"] as Record<string, number>)) {
    const left = (inventory[id] ?? 0) - n;
    if (left <= 0) delete inventory[id]; else inventory[id] = left;
  }
  return {
    estate: {
      ...estate,
      inventory,
      energy: { ...estate.energy, [subject.id]: (estate.energy[subject.id] ?? 0) - energy },
      log: [...estate.log, { day: estate.day, text: message }],
    },
    character: next,
    message,
  };
}
