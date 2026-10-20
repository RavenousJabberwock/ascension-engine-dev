import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { biomancyMissing, performBiomancy } from "./biomancy";

bootstrapRegistries();

const subject = () => createCharacter({ name: "Test Subject" });
const labEstate = (level: number, partyIds: string[] = []) => ({
  ...newEstate(partyIds),
  rooms: { laboratory: level },
  inventory: { "biomantic-catalyst": 5, "wild-herbs": 5, glowcap: 5 },
});

describe("biomancy", () => {
  it("raises an ability and consumes reagents and energy", () => {
    const estate = labEstate(2, [c.id]);
    const c = subject();
    const before = c.abilities.might;
    const r = performBiomancy(estate, c, registries.get("biomancy", "hone-might")!);
    expect(typeof r).not.toBe("string");
    if (typeof r === "string") return;
    expect(r.character.abilities.might).toBe(before + 1);
    expect(r.estate.inventory["biomantic-catalyst"]).toBe(4);
    expect(r.estate.energy[c.id]).toBe(50);
  });

  it("refuses when the laboratory is too crude", () => {
    const r = performBiomancy(labEstate(1), subject(), registries.get("biomancy", "hone-might")!);
    expect(typeof r).toBe("string");
  });

  it("refuses when reagents are missing", () => {
    const estate = { ...labEstate(2), inventory: {} };
    expect(biomancyMissing(estate, registries.get("biomancy", "hone-might")!)).toContain("biomantic-catalyst");
    expect(typeof performBiomancy(estate, subject(), registries.get("biomancy", "hone-might")!)).toBe("string");
  });

  it("extends lifespan by the operation's delta", () => {
    const c = subject();
    const r = performBiomancy(labEstate(3, [c.id]), c, registries.get("biomancy", "extend-lifespan")!);
    if (typeof r === "string") throw new Error(r);
    expect(r.character.maxLifespan).toBe(c.maxLifespan + 10);
  });

  it("grafts once and refuses a duplicate", () => {
    const estate = labEstate(3, [c.id]);
    const c = subject();
    const r = performBiomancy(estate, c, registries.get("biomancy", "graft-wings")!);
    if (typeof r === "string") throw new Error(r);
    expect(r.character.grafts).toHaveLength(1);
    expect(r.character.grafts[0]?.traitId).toBe("wings");
    const again = performBiomancy(r.estate, r.character, registries.get("biomancy", "graft-wings")!);
    expect(typeof again).toBe("string");
  });

  it("rewrites gender only when a choice is given", () => {
    const c = subject();
    const entry = registries.get("biomancy", "rewrite-gender")!;
    expect(typeof performBiomancy(labEstate(4, [c.id]), c, entry)).toBe("string");
    const r = performBiomancy(labEstate(4, [c.id]), c, entry, { gender: "female" });
    if (typeof r === "string") throw new Error(r);
    expect(r.character.gender).toBe("female");
  });
});
