import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { attackSpellPower, castSpell, learnSpell } from "./magic";

bootstrapRegistries();

const setup = () => {
  const c = createCharacter({ name: "Mage" });
  const e = newEstate([c.id]);
  return { c, e };
};

describe("magic", () => {
  it("studying a tome teaches its spell and consumes the tome", () => {
    const { c, e } = setup();
    const withTome = { ...e, inventory: { ...e.inventory, "tome-fireball": 1 } };
    const r = learnSpell(withTome, c, "tome-fireball");
    if (typeof r === "string") throw new Error(r);
    expect(r.character.skills).toContain("fireball");
    expect(r.estate.inventory["tome-fireball"]).toBeUndefined();
  });

  it("a known spell can't be learned twice", () => {
    const { c, e } = setup();
    const mage = { ...c, skills: ["fireball"] };
    const withTome = { ...e, inventory: { ...e.inventory, "tome-fireball": 1 } };
    expect(typeof learnSpell(withTome, mage, "tome-fireball")).toBe("string");
  });

  it("mend wounds cures the Wounded condition and costs the caster energy", () => {
    const { c, e } = setup();
    const hurt = {
      ...c,
      skills: ["mend-wounds"],
      statusEffects: [{ id: "wounded", name: "Wounded", blocksStrenuous: true, daysRemaining: 2, modifiers: {} }],
    };
    const r = castSpell(e, hurt, hurt, "mend-wounds");
    if (typeof r === "string") throw new Error(r);
    expect(r.target.statusEffects).toHaveLength(0);
    expect(r.estate.energy[hurt.id]).toBe(85);
  });

  it("attack spells can't be cast outside battle", () => {
    const { c, e } = setup();
    const mage = { ...c, skills: ["fireball"] };
    expect(typeof castSpell(e, mage, mage, "fireball")).toBe("string");
  });

  it("attackSpellPower sums only known attack spells", () => {
    const { c } = setup();
    const mage = { ...c, skills: ["spark", "fireball", "mend-wounds"] };
    expect(attackSpellPower(mage)).toBe(11);
  });
});
