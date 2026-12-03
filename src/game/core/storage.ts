/** Carry limits and camping. Bags/tents are ordinary items with `storage`/`camp` blocks in items.json;
 *  storeroom space comes from the rooms registry — no save fields except the optional per-journey camp flag. */
import { registries } from "../registries/registry";
import type { EstateState } from "./estate";

export const BASE_CAPACITY = 40;
export const STOREROOM_SPACE = 25;

const storageOf = (id: string) => Number(registries.get("items", id)?.["storage"] ?? 0);
/** Each distinct bag type adds its space once; spare copies count as cargo. */
export function packCapacity(e: EstateState): number {
  let cap = BASE_CAPACITY + STOREROOM_SPACE * (e.rooms["storeroom"] ?? 0);
  for (const [id, n] of Object.entries(e.inventory)) if (n > 0) cap += storageOf(id);
  return cap;
}
export function itemsCarried(e: EstateState): number {
  let total = 0;
  for (const [id, n] of Object.entries(e.inventory)) if (n > 0) total += storageOf(id) > 0 ? n - 1 : n;
  return total;
}
export const freeSpace = (e: EstateState) => packCapacity(e) - itemsCarried(e);
/** Why a new item cannot be stored, or undefined. New bags always fit since they bring their own space. */
export function storeBlocked(e: EstateState, itemId: string): string | undefined {
  if (storageOf(itemId) > 0 && !(e.inventory[itemId] ?? 0)) return undefined;
  return freeSpace(e) < 1 ? "Your packs are full. Sell something, buy a bag or build a storeroom." : undefined;
}
/** Loot may overfill packs; an overfull party cannot set out until it lightens the load. */
export const overloaded = (e: EstateState) => freeSpace(e) < 0;

export interface CampKit { id: string; name: string; hp: number; mp: number }
/** Best tent owned (largest total restore). */
export function bestTent(e: EstateState): CampKit | undefined {
  let best: CampKit | undefined;
  for (const [id, n] of Object.entries(e.inventory)) {
    const it = registries.get("items", id), camp = it?.["camp"] as { hp: number; mp: number } | undefined;
    if (n > 0 && camp && (!best || camp.hp + camp.mp > best.hp + best.mp)) best = { id, name: String(it?.name), ...camp };
  }
  return best;
}
