import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { enchantItem } from "./enchanting";
import { equip, gearBonus } from "./equipment";

bootstrapRegistries();

const setup = () => {
  const c = createCharacter({ name: "Enchanter" });
  const e = newEstate([c.id]);
  return { c, e };
};

describe("enchanting", () => {
  it("enchants a pack item, consuming reagents and the enchanter's energy", () => {
    const { c, e } = setup();
    const ready = {
      ...e,
      rooms: { ...e.rooms, laboratory: 3 },
      inventory: { ...e.inventory, "iron-dagger": 1, "silver-dust": 2 },
    };
    const r = enchantItem(ready, c, "iron-dagger", "keen");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.enchants?.["iron-dagger"]).toContain("keen");
    expect(r.estate.inventory["silver-dust"]).toBeUndefined();
    expect(r.estate.energy[c.id]).toBe(85);
  });

  it("refuses a duplicate enchantment and a too-humble laboratory", () => {
    const { c, e } = setup();
    const ready = {
      ...e,
      rooms: { ...e.rooms, laboratory: 2 },
      inventory: { ...e.inventory, "iron-dagger": 1, "silver-dust": 2, "void-salt": 2 },
      enchants: { "iron-dagger": ["keen"] },
    };
    expect(typeof enchantItem(ready, c, "iron-dagger", "keen")).toBe("string");
    const humble = { ...ready, rooms: { ...ready.rooms, laboratory: 1 } };
    expect(typeof enchantItem(humble, c, "iron-dagger", "flaming")).toBe("string");
  });

  it("worn gear gains its enchantment bonuses", () => {
    const { c, e } = setup();
    const ready = {
      ...e,
      rooms: { ...e.rooms, laboratory: 3 },
      inventory: { ...e.inventory, "iron-dagger": 1, "silver-dust": 2 },
    };
    const en = enchantItem(ready, c, "iron-dagger", "keen");
    if (typeof en === "string") throw new Error(en);
    const worn = equip(en.estate, c, "mainHand", "iron-dagger");
    if (typeof worn === "string") throw new Error(worn);
    expect(gearBonus(worn.character, worn.estate).attack).toBe(2); // 1 dagger + 1 keen
    expect(gearBonus(worn.character).attack).toBe(1); // without estate, no enchant
  });
});
