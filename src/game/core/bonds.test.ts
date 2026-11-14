import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { advanceExchange, buyBond, redeemBond } from "./exchange";
import { newEstate, type EstateState } from "./estate";
beforeAll(bootstrapRegistries);
const r = (v: EstateState | string) => { if (typeof v === "string") throw new Error(v); return v; };
const base = () => ({ ...newEstate([]), gold: 1000 });
describe("bonds", () => {
  it("30-day note at 4% pays 104g for 100g exactly once at maturity", () => {
    let e = r(buyBond(base(), "crown-short", 100));
    expect(e.gold).toBe(900);
    e = advanceExchange({ ...e, day: e.day + 29 });
    const before = e.gold;
    e = advanceExchange({ ...e, day: e.day + 1 });
    expect(e.gold - before).toBe(104);
    expect(e.exchange?.bonds).toEqual([]);
    const again = advanceExchange({ ...e, day: e.day + 1 });
    expect(again.gold).toBe(e.gold);
  });
  it("rejects below minimum and unaffordable amounts", () => {
    expect(typeof buyBond(base(), "crown-season", 99)).toBe("string");
    expect(typeof buyBond({ ...base(), gold: 50 }, "crown-short", 60)).toBe("string");
  });
  it("early redemption returns 90% of principal with no interest", () => {
    const e = r(buyBond(base(), "crown-season", 200));
    const out = r(redeemBond(e, e.exchange?.bonds?.[0]?.id ?? 0));
    expect(out.gold).toBe(980);
    expect(typeof redeemBond(out, 1)).toBe("string");
  });
});
