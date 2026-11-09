import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { advanceRegion, buyPrice, setRegionalCondition } from "./livingWorld";
import { buy, endDay, newEstate as createEstate, sell, sellPrice } from "./estate";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
// Isolate regional pricing from the randomly drawn weather in new games.
const newEstate = (ids: string[]) => {
  const e = createEstate(ids);
  delete e.weather;
  return e;
};
describe("living-world trade", () => {
  it("keeps base prices in older saves", () => {
    expect(buyPrice(newEstate([]), "wild-herbs")).toBe(6);
    expect(sellPrice("wild-herbs", newEstate([]))).toBe(3);
  });
  it("charges the same caravan price shown to buyers", () => {
    const e = setRegionalCondition(newEstate([]), "caravan-arrival");
    expect(buyPrice(e, "wild-herbs")).toBe(5);
    const next = buy(e, "wild-herbs");
    if (typeof next === "string") throw new Error(next);
    expect(next.gold).toBe(25);
    expect(next.inventory["wild-herbs"]).toBe(1);
    expect(e.gold).toBe(30);
  });
  it("pays half the current rounded price and enforces a one-gold floor", () => {
    const e = setRegionalCondition({ ...newEstate([]), inventory: { "iron-dagger": 1 } }, "guild-muster");
    expect(buyPrice(e, "iron-dagger")).toBe(50);
    expect(sellPrice("iron-dagger", e)).toBe(25);
    expect(sellPrice("bread-loaf", e)).toBe(1);
    const next = sell(e, "iron-dagger");
    if (typeof next === "string") throw new Error(next);
    expect(next.gold).toBe(55);
    expect(next.inventory["iron-dagger"]).toBeUndefined();
  });
  it("rejects purchases that cannot afford the changed price", () => {
    const e = setRegionalCondition({ ...newEstate([]), gold: 4 }, "road-raids");
    expect(buyPrice(e, "bread-loaf")).toBe(5);
    expect(buy(e, "bread-loaf")).toBe("Not enough gold.");
  });
  it("retains the condition through its inclusive duration and never ticks twice", () => {
    const e = setRegionalCondition(newEstate([]), "caravan-arrival");
    expect(e.regional?.untilDay).toBe(3);
    const third = advanceRegion({ ...e, day: 3 }, () => 0);
    expect(third.regional?.conditionId).toBe("caravan-arrival");
    expect(advanceRegion(third, () => 0.9)).toBe(third);
    const fourth = advanceRegion({ ...third, day: 4 }, () => 0);
    expect(fourth.regional?.conditionId).toBe("harvest-festival");
    expect(fourth.regional?.news.length).toBe(2);
  });
  it("advances at estate dawn and restores news/prices without rerolling", () => {
    const e = setRegionalCondition(newEstate([]), "caravan-arrival");
    const dawn = endDay(e, []).estate;
    expect(dawn.regional?.lastTickDay).toBe(2);
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, [], null, 2, { estate: dawn })));
    expect(saved.estate?.regional).toEqual(dawn.regional);
    expect(buyPrice(saved.estate ?? undefined, "wild-herbs")).toBe(buyPrice(dawn, "wild-herbs"));
  });
  it("caps dispatch history at thirty entries", () => {
    let e = newEstate([]);
    for (let day = 1; day <= 40; day++) e = setRegionalCondition({ ...e, day }, "quiet-roads");
    expect(e.regional?.news.length).toBe(30);
    expect(e.regional?.news[29]?.day).toBe(11);
  });
});