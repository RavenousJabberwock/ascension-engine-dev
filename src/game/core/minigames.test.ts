import { describe, expect, it } from "vitest";
import { boostedChance, challengePrice, challengeXp, focusBonus, inZone, forageExtra } from "./minigames";

describe("focus mini-game", () => {
  it("foraging stays optional and awards at most two extra reagents", () => {
    expect(forageExtra(0)).toBe(0);
    expect(forageExtra(8)).toBe(1);
    expect(forageExtra(25)).toBe(2);
    expect(forageExtra(100)).toBe(2);
  });
  it("skipping or not playing awards no XP bonus or discount", () => {
    expect(challengeXp()).toBe(0);
    expect(challengePrice(100)).toBe(100);
    expect(challengeXp(0)).toBe(0);
    expect(challengePrice(100, 0)).toBe(100);
  });
  it("caps extra experience at five", () => {
    expect(challengeXp(25)).toBe(5);
    expect(challengeXp(100)).toBe(5);
    expect(challengeXp(-10)).toBe(0);
  });
  it("caps haggling at ten percent and never makes a purchase free", () => {
    expect(challengePrice(100, 25)).toBe(90);
    expect(challengePrice(100, 100)).toBe(90);
    expect(challengePrice(15, 25)).toBe(14);
    expect(challengePrice(1, 25)).toBe(1);
  });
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
