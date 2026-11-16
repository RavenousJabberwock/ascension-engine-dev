import type { EstateState } from "./estate";
import { allStocks, exchangeFor } from "./exchange";
import { SEASON_LENGTH, seasonFor, seasonYear } from "./seasons";

export function investmentDate(day: number): string {
  return `${seasonFor(day)?.name ?? "Season"} ${(Math.max(1, day) - 1) % SEASON_LENGTH + 1}, Year ${seasonYear(day)} · Day ${day}`;
}
export function investmentSummary(e: EstateState) {
  const x = exchangeFor(e);
  const stocks = allStocks().filter(s => (x.holdings[s.id]?.shares ?? 0) > 0).map(s => {
    const h = x.holdings[s.id];
    const shares = h?.shares ?? 0, cost = h?.cost ?? 0;
    const price = x.quotes[s.id]?.price ?? s.basePrice;
    return { ...s, shares, cost, price, value: shares * price, unrealized: shares * price - cost };
  });
  const bonds = [...(x.bonds ?? [])].sort((a, b) => a.maturesDay - b.maturesDay || a.id - b.id);
  const stockValue = stocks.reduce((sum, s) => sum + s.value, 0);
  const principal = bonds.reduce((sum, h) => sum + h.principal, 0);
  const bondInterest = bonds.reduce((sum, h) => sum + h.payout - h.principal, 0);
  const realized = (x.transactions ?? []).reduce((sum, t) => sum + t.profit, 0) + (x.bondHistory ?? []).reduce((sum, h) => sum + h.received - h.principal, 0);
  const dividends = stocks.reduce((sum, s) => sum + s.shares * s.dividend, 0);
  const dividendDay = e.day + (7 - e.day % 7);
  const schedule = bonds.map(h => ({ day: h.maturesDay, amount: h.payout, label: h.bondId, kind: "bond" as "bond" | "dividend" }));
  if (dividends) schedule.push({ day: dividendDay, amount: dividends, label: "Share dividends", kind: "dividend" });
  schedule.sort((a, b) => a.day - b.day);
  return { stocks, bonds, stockValue, principal, bondInterest, realized, unrealized: stocks.reduce((sum, s) => sum + s.unrealized, 0), dividends, dividendDay, schedule, investedValue: stockValue + principal };
}