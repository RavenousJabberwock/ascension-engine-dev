import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { resolveRaid, rollRaid, RAID_GRACE_DAYS } from "./defense";

bootstrapRegistries();
const weak = [createCharacter({ name: "W", abilities: { might: 3, agility: 3, endurance: 10, intellect: 10, willpower: 10, charisma: 10 } as never })];

describe("manor defence", () => {
  it("never raids during the grace period", () => {
    const e = { ...newEstate([weak[0]!.id]), day: RAID_GRACE_DAYS, gold: 100 };
    expect(rollRaid(e, weak, () => 0).estate).toBe(e);
  });
  it("a weak household loses gold to raiders", () => {
    const e = { ...newEstate([weak[0]!.id]), day: 40, gold: 1000 };
    const r = resolveRaid(e, weak, () => 0.5);
    expect(r.estate.gold).toBeLessThan(1000);
    expect(r.estate.defense?.lost).toBe(1);
  });
  it("perfect defence always repels and never loses gold", () => {
    const e = { ...newEstate([weak[0]!.id]), day: 400, gold: 1000, defense: { perfect: true } };
    const r = resolveRaid(e, weak, () => 0.99);
    expect(r.estate.gold).toBeGreaterThan(1000);
    expect(r.estate.defense?.repelled).toBe(1);
  });
});
