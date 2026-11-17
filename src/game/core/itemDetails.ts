import { registries } from "../registries/registry";
import { battleItem, battleItemEffect } from "./battleItems";
import { gearOf } from "./equipment";
import { enchantBonus, enchantsOn } from "./enchanting";
import type { EstateState } from "./estate";
import type { AbilityScores } from "./entities";

interface ItemUse {
  cures?: string;
  stress?: number;
  energy?: number;
  buff?: { ability: keyof AbilityScores; amount: number; days: number };
}

/** Resolve current registry content; inventory stores quantities, never copies of item definitions. */
export function itemDetails(id: string, estate?: EstateState) {
  const item = battleItem(id);
  const gear = gearOf(item?.id ?? id);
  const bonus = estate ? enchantBonus(estate, item?.id ?? id) : { attack: 0, defense: 0, hp: 0 };
  const teaches = typeof item?.["teaches"] === "string" ? item["teaches"] : undefined;
  return {
    id,
    name: item?.name ?? id,
    description: item?.description,
    kind: item?.kind,
    grade: String(item?.["grade"] ?? "standard"),
    gear: gear ? { slot: gear.slot, attack: (gear.attack ?? 0) + bonus.attack, defense: (gear.defense ?? 0) + bonus.defense, hp: (gear.hp ?? 0) + bonus.hp } : undefined,
    battle: battleItemEffect(id),
    use: item?.["use"] as ItemUse | undefined,
    teaches: teaches ? registries.get("spells", teaches)?.name ?? teaches : undefined,
    enchantments: estate ? enchantsOn(estate, item?.id ?? id).map(en => en.name) : [],
  };
}