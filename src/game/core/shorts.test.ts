import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { exchangeFor } from "./exchange";
import { coverShort, openShort, settleShorts } from "./shorts";
import { newEstate, type EstateState } from "./estate";
beforeAll(bootstrapRegistries);
const r = (v: EstateState | string) => { if (typeof v === "string") throw new Error(v); return v; };
const base = () => { const e = { ...newEstate([]), gold: 1000 }; return { ...e, exchange: exchangeFor(e) }; };
const setPrice = (e: EstateState, id: string, price: number): EstateState => ({ ...e, exchange: { ...e.exchange!, quotes: { ...e.exchange!.quotes, [id]: { ...e.exchange!.quotes[id]!, price } } } });
describe("short selling", () => {
  it("profits when the price falls", () => {
    let e = setPrice(base(), Object.keys(base().exchange.quotes)[0]!, 100);
    const id = Object.keys(e.exchange!.quotes)[0]!;
    e = r(openShort(e, id, 10)); // 1000 value: 500 collateral + 10 fee
    expect(e.gold).toBe(490);
    e = r(coverShort(setPrice(e, id, 80), id, 10)); // release 1500 - 800 - 8
    expect(e.gold).toBe(490 + 692);
    expect(e.exchange?.shorts?.[id]).toBeUndefined();
  });
  it("margin call buys back at 1.5x entry and never takes more than collateral", () => {
    const id = Object.keys(base().exchange.quotes)[0]!;
    let e = r(openShort(setPrice(base(), id, 100), id, 10));
    e = settleShorts({ ...setPrice(e, id, 150), day: 2 });
    expect(e.exchange?.shorts?.[id]).toBeUndefined();
    expect(e.gold).toBeGreaterThanOrEqual(490);
  });
  it("rejects shorts without enough collateral", () => {
    const id = Object.keys(base().exchange.quotes)[0]!;
    expect(typeof openShort({ ...setPrice(base(), id, 100), gold: 100 }, id, 10)).toBe("string");
  });
});
import { isDividendDay, nextDividendDay, advanceExchange, allStocks } from "./exchange";
import { assessShort } from "./shorts";
import { investmentSummary } from "./investments";
describe("shared dividend calendar and short forecast", () => {
  it("names the same dividend day for payouts, short charges and previews", () => {
    expect([6, 7, 8].map(isDividendDay)).toEqual([false, true, false]);
    expect([6, 7, 8].map(nextDividendDay)).toEqual([7, 14, 14]);
    const payer = allStocks().find((s) => s.dividend > 0)!;
    const e = r(openShort(setPrice({ ...base(), day: 6 }, payer.id, 100), payer.id, 10));
    expect(investmentSummary(e).obligations.find((o) => o.label.startsWith("Short dividends"))?.day).toBe(7);
    expect(assessShort(e, payer.id)?.nextCharges).toBe(2 + 10 * payer.dividend);
    expect(assessShort({ ...e, day: 7 }, payer.id)?.nextCharges).toBe(2);
    const held = { ...base(), day: 6 };
    const owned = { ...held, exchange: { ...held.exchange, holdings: { [payer.id]: { shares: 10, cost: 0 } } } };
    expect(advanceExchange({ ...owned, day: 7 }).gold).toBe(owned.gold + 10 * payer.dividend);
    expect(advanceExchange({ ...owned, exchange: { ...owned.exchange, lastDay: 7 }, day: 8 }).gold).toBe(owned.gold);
  });
  it("forecasts the forced buy-back that settlement then performs", () => {
    const id = allStocks().find((s) => s.dividend === 0)?.id ?? Object.keys(base().exchange.quotes)[0]!;
    const e = r(openShort(setPrice(base(), id, 100), id, 10)); // held 1500, dawn fee 2
    const a = assessShort(e, id)!;
    expect(a.priceTrigger).toBe(150);
    expect(a.trigger).toBe(150); // (1500 - 2) / 10 rounds up to 150
    expect(a.atRiskAtDawn).toBe(false);
    const worn = { ...e, exchange: { ...e.exchange!, shorts: { [id]: { ...e.exchange!.shorts![id]!, locked: 1201 } } } };
    const w = assessShort(setPrice(worn, id, 120), id)!;
    expect(w.trigger).toBe(120); // below the advertised 150
    expect(w.atRiskNow).toBe(false);
    expect(w.atRiskAtDawn).toBe(true);
    expect(investmentSummary(setPrice(worn, id, 120)).shorts[0]?.marginRisk).toBe(true);
    expect(settleShorts({ ...setPrice(worn, id, 120), day: 2 }).exchange?.shorts?.[id]).toBeUndefined();
    expect(settleShorts({ ...setPrice(worn, id, 119), day: 2 }).exchange?.shorts?.[id]).toBeDefined();
  });
});
