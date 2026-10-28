import { registries, type RegistryEntry } from "../registries/registry";
import type { BattleUnit } from "./adventure";

export interface BattleItemEffect { hp?: number; mp?: number; revive?: number }
// Earlier adventure saves used this unregistered id for chest rewards.
export function battleItem(id: string): RegistryEntry | undefined {
  return registries.get("items", id === "healing-draught" ? "minor-healing-draught" : id);
}
export function battleItemEffect(id: string): BattleItemEffect | undefined {
  return battleItem(id)?.["battle"] as BattleItemEffect | undefined;
}
export function recoveryMissing(unit: BattleUnit, itemId: string): string | undefined {
  const fx = battleItemEffect(itemId);
  if (!fx) return "That item cannot be used on a journey.";
  if (fx.revive) return unit.hp > 0 ? "Choose a knocked-out ally." : undefined;
  if (unit.hp <= 0) return "That ally needs a revival item.";
  if (fx.hp && unit.hp < unit.maxHp || fx.mp && unit.mp < unit.maxMp) return undefined;
  return "That ally does not need this item.";
}
export function recoverUnit(unit: BattleUnit, itemId: string): BattleUnit {
  const fx = battleItemEffect(itemId);
  if (!fx) return unit;
  return { ...unit, hp: Math.min(unit.maxHp, unit.hp + (fx.revive ?? fx.hp ?? 0)), mp: Math.min(unit.maxMp, unit.mp + (fx.mp ?? 0)) };
}
export function recoveryLabel(id: string): string {
  const fx = battleItemEffect(id);
  return fx?.revive ? `Revive · ${fx.revive} HP` : [fx?.hp ? `+${fx.hp} HP` : "", fx?.mp ? `+${fx.mp} MP` : ""].filter(Boolean).join(" · ");
}