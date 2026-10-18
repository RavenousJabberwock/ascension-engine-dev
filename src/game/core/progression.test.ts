import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { availablePrestige, gainClassXp } from "./progression";
import type { Character } from "./entities";

bootstrapRegistries();
const c = { classes: { mage: { level: 4, xp: 90, mastered: false } } } as unknown as Character;
describe("progression", () => {
  it("level 5 masters a class and unlocks Archmage", () => {
    const n = gainClassXp(c, 20);
    expect(n.classes["mage"]!.mastered).toBe(true);
    expect(availablePrestige(n).map((k) => k.id)).toContain("archmage");
  });
  it("no prestige before mastery", () => {
    expect(availablePrestige(c).length).toBe(0);
  });
});
