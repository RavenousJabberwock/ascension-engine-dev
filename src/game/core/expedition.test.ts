import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate } from "./estate";
import { prisonCapacity, runExpedition, sellPrisoner, setRecallAnchor } from "./expedition";
import { createCharacter } from "./entities";
import { registries } from "../registries/registry";

bootstrapRegistries();
describe("captives", () => {
  it("cellar holds 1, each kennels level adds 3", () => {
    const e = newEstate(["a"]);
    expect(prisonCapacity(e)).toBe(1);
    expect(prisonCapacity({ ...e, rooms: { ...e.rooms, kennels: 2 } })).toBe(7);
  });
  it("selling a captive pays its value", () => {
    const e = { ...newEstate(["a"]), prisoners: [{ id: "p", enemyId: "bandit", name: "Bandit", value: 40, capturedDay: 1 }] };
    const r = sellPrisoner(e, "p");
    expect(typeof r !== "string" && r.gold).toBe(70);
  });
});

describe("recall nexus", () => {
  it("a falling hero with an anchor and a nexus recalls with strain instead of wounds", () => {
    const weak = setRecallAnchor(createCharacter({ name: "Weak" }), "manor");
    weak.abilities = { ...weak.abilities, might: 1, agility: 1, intellect: 1, vitality: 1 };
    const e = { ...newEstate([weak.id]), inventory: { "recall-nexus": 1 } };
    const loc = registries.get("locations", "ruined-keep")!;
    for (let i = 0; i < 30; i++) {
      const r = runExpedition(e, [weak], loc);
      if (typeof r === "string") throw new Error(r);
      const c = r.party[0]!;
      if (c.statusEffects.some((s) => s.id === "recall-strain")) {
        expect(c.statusEffects.some((s) => s.id === "wounded")).toBe(false);
        expect(r.estate.inventory["recall-nexus"]).toBeUndefined();
        return;
      }
    }
    throw new Error("never recalled");
  });
});
