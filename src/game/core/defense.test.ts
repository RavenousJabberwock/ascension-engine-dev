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

import { battleAction, resolveBattle, startRaidBattle } from "./adventure";
import { endDay } from "./estate";

describe("turn-based manor defence", () => {
  const strong = [createCharacter({ name: "S", abilities: { might: 18, agility: 18, vitality: 18, endurance: 10, intellect: 10, willpower: 10, charisma: 10 } as never })];
  it("a dawn raid waits at the gates instead of resolving", () => {
    const e = { ...newEstate([strong[0]!.id]), day: 40, gold: 500 };
    const r = rollRaid(e, strong, () => 0);
    expect(r.estate.defense?.pending?.foes.length).toBeGreaterThanOrEqual(2);
    expect(r.estate.gold).toBe(500);
  });
  it("perfect defence still repels at dawn with nothing pending", () => {
    const e = { ...newEstate([strong[0]!.id]), day: 40, gold: 500, defense: { perfect: true } };
    const r = rollRaid(e, strong, () => 0);
    expect(r.estate.defense?.pending).toBeUndefined();
    expect(r.estate.defense?.repelled).toBe(1);
  });
  it("sleeping leaves the household to meet waiting raiders", () => {
    const e = rollRaid({ ...newEstate([strong[0]!.id]), day: 40, gold: 500 }, strong, () => 0).estate;
    const r = endDay(e, strong);
    expect(r.estate.defense?.pending?.day ?? 0).not.toBe(40);
    expect((r.estate.defense?.repelled ?? 0) + (r.estate.defense?.lost ?? 0)).toBe(1);
  });
  it("fleeing the turn battle counts as a lost raid", () => {
    const e = rollRaid({ ...newEstate([strong[0]!.id]), day: 40, gold: 500 }, strong, () => 0).estate;
    let s = startRaidBattle(e, strong);
    if (typeof s === "string") throw new Error(s);
    if (s.adventure?.battle?.result === "active") { const f = battleAction(s, { kind: "flee" }); if (typeof f === "string") throw new Error(f); s = f; }
    const r = resolveBattle(s, strong);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.adventure).toBeUndefined();
    expect(r.estate.defense?.pending).toBeUndefined();
    expect(r.estate.defense?.lost).toBe(1);
    expect(r.estate.gold).toBeLessThan(500);
  });
});
