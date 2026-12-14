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
export type CaravanEscortOutcome = "victory" | "defeat" | "yield";
export interface CaravanOrder {
  id: number; sourceId: string; destinationId: string; itemId: string; quantity: number;
  sentDay: number; arrivesDay: number; cost: number; fee: number; expectedRevenue: number;
  risk?: number; lostUnits?: number; insurancePremium?: number;
  /** The household member travelling with this shipment; optional for legacy orders. */
  escortId?: string;
  /** Saved foes and a due ambush wait for a manual defence instead of settling cargo away. */
  foes?: string[];
  ambushPending?: boolean;
  escortOutcome?: CaravanEscortOutcome;
}
export interface CaravanSettlement extends CaravanOrder { settledDay: number; revenue: number; profit: number; reimbursement?: number }
export interface CaravanState {
  nextId: number;
  orders: CaravanOrder[];
  history: CaravanSettlement[];
  supplyDay: number;
  reserved: Record<string, number>;
  /** Completed-delivery standing by trading post; optional for older saves. */
  reputation?: Record<string, number>;
}
export const CARAVAN_ENERGY = 20;
export const CARAVAN_ESCORT_ENERGY = 20;
export const CARAVAN_LIMIT = 3;
export const allTradeMarkets = () => registries.all<TradeMarket>("tradeMarkets");
export const TRADE_RANK_NAMES = ["Outsider", "Known", "Trusted", "Preferred", "Partner", "Factor"] as const;
export const tradeReputation = (e: EstateState, marketId: string): number => caravanState(e).reputation?.[marketId] ?? 0;
export const tradeRank = (e: EstateState, marketId: string): number => Math.min(5, Math.floor(tradeReputation(e, marketId) / 3));
export const tradeRankName = (e: EstateState, marketId: string): string => TRADE_RANK_NAMES[tradeRank(e, marketId)] ?? "Outsider";
export const caravanState = (e: EstateState): CaravanState => e.caravans ?? {
  nextId: 1, orders: [], history: [], supplyDay: e.day, reserved: {},
};
export function tradeQuote(e: EstateState, marketId: string, itemId: string) {
  const market = registries.get<TradeMarket>("tradeMarkets", marketId);
  const multiplier = market?.offers[itemId];
  if (!market || multiplier === undefined || !registries.get("items", itemId)) return undefined;
  const ask = Math.max(1, Math.round(buyPrice(e, itemId) * multiplier));
  const state = caravanState(e);
  const rank = tradeRank(e, marketId);
  const used = state.supplyDay === e.day ? state.reserved[`${marketId}:${itemId}`] ?? 0 : 0;
  return { ask, bid: Math.max(1, Math.floor(ask * 0.85 * (1 + rank * 0.01))), supply: Math.max(0, market.dailySupply + rank * 2 - used) };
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
/** Bands are fixed when the order is commissioned, so reloading never changes the coming fight. */
export function caravanAmbushFoes(risk: number): string[] {
  return risk >= 0.2 ? ["bandit", "cutpurse", "bandit-captain"] : risk >= 0.12 ? ["bandit", "cutpurse"] : ["cutpurse", "bandit"];
}
export function caravanBlocked(e: EstateState, c: Character, sourceId: string, destinationId: string, itemId: string, quantity: number, insured = false, escorted = false): string | undefined {
  if (e.adventure) return "Return to the manor before commissioning a caravan.";
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > 20) return "Choose 1–20 whole cargo units.";
  const route = caravanRoute(sourceId, destinationId);
  const source = tradeQuote(e, sourceId, itemId), destination = tradeQuote(e, destinationId, itemId);
  if (!route || !source || !destination) return "Choose two different trading posts and an available commodity.";
  if (caravanState(e).orders.length >= CARAVAN_LIMIT) return "All three caravans are already on the road.";
  if (c.statusEffects.some(s => s.blocksStrenuous)) return `${c.name} needs to recover first.`;
  if ((e.energy[c.id] ?? 0) < CARAVAN_ENERGY + (escorted ? CARAVAN_ESCORT_ENERGY : 0)) return escorted ? `${c.name} needs ${CARAVAN_ENERGY + CARAVAN_ESCORT_ENERGY} energy to prepare and escort cargo.` : `${c.name} is too tired to prepare cargo.`;
  if (source.supply < quantity) return "Not enough cargo at this source today.";
  if (e.gold < source.ask * quantity + route.fee) return "Not enough gold including freight.";
  if (e.gold < source.ask * quantity + route.fee + caravanPremium(source.ask * quantity, insured)) return "Not enough gold including insurance.";
  return undefined;
}
export function dispatchCaravan(e: EstateState, c: Character, sourceId: string, destinationId: string, itemId: string, quantity: number, insured = false, rng: () => number = Math.random, escorted = false): EstateState | string {
  const blocked = caravanBlocked(e, c, sourceId, destinationId, itemId, quantity, insured, escorted);
  if (blocked) return blocked;
  const route = caravanRoute(sourceId, destinationId);
  const source = tradeQuote(e, sourceId, itemId), destination = tradeQuote(e, destinationId, itemId);
  if (!route || !source || !destination) return "That trade route is unavailable.";
  const state = caravanState(e);
  const risk = caravanRisk(sourceId, destinationId);
  const lostUnits = rng() < risk ? Math.ceil(quantity / 2) : 0;
  const order: CaravanOrder = {
    id: state.nextId, sourceId, destinationId, itemId, quantity, sentDay: e.day,
    arrivesDay: e.day + route.days, cost: source.ask * quantity, fee: route.fee, expectedRevenue: destination.bid * quantity,
    risk, lostUnits, insurancePremium: caravanPremium(source.ask * quantity, insured),
    ...(escorted ? { escortId: c.id, foes: lostUnits > 0 ? caravanAmbushFoes(risk) : [] } : {}),
  };
  const key = `${sourceId}:${itemId}`;
  const reserved = state.supplyDay === e.day ? { ...state.reserved } : {};
  reserved[key] = (reserved[key] ?? 0) + quantity;
  const text = `Caravan #${order.id}: ${quantity}× ${registries.get("items", itemId)?.name} bound for ${registries.get("tradeMarkets", destinationId)?.name}; ${order.cost + order.fee + (order.insurancePremium ?? 0)}g paid, arrival Day ${order.arrivesDay}${insured ? "; cargo insured" : ""}${escorted ? `; ${c.name} rides as escort` : ""}.`;
  return recordExchangeAction({
    ...e, gold: e.gold - order.cost - order.fee - (order.insurancePremium ?? 0),
    energy: { ...e.energy, [c.id]: (e.energy[c.id] ?? 0) - CARAVAN_ENERGY - (escorted ? CARAVAN_ESCORT_ENERGY : 0) },
    caravans: { ...state, nextId: state.nextId + 1, orders: [...state.orders, order], supplyDay: e.day, reserved },
    log: [{ day: e.day, text }, ...e.log].slice(0, 60),
  }, "trade");
}
/** Called after dawn weather/conditions update. Removing settled orders makes settlement idempotent. */
export function advanceCaravans(e: EstateState): EstateState {
  if (!e.caravans) return e;
  const arrivals = e.caravans.orders.filter(o => o.arrivesDay <= e.day && !o.ambushPending);
  if (!arrivals.length) return e;
  const challenged = arrivals.filter(o => o.escortId && !o.escortOutcome && (o.lostUnits ?? 0) > 0);
  const challengedIds = new Set(challenged.map(o => o.id));
  const due = arrivals.filter(o => !challengedIds.has(o.id));
  const settlements = due.map(o => {
    const lostUnits = o.lostUnits ?? 0;
    const revenue = (tradeQuote(e, o.destinationId, o.itemId)?.bid ?? 0) * (o.quantity - lostUnits);
    const reimbursement = (o.insurancePremium ?? 0) > 0 ? Math.floor(o.cost * lostUnits / o.quantity) : 0;
    return { ...o, settledDay: e.day, revenue, reimbursement, profit: revenue + reimbursement - o.cost - o.fee - (o.insurancePremium ?? 0) };
  });
  const messages = [
    ...challenged.map(o => ({ day: e.day, text: `Caravan #${o.id}: raiders block the road! ${o.lostUnits} cargo units are at risk unless the escort drives them off.` })),
    ...settlements.map(o => ({ day: e.day, text: `Caravan #${o.id}: ${o.escortOutcome === "victory" ? "escort repelled the ambush; " : (o.lostUnits ?? 0) > 0 ? `ambushed, ${o.lostUnits} cargo units lost; ` : "safe arrival; "}sold for ${o.revenue}g, insurance paid ${o.reimbursement}g (${o.profit >= 0 ? "+" : ""}${o.profit}g net after all costs).` })),
  ];
  const reputation = { ...e.caravans.reputation };
  for (const order of settlements) {
    reputation[order.sourceId] = (reputation[order.sourceId] ?? 0) + 1;
    reputation[order.destinationId] = (reputation[order.destinationId] ?? 0) + 1;
  }
  const next: EstateState = { ...e,
    gold: e.gold + settlements.reduce((sum, o) => sum + o.revenue + o.reimbursement, 0),
    caravans: { ...e.caravans,
      orders: e.caravans.orders.flatMap(o => challengedIds.has(o.id) ? [{ ...o, ambushPending: true }] : arrivals.some(a => a.id === o.id) ? [] : [o]),
      history: [...settlements, ...e.caravans.history], reputation,
    },
    log: [...messages, ...e.log].slice(0, 60),
  };
  return settlements.length ? recordExchangeAction(next, "trade") : next;
}

/** Resolve a saved road ambush once, then sell at the current destination bid. */
export function settleEscortedCaravan(e: EstateState, orderId: number, outcome: CaravanEscortOutcome): EstateState | string {
  const order = e.caravans?.orders.find(o => o.id === orderId && o.ambushPending);
  if (!order) return "That caravan has no ambush awaiting resolution.";
  const { ambushPending: _, ...pending } = order;
  const resolved: CaravanOrder = { ...pending, lostUnits: outcome === "victory" ? 0 : order.lostUnits ?? 0, escortOutcome: outcome };
  return advanceCaravans({ ...e, caravans: { ...e.caravans!, orders: e.caravans!.orders.map(o => o.id === orderId ? resolved : o) } });
}