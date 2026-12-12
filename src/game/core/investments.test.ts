import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, type EstateState } from "./estate";
import { advanceExchange, buyBond, redeemBond, tradeShares } from "./exchange";
import { investmentDate, investmentSummary } from "./investments";
import { takeLoan, dailyInterest, repayLoan } from "./lending";
import { openShort } from "./shorts";
beforeAll(bootstrapRegistries);
const base = () => ({ ...newEstate([]), gold: 1000 });
const result = (e: EstateState | string) => { if (typeof e === "string") throw new Error(e); return e; };
describe("investment tracker", () => {
  it("dates respect 90-day seasons and 360-day years", () => {
    expect(investmentDate(90)).toBe("Thawmonth (Spring) 90, Year 1 · Day 90");
    expect(investmentDate(91)).toBe("Highsun (Summer) 1, Year 1 · Day 91");
    expect(investmentDate(361)).toBe("Thawmonth (Spring) 1, Year 2 · Day 361");
  });
  it("tracks all three bond maturity dates and sorts upcoming payouts", () => {
    let e = result(buyBond(base(), "league-charter", 250));
    e = result(buyBond(e, "crown-season", 100));
    e = result(buyBond(e, "crown-short", 100));
    const p = investmentSummary(e);
    expect(p.schedule.map(s => [s.day, s.amount])).toEqual([[31, 104], [91, 115], [181, 337]]);
    expect(p.principal).toBe(450);
    expect(p.bondInterest).toBe(106);
  });
  it("retains maturity history and profit through reload without double payment", () => {
    const e = result(buyBond(base(), "crown-short", 100));
    const mature = advanceExchange({ ...e, day: 31 });
    expect(mature.exchange?.bondHistory?.[0]).toMatchObject({ status: "matured", received: 104, settledDay: 31, maturesDay: 31 });
    expect(investmentSummary(mature).realized).toBe(4);
    const restored = advanceExchange(JSON.parse(JSON.stringify(mature)));
    expect(restored.gold).toBe(mature.gold);
    expect(restored.exchange?.bondHistory).toHaveLength(1);
  });
  it("records early redemption loss and never reuses a settled bond id", () => {
    const e = result(redeemBond(result(buyBond(base(), "crown-short", 100)), 1));
    expect(investmentSummary(e).realized).toBe(-10);
    expect(e.exchange?.bondHistory?.[0]?.status).toBe("redeemed");
    expect(result(buyBond(e, "crown-short", 100)).exchange?.bonds?.[0]?.id).toBe(2);
  });
  it("collects an overdue bond in full rather than applying early penalties", () => {
    const e = result(buyBond(base(), "crown-short", 100));
    const paid = result(redeemBond({ ...e, day: 31 }, 1));
    expect(paid.gold).toBe(1004);
    expect(advanceExchange(paid).exchange?.bondHistory).toHaveLength(1);
  });
  it("includes brokerage in realized share loss and records dividends once", () => {
    const bought = result(tradeShares(base(), "caravan", "buy", 2));
    const sold = result(tradeShares(bought, "caravan", "sell", 1));
    expect(investmentSummary(sold).realized).toBe(-1.5);
    expect(investmentSummary(sold).unrealized).toBe(-0.5);
    expect(investmentSummary(sold).schedule).toContainEqual({ day: 7, amount: 1, label: "Share dividends", kind: "dividend" });
    const next = advanceExchange({ ...sold, day: 7 });
    expect(investmentSummary(next).realized).toBe(-0.5);
    expect(advanceExchange(next).exchange?.transactions).toHaveLength(3);
  });
  it("older saves start with no fabricated accounting history", () => {
    const p = investmentSummary(base());
    expect(p.realized).toBe(0);
    expect(p.schedule).toEqual([]);
    expect(p.investedValue).toBe(0);
    expect(p.shorts).toEqual([]);
    expect(p.obligations).toEqual([]);
    expect(p.financialNetValue).toBe(1000);
  });
  it("shows current loan debt and the locked-rate maturity estimate without counting borrowing as wealth", () => {
    const e = result(takeLoan(base(), 100));
    const p = investmentSummary(e);
    expect(p.debt).toBe(105);
    expect(p.loanDueEstimate).toBe(105 + 30 * dailyInterest(100, e.lending?.loan?.rate));
    expect(p.financialNetValue).toBe(995);
    expect(p.obligations).toEqual([{ day: 31, amount: p.loanDueEstimate, label: "Moneylender repayment (estimated)" }]);
    const repaid = investmentSummary(result(repayLoan(e, 105)));
    expect(repaid.debt).toBe(0);
    expect(repaid.obligations).toEqual([]);
    expect(repaid.financialNetValue).toBe(995);
  });
  it("values short equity net of buy-back costs, and shows fees and dividend obligations separately", () => {
    const e = result(openShort(base(), "caravan", 2));
    const p = investmentSummary(e), short = p.shorts[0]!;
    expect(short.coverValue).toBe(short.price * 2);
    expect(short.equity).toBe(short.locked - short.coverValue);
    expect(short.dailyFee).toBe(Math.ceil(short.entry * 2 * 0.002));
    expect(short.dividendOwed).toBe(2);
    expect(p.financialNetValue).toBe(999);
    expect(p.obligations).toEqual([{ day: 7, amount: 2, label: "Short dividends owed to lenders" }]);
    expect(p.schedule).toEqual([]);
  });
  it("flags underwater shorts without negative broker equity or mutating saved positions", () => {
    const e = result(openShort(base(), "caravan", 2));
    const x = e.exchange!;
    const changed = { ...e, exchange: { ...x, quotes: { ...x.quotes, caravan: { ...x.quotes['caravan']!, price: 1000 } } } };
    const before = JSON.stringify(changed);
    const p = investmentSummary(changed);
    expect(p.shorts[0]?.marginRisk).toBe(true);
    expect(p.shortEquity).toBe(0);
    expect(JSON.stringify(changed)).toBe(before);
  });
});