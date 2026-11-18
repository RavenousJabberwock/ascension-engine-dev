import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { ageHousehold, lifeStage } from "./ageing";

beforeAll(() => bootstrapRegistries());

describe("ageing", () => {
  it("ages one year only when day 361 dawns", () => {
    const c = { ...createCharacter({ name: "Ana" }), age: 20, maxLifespan: 80 };
    expect(ageHousehold(359, 360, [c]).party[0]!.age).toBe(20);
    expect(ageHousehold(360, 361, [c]).party[0]!.age).toBe(21);
  });
  it("marks elders at 80% of lifespan and failing health past it", () => {
    const e = ageHousehold(360, 361, [{ ...createCharacter({ name: "Bo" }), age: 63, maxLifespan: 80 }]).party[0]!;
    expect(lifeStage(e)).toBe("elder");
    expect(e.statusEffects.some((s) => s.id === "elder")).toBe(true);
    const f = ageHousehold(360, 361, [{ ...createCharacter({ name: "Cy" }), age: 79, maxLifespan: 80 }]).party[0]!;
    expect(f.statusEffects.find((s) => s.id === "failing-health")?.blocksStrenuous).toBe(true);
  });
});
