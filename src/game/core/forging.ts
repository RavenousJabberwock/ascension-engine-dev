import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState, Result } from "./estate";
import { gainClassXp } from "./progression";
import { challengeXp } from "./minigames";

export interface ForgeRecipe extends RegistryEntry {
  output: string;
  labLevel: number;
  energy: number;
  gold: number;
  xp: number;
  ingredients: Record<string, number>;
}

export const forgeRecipes = () => registries.all<ForgeRecipe>("forging");

/** Same eligibility check for the workshop and the atomic transition. */
export function forgeBlocked(e: EstateState, c: Character, r: ForgeRecipe): string | undefined {
  const output = registries.get("items", r.output);
  if (!output?.["equip"] || output["artifact"]) return "That recipe cannot produce equipment.";
  if (e.adventure) return "Return to the manor before forging.";
  if ((e.rooms["laboratory"] ?? 0) < r.labLevel) return `Needs laboratory level ${r.labLevel}.`;
  if (c.statusEffects.some((s) => s.blocksStrenuous)) return `${c.name} needs to recover first.`;
  if ((e.energy[c.id] ?? 0) < r.energy) return `${c.name} is too tired.`;
  if (e.gold < r.gold) return "Not enough gold.";
  const missing = Object.entries(r.ingredients).filter(([id, n]) => (e.inventory[id] ?? 0) < n);
  if (missing.length) return `Missing: ${missing.map(([id, n]) => `${n - (e.inventory[id] ?? 0)}× ${registries.get("items", id)?.name ?? id}`).join(", ")}.`;
  // Enchants belong to item IDs, not individual copies: never consume enchanted gear.
  if (Object.keys(r.ingredients).some((id) => e.enchants?.[id]?.length)) return "Use unenchanted materials; runed gear cannot be reforged.";
  return undefined;
}

export function forgeEquipment(e: EstateState, c: Character, recipeId: string, bonus = 0): Result | string {
  const recipe = registries.get<ForgeRecipe>("forging", recipeId);
  if (!recipe) return "Unknown forging recipe.";
  const blocked = forgeBlocked(e, c, recipe);
  if (blocked) return blocked;
  const inventory = { ...e.inventory };
  for (const [id, n] of Object.entries(recipe.ingredients)) {
    const remaining = (inventory[id] ?? 0) - n;
    if (remaining > 0) inventory[id] = remaining;
    else delete inventory[id];
  }
  inventory[recipe.output] = (inventory[recipe.output] ?? 0) + 1;
  const name = registries.get("items", recipe.output)?.name ?? recipe.name;
  const message = `${c.name} forged ${name}.`;
  return {
    estate: {
      ...e, inventory, gold: e.gold - recipe.gold,
      energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - recipe.energy },
      log: [{ day: e.day, text: message }, ...e.log].slice(0, 60),
    },
    character: gainClassXp(c, recipe.xp + challengeXp(bonus)), message,
  };
}