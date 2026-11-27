import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { ADULT_AGE, CHILD_STATUS, NEWBORN_COST, marry, raiseHeir } from "./family";
import { ageHousehold } from "./ageing";

bootstrapRegistries();

const born = () => {
  const a = createCharacter({ name: "A", age: 30 });
  const b = createCharacter({ name: "B", age: 28 });
  const m = marry({ ...newEstate([a.id, b.id]), gold: 500, rooms: { "guest-room": 3 } }, a, b);
  if (typeof m === "string") throw new Error(m);
  const h = raiseHeir(m.estate, m.a, m.b, 2, () => 0.4, true);
  if (typeof h === "string") throw new Error(h);
  return { before: m.estate.gold, ...h };
};

describe("childhood", () => {
  it("newborns cost 60g, start at age 0 and cannot do strenuous work", () => {
    const h = born();
    expect(h.estate.gold).toBe(h.before - NEWBORN_COST);
    expect(h.child.age).toBe(0);
    expect(h.child.statusEffects.find((s) => s.id === CHILD_STATUS)?.blocksStrenuous).toBe(true);
  });
  it("keeps childhood through the years and lifts it at age 16", () => {
    const { child } = born();
    const young = ageHousehold(360, 361, [{ ...child, age: ADULT_AGE - 2 }]);
    expect(young.party[0]!.statusEffects.some((s) => s.id === CHILD_STATUS)).toBe(true);
    const grown = ageHousehold(360, 361, [{ ...child, age: ADULT_AGE - 1 }]);
    expect(grown.party[0]!.age).toBe(ADULT_AGE);
    expect(grown.party[0]!.statusEffects.some((s) => s.id === CHILD_STATUS)).toBe(false);
    expect(grown.notes.some((n) => n.includes("come of age"))).toBe(true);
  });
});
