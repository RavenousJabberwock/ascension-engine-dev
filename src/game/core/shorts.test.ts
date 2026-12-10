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
