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
  /** Optional so older saves load with no bonds. */
  bonds?: BondHolding[];
  bondHistory?: BondSettlement[];
  transactions?: InvestmentTransaction[];
  /** Optional short positions; older saves have none. */
  shorts?: Record<string, import("./shorts").ShortPosition>;
  shortsDay?: number;
}
export interface InvestmentTransaction { day: number; kind: "buy" | "sell" | "dividend"; stockId?: string; quantity?: number; amount: number; profit: number }
export interface BondSettlement extends BondHolding { settledDay: number; received: number; status: "matured" | "redeemed" }
export interface Bond extends RegistryEntry { term: number; rate: number; minimum: number }
export interface BondHolding { id: number; bondId: string; principal: number; boughtDay: number; maturesDay: number; payout: number }
export const allBonds = () => registries.all<Bond>("bonds");
export const bondPayout = (b: Bond, principal: number) => principal + Math.floor(principal * b.rate);
/** Early redemption returns 90% of principal and forfeits all interest. */
export const earlyRedemption = (h: BondHolding) => Math.floor(h.principal * 0.9);
export const allStocks = () => registries.all<Stock>("stocks");
/** The one dividend calendar: payouts, short obligations and every preview read it. */
export const DIVIDEND_INTERVAL = 7;
export const isDividendDay = (day: number) => day % DIVIDEND_INTERVAL === 0;
/** The next dividend dawn strictly after the given day. */
export const nextDividendDay = (day: number) => day + (DIVIDEND_INTERVAL - day % DIVIDEND_INTERVAL);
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
    if (isDividendDay(e.day)) dividends += (x.holdings[s.id]?.shares ?? 0) * s.dividend;
  }
  const ledger = [{ day: e.day, text: `Exchange closes: ${eventId ? registries.get("worldEvents", eventId)?.name : "steady regional trade"}.${dividends ? ` Dividends paid: ${dividends}g.` : ""}` }, ...x.ledger].slice(0, 40);
  const due = (x.bonds ?? []).filter(h => h.maturesDay <= e.day), matured = due.reduce((s, h) => s + h.payout, 0);
  const bondLedger = due.map(h => ({ day: e.day, text: `${registries.get("bonds", h.bondId)?.name ?? "Bond"} matured: ${h.payout}g paid.` }));
  const settlements: BondSettlement[] = due.map(h => ({ ...h, settledDay: e.day, received: h.payout, status: "matured" }));
  const dividendTransactions: InvestmentTransaction[] = dividends ? [{ day: e.day, kind: "dividend", amount: dividends, profit: dividends }] : [];
  return { ...e, gold: e.gold + dividends + matured, exchange: { ...x, lastDay: e.day, quotes, pending: {}, seenClears: clears, seenQuests: quests, ledger: [...bondLedger, ...ledger].slice(0, 40), bonds: (x.bonds ?? []).filter(h => h.maturesDay > e.day), bondHistory: [...settlements, ...(x.bondHistory ?? [])], transactions: [...dividendTransactions, ...(x.transactions ?? [])] } };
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
  const transaction: InvestmentTransaction = { day: e.day, kind: side, stockId, quantity, amount: side === "buy" ? -value - fee : value - fee, profit: side === "sell" ? value - fee - held.cost * quantity / held.shares : 0 };
  return { ...e, gold: e.gold + transaction.amount, exchange: { ...x, holdings: { ...x.holdings, [stockId]: position }, ledger: [{ day: e.day, text }, ...x.ledger].slice(0, 40), transactions: [transaction, ...(x.transactions ?? [])] } };
}
export function buyBond(e: EstateState, bondId: string, principal: number): EstateState | string {
  if (e.adventure) return "Return to town before trading.";
  const b = registries.get<Bond>("bonds", bondId);
  if (!b) return "This bond is not offered.";
  if (!Number.isSafeInteger(principal) || principal < b.minimum || principal > 100000) return `Invest ${b.minimum}–100,000 whole gold.`;
  if (e.gold < principal) return "Not enough gold.";
  const x = exchangeFor(e), held = x.bonds ?? [];
  const h: BondHolding = { id: Math.max(0, ...held.map(o => o.id), ...(x.bondHistory ?? []).map(o => o.id)) + 1, bondId, principal, boughtDay: e.day, maturesDay: e.day + b.term, payout: bondPayout(b, principal) };
  return { ...e, gold: e.gold - principal, exchange: { ...x, bonds: [...held, h], ledger: [{ day: e.day, text: `Bought ${b.name} for ${principal}g; pays ${h.payout}g on day ${h.maturesDay}.` }, ...x.ledger].slice(0, 40) } };
}
export function redeemBond(e: EstateState, holdingId: number): EstateState | string {
  if (e.adventure) return "Return to town before trading.";
  const x = exchangeFor(e), h = (x.bonds ?? []).find(o => o.id === holdingId);
  if (!h) return "You do not hold that bond.";
  const matured = e.day >= h.maturesDay;
  const back = matured ? h.payout : earlyRedemption(h);
  const settlement: BondSettlement = { ...h, settledDay: e.day, received: back, status: matured ? "matured" : "redeemed" };
  return { ...e, gold: e.gold + back, exchange: { ...x, bonds: (x.bonds ?? []).filter(o => o.id !== holdingId), bondHistory: [settlement, ...(x.bondHistory ?? [])], ledger: [{ day: e.day, text: `${registries.get("bonds", h.bondId)?.name ?? "Bond"} ${matured ? "matured" : "redeemed early"}: ${back}g paid.` }, ...x.ledger].slice(0, 40) } };
}
