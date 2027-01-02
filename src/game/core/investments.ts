import type { EstateState } from "./estate";
import { allStocks, exchangeFor, nextDividendDay } from "./exchange";
import { dailyInterest } from "./lending";
import { assessShort } from "./shorts";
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
  const dividendDay = nextDividendDay(e.day);
  const schedule = bonds.map(h => ({ day: h.maturesDay, amount: h.payout, label: h.bondId, kind: "bond" as "bond" | "dividend" }));
  if (dividends) schedule.push({ day: dividendDay, amount: dividends, label: "Share dividends", kind: "dividend" });
  schedule.sort((a, b) => a.day - b.day);
  const shorts = Object.entries(x.shorts ?? {}).map(([id, position]) => {
    const stock = allStocks().find(s => s.id === id);
    const price = x.quotes[id]?.price ?? position.entry;
    const coverValue = price * position.shares, a = assessShort(e, id);
    return { id, name: stock?.name ?? id, symbol: stock?.symbol ?? id, ...position, price, coverValue,
      equity: Math.max(0, Math.floor(position.locked - coverValue)),
      dailyFee: a?.dailyFee ?? 0, dividendOwed: a?.dividendOwed ?? 0,
      /** Quote at which the next dawn forces a buy-back, after that dawn's charges. */
      trigger: a?.trigger ?? 0, nextCharges: a?.nextCharges ?? 0,
      marginRisk: Boolean(a?.atRiskAtDawn) };
  });
  const shortEquity = shorts.reduce((sum, s) => sum + s.equity, 0);
  const loan = e.lending?.loan;
  const debt = loan?.owed ?? 0;
  const loanDailyInterest = loan ? dailyInterest(loan.principal, loan.rate) : 0;
  const loanDueEstimate = loan ? debt + Math.max(0, loan.dueDay - loan.lastDay) * loanDailyInterest : 0;
  const shortDividends = shorts.reduce((sum, s) => sum + s.dividendOwed, 0);
  const obligations = [] as { day: number; amount: number; label: string }[];
  if (loan) obligations.push({ day: loan.dueDay, amount: loanDueEstimate, label: "Moneylender repayment (estimated)" });
  if (shortDividends) obligations.push({ day: dividendDay, amount: shortDividends, label: "Short dividends owed to lenders" });
  obligations.sort((a, b) => a.day - b.day);
  return { stocks, bonds, stockValue, principal, bondInterest, realized, unrealized: stocks.reduce((sum, s) => sum + s.unrealized, 0), dividends, dividendDay, schedule, investedValue: stockValue + principal,
    shorts, shortEquity, debt, loanDailyInterest, loanDueEstimate, obligations,
    financialNetValue: e.gold + stockValue + principal + shortEquity - debt };
}