/** Contracted caravans: reserve cargo now, sell at the destination's arrival-day bid. */
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { buyPrice } from "./livingWorld";
import { recordExchangeAction } from "./exchange";

export interface TradeMarket extends RegistryEntry {
  mile: number;
  dailySupply: number;
  ambushRisk?: number;
  offers: Record<string, number>;
}
export interface CaravanOrder {
  id: number; sourceId: string; destinationId: string; itemId: string; quantity: number;
  sentDay: number; arrivesDay: number; cost: number; fee: number; expectedRevenue: number;
  risk?: number; lostUnits?: number; insurancePremium?: number;
}
export interface CaravanSettlement extends CaravanOrder { settledDay: number; revenue: number; profit: number; reimbursement?: number }
export interface CaravanState {
  nextId: number;
  orders: CaravanOrder[];
  history: CaravanSettlement[];
  supplyDay: number;
  reserved: Record<string, number>;
}
export const CARAVAN_ENERGY = 20;
export const CARAVAN_LIMIT = 3;
export const allTradeMarkets = () => registries.all<TradeMarket>("tradeMarkets");
export const caravanState = (e: EstateState): CaravanState => e.caravans ?? {
  nextId: 1, orders: [], history: [], supplyDay: e.day, reserved: {},
};
export function tradeQuote(e: EstateState, marketId: string, itemId: string) {
  const market = registries.get<TradeMarket>("tradeMarkets", marketId);
  const multiplier = market?.offers[itemId];
  if (!market || multiplier === undefined || !registries.get("items", itemId)) return undefined;
  const ask = Math.max(1, Math.round(buyPrice(e, itemId) * multiplier));
  const state = caravanState(e);
  const used = state.supplyDay === e.day ? state.reserved[`${marketId}:${itemId}`] ?? 0 : 0;
  return { ask, bid: Math.max(1, Math.floor(ask * 0.85)), supply: Math.max(0, market.dailySupply - used) };
}
export function caravanRoute(sourceId: string, destinationId: string) {
  const source = registries.get<TradeMarket>("tradeMarkets", sourceId);
  const destination = registries.get<TradeMarket>("tradeMarkets", destinationId);
  if (!source || !destination || source.id === destination.id) return undefined;
  const days = Math.max(1, Math.abs(source.mile - destination.mile));
  return { days, fee: 8 + 4 * days };
}
export function caravanRisk(sourceId: string, destinationId: string): number {
  return Math.max(registries.get<TradeMarket>("tradeMarkets", sourceId)?.ambushRisk ?? 0, registries.get<TradeMarket>("tradeMarkets", destinationId)?.ambushRisk ?? 0);
}
export const caravanPremium = (cargoCost: number, insured: boolean) => insured ? Math.max(1, Math.ceil(cargoCost * 0.1)) : 0;
export function caravanBlocked(e: EstateState, c: Character, sourceId: string, destinationId: string, itemId: string, quantity: number, insured = false): string | undefined {
  if (e.adventure) return "Return to the manor before commissioning a caravan.";
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) return "Choose 1–20 whole cargo units.";
  const route = caravanRoute(sourceId, destinationId);
  const source = tradeQuote(e, sourceId, itemId), destination = tradeQuote(e, destinationId, itemId);
  if (!route || !source || !destination) return "Choose two different trading posts and an available commodity.";
  if (caravanState(e).orders.length >= CARAVAN_LIMIT) return "All three caravans are already on the road.";
  if (c.statusEffects.some(s => s.blocksStrenuous)) return `${c.name} needs to recover first.`;
  if ((e.energy[c.id] ?? 0) < CARAVAN_ENERGY) return `${c.name} is too tired to prepare cargo.`;
  if (source.supply < quantity) return "Not enough cargo at this source today.";
  if (e.gold < source.ask * quantity + route.fee) return "Not enough gold including freight.";
  if (e.gold < source.ask * quantity + route.fee + caravanPremium(source.ask * quantity, insured)) return "Not enough gold including insurance.";
  return undefined;
}
export function dispatchCaravan(e: EstateState, c: Character, sourceId: string, destinationId: string, itemId: string, quantity: number, insured = false, rng: () => number = Math.random): EstateState | string {
  const blocked = caravanBlocked(e, c, sourceId, destinationId, itemId, quantity, insured);
  if (blocked) return blocked;
  const route = caravanRoute(sourceId, destinationId);
  const source = tradeQuote(e, sourceId, itemId), destination = tradeQuote(e, destinationId, itemId);
  if (!route || !source || !destination) return "That trade route is unavailable.";
  const state = caravanState(e);
  const order: CaravanOrder = {
    id: state.nextId, sourceId, destinationId, itemId, quantity, sentDay: e.day,
    arrivesDay: e.day + route.days, cost: source.ask * quantity, fee: route.fee, expectedRevenue: destination.bid * quantity,
    risk: caravanRisk(sourceId, destinationId),
    lostUnits: rng() < caravanRisk(sourceId, destinationId) ? Math.ceil(quantity / 2) : 0,
    insurancePremium: caravanPremium(source.ask * quantity, insured),
  };
  const key = `${sourceId}:${itemId}`;
  const reserved = state.supplyDay === e.day ? { ...state.reserved } : {};
  reserved[key] = (reserved[key] ?? 0) + quantity;
  const text = `Caravan #${order.id}: ${quantity}× ${registries.get("items", itemId)?.name} bound for ${registries.get("tradeMarkets", destinationId)?.name}; ${order.cost + order.fee + (order.insurancePremium ?? 0)}g paid, arrival Day ${order.arrivesDay}${insured ? "; cargo insured" : ""}.`;
  return recordExchangeAction({
    ...e, gold: e.gold - order.cost - order.fee - (order.insurancePremium ?? 0),
    energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - CARAVAN_ENERGY },
    caravans: { ...state, nextId: state.nextId + 1, orders: [...state.orders, order], supplyDay: e.day, reserved },
    log: [{ day: e.day, text }, ...e.log].slice(0, 60),
  }, "trade");
}
/** Called after dawn weather/conditions update. Removing due orders makes settlement idempotent. */
export function advanceCaravans(e: EstateState): EstateState {
  if (!e.caravans) return e;
  const due = e.caravans.orders.filter(o => o.arrivesDay <= e.day);
  if (!due.length) return e;
  const settlements = due.map(o => {
    const lostUnits = o.lostUnits ?? 0;
    const revenue = (tradeQuote(e, o.destinationId, o.itemId)?.bid ?? 0) * (o.quantity - lostUnits);
    const reimbursement = (o.insurancePremium ?? 0) > 0 ? Math.floor(o.cost * lostUnits / o.quantity) : 0;
    return { ...o, settledDay: e.day, revenue, reimbursement, profit: revenue + reimbursement - o.cost - o.fee - (o.insurancePremium ?? 0) };
  });
  const messages = settlements.map(o => ({ day: e.day, text: `Caravan #${o.id}: ${(o.lostUnits ?? 0) > 0 ? `ambushed, ${o.lostUnits} cargo units lost; ` : "safe arrival; "}sold for ${o.revenue}g, insurance paid ${o.reimbursement}g (${o.profit >= 0 ? "+" : ""}${o.profit}g net after all costs).` }));
  return recordExchangeAction({ ...e,
    gold: e.gold + settlements.reduce((sum, o) => sum + o.revenue + o.reimbursement, 0),
    caravans: { ...e.caravans, orders: e.caravans.orders.filter(o => o.arrivesDay > e.day), history: [...settlements, ...e.caravans.history] },
    log: [...messages, ...e.log].slice(0, 60),
  }, "trade");
}