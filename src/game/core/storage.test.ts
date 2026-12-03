import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { buy, newEstate } from "./estate";
import { makeCamp, type AdventureState } from "./adventure";
import { itemsCarried, packCapacity } from "./storage";

bootstrapRegistries();
const base = () => ({ ...newEstate(["a"]), gold: 5000 });
describe("storage", () => {
  it("bags and storerooms add space", () => {
    const e = { ...base(), inventory: { "bag-of-holding": 1 }, rooms: { ...base().rooms, storeroom: 2 } };
    expect(packCapacity(e)).toBe(40 + 60 + 50);
    expect(itemsCarried(e)).toBe(0);
  });
  it("full packs block buying, but a new bag still fits", () => {
    const e = { ...base(), inventory: { trinket: 40 } };
    expect(buy(e, "trinket")).toMatch(/full/);
    const r = buy(e, "travellers-pack");
    expect(typeof r).not.toBe("string");
  });
  it("tent restores once per journey", () => {
    const unit = { id: "a", side: "party", hp: 1, maxHp: 30, mp: 0, maxMp: 20 };
    const adventure = { siteId: "x", x: 0, y: 0, seen: [], cleared: [], units: [unit], messages: [], completed: false } as unknown as AdventureState;
    const e = { ...base(), inventory: { "canvas-tent": 1 }, adventure };
    const r = makeCamp(e);
    if (typeof r === "string") throw new Error(r);
    expect(r.adventure?.units[0]).toMatchObject({ hp: 16, mp: 10 });
    expect(makeCamp(r)).toMatch(/already/);
  });
});
import { journeyCost } from "./adventure";
describe("mounts", () => {
  it("each stables level cuts journey energy by 10%", () => {
    const e = { ...base(), rooms: { ...base().rooms, stables: 2 } };
    expect(journeyCost(e, [], { energy: 40 })).toMatchObject({ cost: 32, mounted: true });
    expect(journeyCost(base(), [], { energy: 40 }).cost).toBe(40);
  });
});
