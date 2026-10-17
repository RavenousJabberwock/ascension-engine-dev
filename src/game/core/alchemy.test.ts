import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { newEstate } from "./estate";
import { brew, useItem } from "./alchemy";
import type { Character } from "./entities";

bootstrapRegistries();
const c = { id: "a", name: "A", abilities: { intelligence: 14 }, psyche: { stress: 50 }, statusEffects: [{ id: "wounded" }] } as unknown as Character;
describe("alchemy", () => {
  it("brewing needs a laboratory", () => {
    const e = { ...newEstate(["a"]), inventory: { "wild-herbs": 2 } };
    expect(brew(e, c, registries.get("recipes", "brew-healing")!)).toMatch(/laboratory/);
  });
  it("successful brew consumes ingredients and yields the potion", () => {
    const e = { ...newEstate(["a"]), inventory: { "wild-herbs": 2 }, rooms: { laboratory: 1 } };
    const r = brew(e, c, registries.get("recipes", "brew-healing")!, () => 0);
    expect(typeof r !== "string" && r.estate.inventory).toEqual({ "minor-healing-draught": 1 });
  });
  it("healing draught cures Wounded", () => {
    const e = { ...newEstate(["a"]), inventory: { "minor-healing-draught": 1 } };
    const r = useItem(e, c, "minor-healing-draught");
    expect(typeof r !== "string" && r.character.statusEffects.length).toBe(0);
  });
});
