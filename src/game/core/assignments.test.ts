import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { endDay, newEstate } from "./estate";
import { assignDuty, resolveAssignments } from "./assignments";

bootstrapRegistries();
const character = () => createCharacter({ name: "Tester", classes: { warrior: { level: 1, mastered: false, xp: 0 } } });

describe("household duty orders", () => {
  it("stores a single standing duty and clears it without changing the original", () => {
    const c = character(), e = newEstate([c.id]);
    const assigned = assignDuty(e, c, "courier");
    if (typeof assigned === "string") throw new Error(assigned);
    expect(assigned.assignments?.[c.id]).toBe("courier");
    expect(e.assignments).toEqual({});
    const cleared = assignDuty(assigned, c, null);
    if (typeof cleared === "string") throw new Error(cleared);
    expect(cleared.assignments?.[c.id]).toBeUndefined();
  });
  it("requires the farm to assign a farmhand", () => {
    const c = character(), e = newEstate([c.id]);
    expect(assignDuty(e, c, "farmhand")).toBe("Build the required room first.");
    expect(typeof assignDuty({ ...e, rooms: { ...e.rooms, "crop-farm": 1 } }, c, "farmhand")).toBe("object");
  });
  it("pays courier gold once before recovery and awards class XP", () => {
    const c = character(), e = { ...newEstate([c.id]), assignments: { [c.id]: "courier" } };
    const next = endDay(e, [c]);
    expect(next.estate.gold).toBe(39); // 30 + 12 courier - 3 upkeep
    expect(next.estate.day).toBe(2);
    expect(next.party[0]?.classes["warrior"]?.xp).toBe(10);
    expect(next.estate.assignments?.[c.id]).toBe("courier");
    expect(e.gold).toBe(30);
  });
  it("skips an exhausted worker even though nightly recovery restores energy", () => {
    const c = character(), e = { ...newEstate([c.id]), energy: { [c.id]: 29 }, assignments: { [c.id]: "courier" } };
    const next = endDay(e, [c]);
    expect(next.estate.gold).toBe(27);
    expect(next.estate.energy[c.id]).toBe(87);
    expect(next.party[0]?.classes["warrior"]?.xp).toBe(0);
  });
  it("blocks strenuous duty during strain but allows laboratory work", () => {
    const c = { ...character(), statusEffects: [{ id: "recall-strain", name: "Severe Strain", blocksStrenuous: true, daysRemaining: 1, modifiers: {} }] };
    const e = { ...newEstate([c.id]), assignments: { [c.id]: "courier" }, rooms: { laboratory: 1, "guest-room": 1 } };
    expect(resolveAssignments(e, [c]).estate.gold).toBe(30);
    const passive = resolveAssignments({ ...e, assignments: { [c.id]: "researcher" } }, [c]);
    expect(passive.estate.inventory["glowcap"]).toBe(1);
    expect(passive.estate.inventory["wild-herbs"]).toBe(1);
    expect(passive.estate.energy[c.id]).toBe(80);
  });
  it("cooks boost everyone's nightly recovery and stress relief", () => {
    const c = character(), other = createCharacter({ name: "Other" });
    const e = { ...newEstate([c.id, other.id]), energy: { [c.id]: 40, [other.id]: 0 }, assignments: { [c.id]: "cook" } };
    const next = endDay(e, [{ ...c, psyche: { ...c.psyche, stress: 20 } }, { ...other, psyche: { ...other.psyche, stress: 20 } }]);
    expect(next.estate.energy[c.id]).toBe(86);
    expect(next.estate.energy[other.id]).toBe(66);
    expect(next.party.map((p) => p.psyche.stress)).toEqual([12, 12]);
  });
  it("loads older estates without orders and skips removed rooms", () => {
    const c = character(), e = newEstate([c.id]);
    delete e.assignments;
    expect(endDay(e, [c]).estate.gold).toBe(27);
    const removed = resolveAssignments({ ...e, assignments: { [c.id]: "researcher" } }, [c]);
    expect(removed.estate.inventory["glowcap"]).toBeUndefined();
    expect(registries.all("assignments")).toHaveLength(5);
  });
});