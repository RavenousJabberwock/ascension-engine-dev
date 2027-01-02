/** Short selling: borrowed shares sold now, bought back later. Pure and save-contained. */
import { registries } from "../registries/registry";
import type { EstateState } from "./estate";
import { brokerageFee, exchangeFor, isDividendDay, type Stock } from "./exchange";

export interface ShortPosition { shares: number; entry: number; locked: number; openedDay: number }
/** Collateral posted on top of the sale proceeds (both held by the broker). */
export const SHORT_MARGIN = 0.5;
/** Daily borrowing fee as a share of the position's opening value. */
export const SHORT_BORROW_RATE = 0.002;
/** The broker buys the shares back at dawn once the quote reaches this multiple of the entry price. */
export const MARGIN_CALL = 1.5;

export const shortsOf = (e: EstateState) => e.exchange?.shorts ?? {};
/** What the lender takes from the held funds at the dawn of the given day. */
export function shortCharges(pos: ShortPosition, stock: Stock | undefined, day: number) {
  const fee = Math.ceil(pos.entry * pos.shares * SHORT_BORROW_RATE);
  const dividend = isDividendDay(day) ? pos.shares * (stock?.dividend ?? 0) : 0;
  return { fee, dividend, total: fee + dividend };
}
/** The broker buys back when the quote reaches the price trigger or the held funds no longer cover the shares. */
const forced = (pos: ShortPosition, locked: number, price: number) => price >= pos.entry * MARGIN_CALL || locked <= price * pos.shares;
/** Read-only forecast of the next dawn, using the same rules as settlement so warnings cannot drift from it. */
export function assessShort(e: EstateState, stockId: string) {
  const pos = shortsOf(e)[stockId];
  if (!pos) return undefined;
  const stock = registries.get<Stock>("stocks", stockId), price = e.exchange?.quotes[stockId]?.price ?? pos.entry;
  const next = shortCharges(pos, stock, e.day + 1);
  const lockedAfter = Math.max(0, pos.locked - next.total);
  const priceTrigger = Math.ceil(pos.entry * MARGIN_CALL), fundsTrigger = Math.ceil(lockedAfter / pos.shares);
  return { price, dailyFee: next.fee, dividendOwed: pos.shares * (stock?.dividend ?? 0), nextCharges: next.total, lockedAfter,
    priceTrigger, fundsTrigger, trigger: Math.min(priceTrigger, fundsTrigger),
    atRiskNow: forced(pos, pos.locked, price), atRiskAtDawn: forced(pos, lockedAfter, price) };
}
const log = (x: ReturnType<typeof exchangeFor>, day: number, text: string) => [{ day, text }, ...x.ledger].slice(0, 40);

export function openShort(e: EstateState, stockId: string, quantity: number): EstateState | string {
  if (e.adventure) return "Return to town before trading.";
  const s = registries.get<Stock>("stocks", stockId);
  if (!s || !Number.isSafeInteger(quantity) || quantity < 1 || quantity > 10000) return "Choose 1–10,000 whole shares.";
  const x = exchangeFor(e), price = x.quotes[stockId]?.price;
  if (!price) return "This company is not listed.";
  const value = price * quantity, collateral = Math.ceil(value * SHORT_MARGIN), fee = brokerageFee(value);
  if (e.gold < collateral + fee) return "Not enough gold for collateral and brokerage.";
  const old = x.shorts?.[stockId];
  const shares = (old?.shares ?? 0) + quantity;
  const pos: ShortPosition = { shares, entry: ((old?.entry ?? 0) * (old?.shares ?? 0) + value) / shares, locked: (old?.locked ?? 0) + value + collateral, openedDay: old?.openedDay ?? e.day };
  return { ...e, gold: e.gold - collateral - fee, exchange: { ...x, shorts: { ...x.shorts, [stockId]: pos }, ledger: log(x, e.day, `Shorted ${quantity} ${s.symbol} at ${price}g; posted ${collateral}g collateral, brokerage ${fee}g.`) } };
}

export function coverShort(e: EstateState, stockId: string, quantity: number): EstateState | string {
  if (e.adventure) return "Return to town before trading.";
  const x = exchangeFor(e), pos = x.shorts?.[stockId], price = x.quotes[stockId]?.price;
  if (!pos || !price) return "You have no short position in that company.";
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > pos.shares) return "You have not shorted that many shares.";
  const cost = price * quantity, fee = brokerageFee(cost), release = pos.locked * quantity / pos.shares;
  const net = Math.floor(release - cost - fee);
  if (e.gold + net < 0) return "Not enough gold to buy back these shares.";
  const rest = pos.shares - quantity;
  const shorts = { ...x.shorts };
  if (rest) shorts[stockId] = { ...pos, shares: rest, locked: pos.locked - release }; else delete shorts[stockId];
  const profit = Math.round((pos.entry - price) * quantity - fee);
  const sym = registries.get<Stock>("stocks", stockId)?.symbol ?? stockId;
  return { ...e, gold: e.gold + net, exchange: { ...x, shorts, ledger: log(x, e.day, `Covered ${quantity} ${sym} at ${price}g; ${profit >= 0 ? "profit" : "loss"} ${Math.abs(profit)}g.`), transactions: [{ day: e.day, kind: "sell", stockId, quantity, amount: net, profit }, ...(x.transactions ?? [])] } };
}

/** Dawn: borrow fees and dividends owed to the lender come out of the locked funds; margin calls force a buy-back. Call after quotes update. */
export function settleShorts(e: EstateState): EstateState {
  const x = e.exchange;
  if (!x?.shorts || !Object.keys(x.shorts).length) return e;
  const shorts: Record<string, ShortPosition> = {};
  let gold = e.gold, ledger = x.ledger;
  for (const [id, pos] of Object.entries(x.shorts)) {
    const s = registries.get<Stock>("stocks", id), price = x.quotes[id]?.price ?? pos.entry;
    const locked = Math.max(0, pos.locked - shortCharges(pos, s, e.day).total);
    if (forced(pos, locked, price)) {
      const back = Math.max(0, Math.floor(locked - price * pos.shares));
      gold += back;
      ledger = [{ day: e.day, text: `Margin call: broker bought back ${pos.shares} ${s?.symbol ?? id} at ${price}g; ${back}g collateral returned.` }, ...ledger];
    } else shorts[id] = { ...pos, locked };
  }
  return { ...e, gold, exchange: { ...x, shorts, ledger: ledger.slice(0, 40) } };
}
