/** Pure, save-contained exchange. Quotes change at dawn, never on reload. */
import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";
import { seasonFor } from "./seasons";

export interface Stock extends RegistryEntry {
  symbol: string; basePrice: number; volatility: number; dividend: number;
  events: Record<string, number>; seasons: Record<string, number>; actions: Record<string, number>;
}
export interface ExchangeState {
  lastDay: number;
  quotes: Record<string, { price: number; previous: number; history: { day: number; price: number }[]; reasons: string[] }>;
  holdings: Record<string, { shares: number; cost: number }>;
  pending: Record<string, number>;
  seenClears: string[]; seenQuests: string[];
  ledger: { day: number; text: string }[];
}
export const allStocks = () => registries.all<Stock>("stocks");
export const brokerageFee = (value: number) => Math.max(1, Math.ceil(value * 0.01));
const claimed = (e: EstateState) => Object.keys(e.quests ?? {}).filter(id => e.quests?.[id]?.claimedDay !== undefined);
export function exchangeFor(e: EstateState): ExchangeState {
  return e.exchange ?? {
    lastDay: e.day, quotes: Object.fromEntries(allStocks().map(s => [s.id, { price: s.basePrice, previous: s.basePrice, history: [{ day: e.day, price: s.basePrice }], reasons: ["Opening quotation"] }])),
    holdings: {}, pending: {}, seenClears: [...(e.journeyProgress?.cleared ?? [])], seenQuests: claimed(e), ledger: [],
  };
}
export function recordExchangeAction(e: EstateState, action: string): EstateState {
  const x = exchangeFor(e);
  return { ...e, exchange: { ...x, pending: { ...x.pending, [action]: (x.pending[action] ?? 0) + 1 } } };
}
// Stable pseudo-noise based only on game day and company, not browser time.
function noise(day: number, id: string): number {
  let h = day * 2654435761;
  for (const c of id) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 10001) / 5000 - 1;
}
export function advanceExchange(e: EstateState): EstateState {
  if (!e.exchange) return { ...e, exchange: exchangeFor(e) };
  const x = e.exchange;
  if (x.lastDay >= e.day) return e;
  const clears = [...new Set(e.journeyProgress?.cleared ?? [])];
  const quests = claimed(e);
  const actions = { ...x.pending, clear: clears.filter(id => !x.seenClears.includes(id)).length, quest: quests.filter(id => !x.seenQuests.includes(id)).length };
  const eventId = e.regional && e.day <= e.regional.untilDay ? e.regional.conditionId : "";
  const season = seasonFor(e.day);
  const quotes: ExchangeState["quotes"] = {};
  let dividends = 0;
  for (const s of allStocks()) {
    const old = x.quotes[s.id];
    const previous = old?.price ?? s.basePrice;
    const event = s.events[eventId] ?? 0;
    const seasonal = s.seasons[season?.id ?? ""] ?? 0;
    const impact = Math.min(0.04, Object.entries(actions).reduce((sum, [id, n]) => sum + (s.actions[id] ?? 0) * n, 0));
    const change = Math.max(-0.12, Math.min(0.12, noise(e.day, s.id) * s.volatility + event + seasonal + impact + (s.basePrice - previous) / s.basePrice * 0.01));
    const price = Math.max(5, Math.min(s.basePrice * 10, Math.round(previous * (1 + change))));
    const reasons = [event ? `${registries.get("worldEvents", eventId)?.name ?? eventId}: ${event > 0 ? "+" : ""}${Math.round(event * 100)}% pressure` : "", seasonal ? `${season?.name}: seasonal demand` : "", impact ? "Household commerce, contracts or secured routes" : "", "Market speculation"].filter(Boolean);
    quotes[s.id] = { price, previous, history: [...(old?.history ?? []), { day: e.day, price }].slice(-30), reasons };
    if (e.day % 7 === 0) dividends += (x.holdings[s.id]?.shares ?? 0) * s.dividend;
  }
  const ledger = [{ day: e.day, text: `Exchange closes: ${eventId ? registries.get("worldEvents", eventId)?.name : "steady regional trade"}.${dividends ? ` Dividends paid: ${dividends}g.` : ""}` }, ...x.ledger].slice(0, 40);
  return { ...e, gold: e.gold + dividends, exchange: { ...x, lastDay: e.day, quotes, pending: {}, seenClears: clears, seenQuests: quests, ledger } };
}
export function tradeShares(e: EstateState, stockId: string, side: "buy" | "sell", quantity: number): EstateState | string {
  if (e.adventure) return "Return to town before trading.";
  const s = registries.get<Stock>("stocks", stockId);
  if (!s || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) return "Choose 1–10,000 whole shares.";
  const x = exchangeFor(e), quote = x.quotes[stockId];
  if (!quote) return "This company is not listed.";
  const held = x.holdings[stockId] ?? { shares: 0, cost: 0 };
  const value = quote.price * quantity, fee = brokerageFee(value);
  if (side === "buy" && e.gold < value + fee) return "Not enough gold including brokerage.";
  if (side === "sell" && held.shares < quantity) return "You do not own that many shares.";
  const position = side === "buy" ? { shares: held.shares + quantity, cost: held.cost + value + fee } : { shares: held.shares - quantity, cost: held.shares === quantity ? 0 : held.cost * (held.shares - quantity) / held.shares };
  const text = `${side === "buy" ? "Bought" : "Sold"} ${quantity} ${s.symbol} shares at ${quote.price}g; brokerage ${fee}g.`;
  return { ...e, gold: e.gold + (side === "buy" ? -value - fee : value - fee), exchange: { ...x, holdings: { ...x.holdings, [stockId]: position }, ledger: [{ day: e.day, text }, ...x.ledger].slice(0, 40) } };
}