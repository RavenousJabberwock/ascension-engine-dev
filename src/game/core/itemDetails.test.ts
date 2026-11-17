import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { itemDetails } from "./itemDetails";
import { newEstate } from "./estate";
import { gearBonus } from "./equipment";
import { generateRecruit } from "./recruitment";

bootstrapRegistries();

describe("shared item properties", () => {
  it("resolves registry changes rather than caching definitions in inventory", () => {
    const id = "test-shared-item";
    const estate = { ...newEstate([]), inventory: { [id]: 2 } };
    try {
      registries.load("items", [{ id, name: "Test gear", grade: "fine", equip: { slot: "hand", attack: 7 } }]);
      expect(itemDetails(id, estate).gear?.attack).toBe(7);
      registries.load("items", [{ id, name: "Test gear", grade: "masterwork", equip: { slot: "hand", attack: 11 } }]);
      expect(itemDetails(id, estate).gear?.attack).toBe(11);
      expect(itemDetails(id, estate).grade).toBe("masterwork");
      expect(estate.inventory[id]).toBe(2);
    } finally { registries.removePrefix("items", id); }
  });
  it("includes the same saved enchantment bonuses used by equipped gear", () => {
    const estate = { ...newEstate([]), enchants: { "iron-dagger": ["test-shared-enchant"] } };
    try {
      registries.load("enchants", [{ id: "test-shared-enchant", name: "Test enchant", bonus: { attack: 4, hp: 6 } }]);
      const character = { ...generateRecruit(), equipment: { mainHand: "iron-dagger" } };
      const details = itemDetails("iron-dagger", estate);
      expect(details.gear?.attack).toBe(5);
      expect(details.gear?.hp).toBe(6);
      expect(details.gear?.attack).toBe(gearBonus(character, estate).attack);
    } finally { registries.removePrefix("enchants", "test-shared-enchant"); }
  });
  it("resolves legacy healing items through the existing journey alias", () => {
    expect(itemDetails("healing-draught").battle?.hp).toBe(15);
    expect(itemDetails("healing-draught").battle).toEqual(itemDetails("minor-healing-draught").battle);
  });
  it("preserves unknown inventory ids without inventing properties", () => {
    const details = itemDetails("missing-mod-item");
    expect(details.id).toBe("missing-mod-item");
    expect(details.gear).toBeUndefined();
    expect(details.battle).toBeUndefined();
  });
});