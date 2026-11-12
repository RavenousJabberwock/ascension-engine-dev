import { describe, expect, it, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate } from "./estate";
import { allRivals, rivalPriceMultiplier, rivalRenown, schemeAgainst, SCHEME_COST } from "./rivals";

beforeAll(() => bootstrapRegistries());

describe("rival houses", () => {
  it("rival renown grows with the day", () => {
    const e = newEstate([]); const r = allRivals()[0]!;
    expect(rivalRenown({ ...e, day: 100 }, r)).toBeGreaterThan(rivalRenown({ ...e, day: 1 }, r));
  });
  it("scheming costs gold, sets a rival back, and is once per day", () => {
    const e = { ...newEstate([]), gold: 100 }; const r = allRivals()[0]!;
    const next = schemeAgainst(e, r.id);
    if (typeof next === "string") throw new Error(next);
    expect(next.gold).toBe(100 - SCHEME_COST);
    expect(rivalRenown(next, r)).toBe(Math.max(0, rivalRenown(e, r) - 20));
    expect(typeof schemeAgainst(next, r.id)).toBe("string");
  });
  it("no price pressure during the first 30 days", () => {
    expect(rivalPriceMultiplier({ ...newEstate([]), day: 30 })).toBe(1);
  });
  it("each rival ahead raises prices 2%", () => {
    const e = { ...newEstate([]), day: 1000 };
    expect(rivalPriceMultiplier(e)).toBeCloseTo(1 + 0.02 * allRivals().length);
  });
});
