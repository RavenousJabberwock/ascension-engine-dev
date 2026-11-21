import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { buildCharacter, defaultDraft } from "./creation";
import { newEstate } from "./estate";
import { forgeEquipment, forgeRecipes } from "./forging";
import { equip, gearBonus } from "./equipment";

bootstrapRegistries();
const c = buildCharacter({ ...defaultDraft("avatar"), name: "Smith" }, "avatar");
const estate = () => ({ ...newEstate([c.id]), gold: 500, rooms: { laboratory: 5 }, inventory: { "clockwork-parts": 8, "iron-dagger": 1, "dragon-blood": 1, "void-salt": 2 } });

describe("equipment forging", () => {
  it("consumes exactly the recipe costs and makes one registry-defined item", () => {
    const e = estate();
    const r = forgeEquipment(e, c, "forge-dagger");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(492);
    expect(r.estate.energy[c.id]).toBe(80);
    expect(r.estate.inventory["clockwork-parts"]).toBe(7);
    expect(r.estate.inventory["iron-dagger"]).toBe(2);
    expect(r.character.classes["warrior"]?.xp).toBe((c.classes["warrior"]?.xp ?? 0) + 12);
    expect(e.inventory["clockwork-parts"]).toBe(8);
  });
  it("requires the laboratory tier", () => {
    expect(forgeEquipment({ ...estate(), rooms: { laboratory: 1 } }, c, "forge-sword")).toBe("Needs laboratory level 2.");
  });
  it("rejects missing materials without spending anything", () => {
    const e = { ...estate(), inventory: {} };
    expect(forgeEquipment(e, c, "forge-dagger")).toMatch(/Clockwork Parts/);
    expect(e.gold).toBe(500);
    expect(e.energy[c.id]).toBe(100);
  });
  it("requires sufficient energy", () => {
    expect(forgeEquipment({ ...estate(), energy: { [c.id]: 19 } }, c, "forge-dagger")).toBe("Smith is too tired.");
  });
  it("requires sufficient gold", () => {
    expect(forgeEquipment({ ...estate(), gold: 7 }, c, "forge-dagger")).toBe("Not enough gold.");
  });
  it("rejects forging during travel", () => {
    const e = { ...estate(), adventure: {} as NonNullable<ReturnType<typeof newEstate>["adventure"]> };
    expect(forgeEquipment(e, c, "forge-dagger")).toBe("Return to the manor before forging.");
  });
  it("prevents consuming enchanted equipment", () => {
    expect(forgeEquipment({ ...estate(), enchants: { "iron-dagger": ["keen"] } }, c, "forge-vampiric")).toMatch(/runed gear/);
  });
  it("replaces an unenchanted base item and removes depleted ingredients", () => {
    const r = forgeEquipment(estate(), c, "forge-vampiric");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.inventory["iron-dagger"]).toBeUndefined();
    expect(r.estate.inventory["dragon-blood"]).toBeUndefined();
    expect(r.estate.inventory["vampiric-dagger"]).toBe(1);
  });
  it("crafted gear equips and survives a JSON save roundtrip", () => {
    const r = forgeEquipment(estate(), c, "forge-dagger");
    if (typeof r === "string") throw new Error(r);
    const equipped = equip(r.estate, r.character, "mainHand", "iron-dagger");
    if (typeof equipped === "string") throw new Error(equipped);
    const loaded = JSON.parse(JSON.stringify(equipped)) as typeof equipped;
    expect(loaded.character.equipment?.["mainHand"]).toBe("iron-dagger");
    expect(gearBonus(loaded.character, loaded.estate).attack).toBe(1);
  });
  it("all recipes reference real gear and materials, never unique artifacts", () => {
    expect(forgeRecipes()).toHaveLength(12);
    for (const r of forgeRecipes()) {
      const item = registries.get("items", r.output);
      expect(item?.["equip"]).toBeDefined();
      expect(item?.["artifact"]).toBeUndefined();
      for (const [id, n] of Object.entries(r.ingredients)) {
        expect(registries.get("items", id)).toBeDefined();
        expect(n).toBeGreaterThan(0);
      }
    }
  });
});