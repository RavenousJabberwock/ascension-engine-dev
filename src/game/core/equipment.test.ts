import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { equip, gearBonus, slotsFor, unequip } from "./equipment";
import { newEstate } from "./estate";
import { generateRecruit } from "./recruitment";

bootstrapRegistries();

describe("equipment", () => {
  it("moves gear between packs and slots and adds its bonus", () => {
    const c = { ...generateRecruit(), equipment: {} };
    const e = { ...newEstate([c.id]), inventory: { "steel-longsword": 1 } };
    const r = equip(e, c, "mainHand", "steel-longsword");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.inventory["steel-longsword"]).toBeUndefined();
    expect(gearBonus(r.character).attack).toBe(3);
    const u = unequip(r.estate, r.character, "mainHand");
    if (typeof u === "string") throw new Error(u);
    expect(u.estate.inventory["steel-longsword"]).toBe(1);
  });
  it("rejects wrong slots", () => {
    const c = generateRecruit();
    const e = { ...newEstate([c.id]), inventory: { "oak-shield": 1 } };
    expect(typeof equip(e, c, "armor", "oak-shield")).toBe("string");
  });
  it("extra arms graft adds two hand slots", () => {
    const c = generateRecruit();
    expect(slotsFor(c)).toHaveLength(4);
    expect(slotsFor({ ...c, grafts: [{ traitId: "extra-arms" } as never] })).toHaveLength(6);
  });
});
