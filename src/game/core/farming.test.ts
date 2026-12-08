import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, endDay, type EstateState } from "./estate";
import { farms, investFarm, advanceFarming, sellFarmHarvest, farmQuote } from "./farming";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";
bootstrapRegistries();
const base = (): EstateState => ({ ...newEstate([]), gold: 5000, rooms: { "crop-farm": 1, pasture: 1 } });
const valid = (e: EstateState | string): EstateState => { if (typeof e === "string") throw new Error(e); return e; };
describe("productive farming investments", () => {
  it("offers animals, fruit, vegetables and all requested commercial crops", () => {
    expect(new Set(farms().map((f) => f.category)).size).toBe(4);
    expect(farms().map((f) => f.id)).toEqual(expect.arrayContaining(["hens", "dairy", "apples", "vegetables", "flax", "jute", "cotton", "tobacco"]));
  });
  it("requires farmland and two plots per room level", () => {
    expect(investFarm({ ...base(), rooms: {} }, "flax")).toMatch(/Build/);
    let e = valid(investFarm(base(), "flax")); e = valid(investFarm(e, "jute"));
    expect(investFarm(e, "cotton")).toMatch(/expand/);
    expect(valid(investFarm({ ...e, rooms: { "crop-farm": 2 } }, "cotton")).farming?.holdings["cotton"]?.count).toBe(1);
  });
  it("charges investment once and produces on the saved due date", () => {
    const e = valid(investFarm(base(), "hens"));
    expect(e.gold).toBe(4920); expect(e.farming?.holdings["hens"]?.nextDay).toBe(3);
    const before = advanceFarming({ ...e, day: 2 }); expect(before.farming?.holdings["hens"]?.stock).toBe(0);
    const due = advanceFarming({ ...before, day: 3 });
    expect(due.farming?.holdings["hens"]?.stock).toBe(12); expect(due.gold).toBe(4916);
    expect(advanceFarming(due)).toEqual(due);
  });
  it("selling empties stock and records profit without duplicate sales", () => {
    const e = advanceFarming({ ...valid(investFarm(base(), "hens")), day: 3 });
    const f = farms().find((f) => f.id === "hens"); if (!f) throw Error("Missing hens");
    const sold = valid(sellFarmHarvest(e, "hens"));
    expect(sold.gold).toBe(e.gold + 12 * farmQuote(e, f)); expect(sold.farming?.holdings["hens"]?.stock).toBe(0);
    expect(sellFarmHarvest(sold, "hens")).toMatch(/No harvest/);
  });
  it("unpaid upkeep loses a due harvest without negative gold", () => {
    const e = advanceFarming({ ...valid(investFarm(base(), "hens")), gold: 0, day: 3 });
    expect(e.gold).toBe(0); expect(e.farming?.holdings["hens"]?.stock).toBe(0); expect(e.farming?.holdings["hens"]?.nextDay).toBe(5);
  });
  it("dawn advances farming and save reload cannot repeat production", () => {
    let e = valid(investFarm(base(), "hens")); e = endDay(e, []).estate; e = endDay(e, []).estate;
    expect(e.farming?.holdings["hens"]?.stock).toBe(12);
    const restored = importFromJson(exportToJson(buildSaveFile(initialGameState, [], null, e.day, { estate: e }))).estate;
    if (!restored) throw Error("Missing estate");
    expect(advanceFarming(restored).farming).toEqual(e.farming);
  });
  it("expansion never gives newly bought plots an immediate harvest", () => {
    const e = valid(investFarm(base(), "hens"));
    const expanded = valid(investFarm({ ...e, day: 3 }, "hens"));
    expect(advanceFarming(expanded).farming?.holdings["hens"]?.stock).toBe(0);
    expect(expanded.farming?.holdings["hens"]?.nextDay).toBe(5);
  });
});