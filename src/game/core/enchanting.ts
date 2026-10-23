/**
 * Equipment enchanting (Spec §3): enchants are a JSON registry applied to
 * equippable items in the estate packs. Enchantments are recorded on the
 * estate (`enchants`, optional for older saves) and gearBonus adds them to
 * any character wearing that item.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";

export interface EnchantBonus { attack?: number; defense?: number; hp?: number }

export const enchantsOn = (e: EstateState, itemId: string): RegistryEntry[] =>
  (e.enchants?.[itemId] ?? []).map((id) => registries.get("enchants", id)).filter((x): x is RegistryEntry => Boolean(x));

/** Summed enchantment bonuses for one item id. */
export function enchantBonus(e: EstateState, itemId: string): Required<EnchantBonus> {
  const t = { attack: 0, defense: 0, hp: 0 };
  for (const en of enchantsOn(e, itemId)) {
    const b = en["bonus"] as EnchantBonus;
    t.attack += b.attack ?? 0; t.defense += b.defense ?? 0; t.hp += b.hp ?? 0;
  }
  return t;
}

/** Reagent ids the estate is short of for this enchantment. */
export function enchantMissing(e: EstateState, en: RegistryEntry): string[] {
  const reagents = en["reagents"] as Record<string, number>;
  return Object.entries(reagents).filter(([id, n]) => (e.inventory[id] ?? 0) < n).map(([id]) => id);
}

export interface EnchantResult { estate: EstateState; message: string }

/** Imbue an item in the packs with an enchantment. Costs the enchanter energy. */
export function enchantItem(e: EstateState, caster: Character, itemId: string, enchantId: string): EnchantResult | string {
  const it = registries.get("items", itemId);
  if (!it?.["equip"]) return "That can't be enchanted.";
  if ((e.inventory[itemId] ?? 0) < 1) return "None of those in the packs.";
  const en = registries.get("enchants", enchantId);
  if (!en) return "Unknown enchantment.";
  if ((e.enchants?.[itemId] ?? []).includes(enchantId)) return `That already bears ${en.name}.`;
  const lab = e.rooms["laboratory"] ?? 0;
  if (lab < Number(en["labLevel"])) return `Needs a level ${String(en["labLevel"])} laboratory.`;
  const cost = Number(en["energy"]);
  if ((e.energy[caster.id] ?? 0) < cost) return `${caster.name} is too tired.`;
  const missing = enchantMissing(e, en);
  if (missing.length) return `Missing: ${missing.map((id) => registries.get("items", id)?.name ?? id).join(", ")}.`;

  const inv = { ...e.inventory };
  for (const [id, n] of Object.entries(en["reagents"] as Record<string, number>)) {
    inv[id] = (inv[id] ?? 0) - n;
    if (inv[id]! <= 0) delete inv[id];
  }
  const message = `${caster.name} enchants the ${it.name} with ${en.name}.`;
  return {
    estate: {
      ...e,
      inventory: inv,
      enchants: { ...e.enchants, [itemId]: [...(e.enchants?.[itemId] ?? []), enchantId] },
      energy: { ...e.energy, [caster.id]: (e.energy[caster.id] ?? 0) - cost },
      log: [{ day: e.day, text: message }, ...e.log].slice(0, 60),
    },
    message,
  };
}
