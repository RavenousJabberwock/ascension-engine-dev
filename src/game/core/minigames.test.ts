import { describe, expect, it } from "vitest";
import { boostedChance, focusBonus, inZone } from "./minigames";

describe("focus mini-game", () => {
  it("gives 8 per hit and 25 for a perfect run", () => {
    expect(focusBonus(0)).toBe(0);
    expect(focusBonus(2)).toBe(16);
    expect(focusBonus(3)).toBe(25);
  });
  it("caps boosted chance at 99", () => {
    expect(boostedChance(90, 25)).toBe(99);
    expect(boostedChance(40, 16)).toBe(56);
  });
  it("detects zone hits", () => {
    expect(inZone(55, 50, 8)).toBe(true);
    expect(inZone(70, 50, 8)).toBe(false);
  });
});
