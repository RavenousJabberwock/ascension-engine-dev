import { applyAgeStatus } from "./ageing";
import { ADULT_AGE } from "./family";
/** Lifespan treated as immortal (matches undying followers). */
export const IMMORTAL_LIFESPAN = 9999;
/**
 * Laboratory alchemy (Spec §3, early tier): brew recipes from inventory and
 * drink consumables. Recipes live in registries/data/recipes.json.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import type { EstateState, Result } from "./estate";
import { boostedChance } from "./minigames";

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const addLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

/** Success chance uses intellect: d20 + mod vs difficulty + 5. */
export function brewChance(c: Character, r: RegistryEntry): number {
  const mod = Math.floor((c.abilities.intellect - 10) / 2);
  const need = Number(r["difficulty"]) + 5 - mod;
  return Math.max(5, Math.min(95, Math.round(((21 - need) / 20) * 100)));
}

export function missingFor(e: EstateState, r: RegistryEntry): string[] {
  const ing = r["ingredients"] as Record<string, number>;
  return Object.entries(ing).filter(([id, n]) => (e.inventory[id] ?? 0) < n).map(([id]) => registries.get("items", id)?.name ?? id);
}

export function brew(e: EstateState, c: Character, r: RegistryEntry, rand = Math.random, bonus = 0): Result | string {
  if ((e.rooms["laboratory"] ?? 0) < Number(r["labLevel"])) return `Needs a level ${String(r["labLevel"])} laboratory.`;
  const cost = Number(r["energy"]);
  if ((e.energy[c.id] ?? 0) < cost) return `${c.name} is too tired.`;
  const missing = missingFor(e, r);
  if (missing.length) return `Missing: ${missing.join(", ")}.`;
  const inv = { ...e.inventory };
  for (const [id, n] of Object.entries(r["ingredients"] as Record<string, number>)) {
    inv[id] = (inv[id] ?? 0) - n;
    if (inv[id] <= 0) delete inv[id];
  }
  const ok = rand() * 100 < boostedChance(brewChance(c, r), bonus);
  const out = String(r["output"]);
  if (ok) inv[out] = (inv[out] ?? 0) + 1;
  const message = ok ? `${c.name} brewed a ${r.name}.` : `${c.name}'s ${r.name} curdled — ingredients lost.`;
  const estate = addLog({ ...e, inventory: inv, energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - cost } }, message);
  return { estate, character: c, message };
}

/** Drink/apply a consumable that has a "use" block. */
export function useItem(e: EstateState, c: Character, itemId: string): Result | string {
  const it = registries.get("items", itemId);
  const use = it?.["use"] as
    | { cures?: string; stress?: number; energy?: number; lifespan?: number; rejuvenate?: number; immortal?: boolean; buff?: { ability: keyof AbilityScores; amount: number; days: number } }
    | undefined;
  if (!it || !use) return "That can't be used.";
  if ((e.inventory[itemId] ?? 0) < 1) return "None left.";
  const inv = { ...e.inventory, [itemId]: (e.inventory[itemId] ?? 0) - 1 };
  if (inv[itemId] === 0) delete inv[itemId];
  let statusEffects = use.cures
    ? use.cures === "*"
      ? []
      : c.statusEffects.filter((s) => s.id !== use.cures)
    : c.statusEffects;
  if (use.buff) {
    const id = `elixir-${use.buff.ability}`;
    statusEffects = [
      ...statusEffects.filter((s) => s.id !== id),
      { id, name: it.name, daysRemaining: use.buff.days, blocksStrenuous: false, modifiers: { [use.buff.ability]: use.buff.amount } },
    ];
  }
  const character: Character = {
    ...c,
    psyche: { ...c.psyche, stress: clamp(c.psyche.stress + (use.stress ?? 0)) },
    statusEffects,
  };
  if (use.lifespan) character.maxLifespan = Math.min(IMMORTAL_LIFESPAN, character.maxLifespan + use.lifespan);
  if (use.rejuvenate) character.age = Math.max(Math.min(character.age, ADULT_AGE), character.age - use.rejuvenate);
  if (use.immortal) character.maxLifespan = IMMORTAL_LIFESPAN;
  const aged = use.lifespan || use.rejuvenate || use.immortal ? applyAgeStatus(character) : character;
  const energy = use.energy ? { ...e.energy, [c.id]: clamp((e.energy[c.id] ?? 0) + use.energy) } : e.energy;
  const message = `${c.name} used a ${it.name}.`;
  return { estate: addLog({ ...e, inventory: inv, energy }, message), character: aged, message };
}
