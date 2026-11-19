import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { ageHousehold, lifeStage } from "./ageing";

beforeAll(() => bootstrapRegistries());

describe("ageing", () => {
  it("ages one year only when day 361 dawns", () => {
    const c = { ...createCharacter({ name: "Ana" }), age: 20, maxLifespan: 80 };
    expect(ageHousehold(359, 360, [c]).party[0]?.age).toBe(20);
    expect(ageHousehold(360, 361, [c]).party[0]?.age).toBe(21);
  });
  it("marks elders at 80% of lifespan and failing health past it", () => {
    const e = ageHousehold(360, 361, [{ ...createCharacter({ name: "Bo" }), age: 63, maxLifespan: 80 }]).party[0];
    if (!e) throw new Error("Missing elder");
    expect(lifeStage(e)).toBe("elder");
    expect(e.statusEffects.some((s) => s.id === "elder")).toBe(true);
    const f = ageHousehold(360, 361, [{ ...createCharacter({ name: "Cy" }), age: 79, maxLifespan: 80 }]).party[0];
    if (!f) throw new Error("Missing elder");
    expect(f.statusEffects.find((s) => s.id === "failing-health")?.blocksStrenuous).toBe(true);
  });
});

import { resolveDeaths } from "./ageing";
describe("succession", () => {
  it("passes the house to the eldest adult child when the head dies 3 years past lifespan", () => {
    const head = { ...createCharacter({ name: "Old" }), age: 83, maxLifespan: 80 };
    const kid = { ...createCharacter({ name: "Kid" }), age: 30 };
    const servant = { ...createCharacter({ name: "Sv" }), age: 50 };
    head.kinship = { ...head.kinship, childIds: [kid.id] };
    const r = resolveDeaths([head, servant, kid]);
    expect(r.party.map((c) => c.name)).toEqual(["Kid", "Sv"]);
  });
  it("keeps someone alive 2 years past lifespan and never empties the house", () => {
    const a = { ...createCharacter({ name: "A" }), age: 82, maxLifespan: 80 };
    expect(resolveDeaths([a]).party).toHaveLength(1);
    const b = { ...createCharacter({ name: "B" }), age: 99, maxLifespan: 80 };
    expect(resolveDeaths([b]).party).toHaveLength(1);
  });
});
