import type { EstateState } from "./estate";
import { registries, type RegistryEntry } from "../registries/registry";
import { currentCondition } from "./livingWorld";
import { seasonMultiplier } from "./seasons";
import { weatherMultiplier } from "./weather";

export interface FarmDefinition extends RegistryEntry {
  category: string; room: string; cost: number; days: number; yield: number; price: number; upkeep: number; product: string;
}
export interface FarmHolding { count: number; nextDay: number; stock: number; invested: number; revenue: number; upkeepPaid: number }
export interface FarmingState { holdings: Record<string, FarmHolding>; lastDay: number; history: { day: number; text: string }[] }
export const farms = () => registries.all<FarmDefinition>("farms");
export const farmingFor = (e: EstateState): FarmingState => e.farming ?? { holdings: {}, lastDay: e.day, history: [] };
export function farmSpace(e: EstateState, room: string): { used: number; capacity: number } {
  return { used: farms().filter((f) => f.room === room).reduce((n, f) => n + (e.farming?.holdings[f.id]?.count ?? 0), 0), capacity: (e.rooms[room] ?? 0) * 2 };
}
export function farmBlocked(e: EstateState, id: string): string | null {
  const f = registries.get<FarmDefinition>("farms", id); if (!f) return "That farm investment is unavailable.";
  if (e.adventure) return "Finish your journey before investing.";
  const space = farmSpace(e, f.room);
  if (space.used >= space.capacity) return `Build or expand the ${registries.get("rooms", f.room)?.name} for more plots.`;
  return e.gold < f.cost ? "Not enough gold to invest." : null;
}
function record(e: EstateState, farming: FarmingState, text: string): EstateState {
  return { ...e, farming: { ...farming, history: [{ day: e.day, text }, ...farming.history].slice(0, 30) }, log: [{ day: e.day, text }, ...e.log].slice(0, 60) };
}
export function investFarm(e: EstateState, id: string): EstateState | string {
  const blocked = farmBlocked(e, id); if (blocked) return blocked;
  const f = registries.get<FarmDefinition>("farms", id); if (!f) return "Unknown investment.";
  const s = farmingFor(e), old = s.holdings[id];
  // Expansions restart the cycle so a newly purchased plot never gains an immediate harvest.
  const holding: FarmHolding = { count: (old?.count ?? 0) + 1, nextDay: e.day + f.days, stock: old?.stock ?? 0, invested: (old?.invested ?? 0) + f.cost, revenue: old?.revenue ?? 0, upkeepPaid: old?.upkeepPaid ?? 0 };
  return record({ ...e, gold: e.gold - f.cost }, { ...s, holdings: { ...s.holdings, [id]: holding } }, `Invested ${f.cost}g in ${f.name}. First harvest: day ${holding.nextDay}.`);
}
export function farmQuote(e: EstateState, f: FarmDefinition): number {
  const kind = f.category === "Trade crops" ? "reagent" : "food";
  const regional = currentCondition(e)?.["multipliers"] as Record<string, number> | undefined;
  return Math.max(1, Math.round(f.price * (regional?.[kind] ?? 1) * seasonMultiplier(e.day, kind) * weatherMultiplier(e, kind)));
}
/** Only dawn produces stock; saved lastDay prevents duplicate yields and upkeep on reload. */
export function advanceFarming(e: EstateState): EstateState {
  const s = e.farming; if (!s || s.lastDay >= e.day) return e;
  let gold = e.gold;
  const holdings = { ...s.holdings };
  const notes: string[] = [];
  for (const f of farms()) {
    const old = holdings[f.id]; if (!old) continue;
    const cost = f.upkeep * old.count * (e.day - s.lastDay), paid = Math.min(gold, cost);
    gold -= paid;
    const cycles = gold >= 0 && paid === cost && e.day >= old.nextDay ? 1 + Math.floor((e.day - old.nextDay) / f.days) : 0;
    const nextDay = e.day >= old.nextDay ? old.nextDay + (1 + Math.floor((e.day - old.nextDay) / f.days)) * f.days : old.nextDay;
    holdings[f.id] = { ...old, stock: old.stock + cycles * f.yield * old.count, nextDay, upkeepPaid: old.upkeepPaid + paid };
    if (cycles) notes.push(`${f.name}: ${cycles * f.yield * old.count} ${f.product} stored.`);
    if (paid < cost) notes.push(`${f.name}: insufficient upkeep; this cycle's yield is lost.`);
  }
  const next = { ...e, gold, farming: { ...s, holdings, lastDay: e.day } };
  return notes.length ? record(next, next.farming, notes.join(" ")) : next;
}
export function sellFarmHarvest(e: EstateState, id: string): EstateState | string {
  if (e.adventure) return "Finish your journey before selling farm goods.";
  const s = farmingFor(e), old = s.holdings[id], f = registries.get<FarmDefinition>("farms", id);
  if (!f || !old || old.stock < 1) return "No harvest ready to sell.";
  const pay = old.stock * farmQuote(e, f);
  return record({ ...e, gold: e.gold + pay }, { ...s, holdings: { ...s.holdings, [id]: { ...old, stock: 0, revenue: old.revenue + pay } } }, `Sold ${old.stock} ${f.product} for ${pay}g.`);
}