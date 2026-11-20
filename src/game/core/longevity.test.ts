import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { useItem, IMMORTAL_LIFESPAN } from "./alchemy";
import { ageHousehold } from "./ageing";

beforeAll(() => { try { bootstrapRegistries(); } catch { /* loaded */ } });
const drink = (id: string, age = 70) => {
  const c = { ...createCharacter({ name: "Old" }), age, maxLifespan: 80 };
  const e = { ...newEstate(["x"]), inventory: { [id]: 1 } };
  const r = useItem(e, c, id);
  if (typeof r === "string") throw new Error(r);
  return r.character;
};
describe("longevity treatments", () => {
  it("longevity elixir adds ten years of lifespan", () => expect(drink("elixir-longevity").maxLifespan).toBe(90));
  it("rejuvenation takes ten years off age", () => expect(drink("rejuvenation-draught").age).toBe(60));
  it("rejuvenation never makes an adult younger than adulthood", () => expect(drink("rejuvenation-draught", 20).age).toBe(16));
  it("philosopher's elixir grants immortality that survives centuries", () => {
    const c = drink("philosophers-elixir", 85);
    expect(c.maxLifespan).toBe(IMMORTAL_LIFESPAN);
    expect(ageHousehold(360, 361, [{ ...c, age: 500 }, createCharacter({ name: "Kid" })]).party).toHaveLength(2);
    expect(c.statusEffects.some((s) => /fail/i.test(s.name))).toBe(false);
  });
});
