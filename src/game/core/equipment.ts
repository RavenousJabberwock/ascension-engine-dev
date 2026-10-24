/**
 * Equipment paperdolls: characters wear gear taken from the shared estate packs.
 * Gear stats live in each item's `equip` block in items.json ({ slot, attack, defense, hp }).
 * `equipment` is optional on Character so older saves load with empty slots.
 */
import { registries } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { enchantBonus } from "./enchanting";

export type Slot = "mainHand" | "offHand" | "armor" | "accessory" | "mainHand2" | "offHand2";
export const SLOT_LABELS: Record<Slot, string> = {
  mainHand: "Main hand", offHand: "Off hand", armor: "Armor", accessory: "Accessory",
  mainHand2: "Second main hand", offHand2: "Second off hand",
};
export interface GearStats { slot: "hand" | "offHand" | "armor" | "accessory"; attack?: number; defense?: number; hp?: number }

export const gearOf = (itemId: string): GearStats | undefined =>
  registries.get("items", itemId)?.["equip"] as GearStats | undefined;

/** Extra Arms graft adds a second pair of hand slots. */
export function slotsFor(c: Character): Slot[] {
  const base: Slot[] = ["mainHand", "offHand", "armor", "accessory"];
  return c.grafts.some((g) => g.traitId === "extra-arms") ? [...base, "mainHand2", "offHand2"] : base;
}

export function fits(slot: Slot, g: GearStats): boolean {
  if (slot === "armor" || slot === "accessory") return g.slot === slot;
  if (slot === "offHand" || slot === "offHand2") return g.slot === "offHand" || g.slot === "hand";
  return g.slot === "hand";
}

export function gearBonus(c: Character, e?: EstateState) {
  const t = { attack: 0, defense: 0, hp: 0 };
  for (const id of Object.values(c.equipment ?? {})) {
    const g = id ? gearOf(id) : undefined;
    if (g) { t.attack += g.attack ?? 0; t.defense += g.defense ?? 0; t.hp += g.hp ?? 0; }
    if (e && id) {
      const b = enchantBonus(e, id);
      t.attack += b.attack; t.defense += b.defense; t.hp += b.hp;
    }
  }
  return t;
}

export interface EquipResult { estate: EstateState; character: Character }

export function unequip(e: EstateState, c: Character, slot: Slot): EquipResult | string {
  const id = c.equipment?.[slot];
  if (!id) return "Nothing equipped there.";
  const equipment = { ...c.equipment }; delete equipment[slot];
  return { estate: { ...e, inventory: { ...e.inventory, [id]: (e.inventory[id] ?? 0) + 1 } }, character: { ...c, equipment } };
}

export function equip(e: EstateState, c: Character, slot: Slot, itemId: string): EquipResult | string {
  const g = gearOf(itemId);
  if (!g) return "That can't be worn.";
  if (!slotsFor(c).includes(slot)) return `${c.name} has no ${SLOT_LABELS[slot].toLowerCase()}.`;
  if (!fits(slot, g)) return `That doesn't go in the ${SLOT_LABELS[slot].toLowerCase()} slot.`;
  if ((e.inventory[itemId] ?? 0) < 1) return "None left in the packs.";
  let estate = e, character = c;
  if (c.equipment?.[slot]) { const r = unequip(e, c, slot); if (typeof r === "string") return r; ({ estate, character } = r); }
  const inv = { ...estate.inventory, [itemId]: (estate.inventory[itemId] ?? 0) - 1 };
  if (inv[itemId]! <= 0) delete inv[itemId];
  return { estate: { ...estate, inventory: inv }, character: { ...character, equipment: { ...character.equipment, [slot]: itemId } } };
}
