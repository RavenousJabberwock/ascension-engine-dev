import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay } from "./estate";
import { bondBetween, mentorClasses, spendTime } from "./social";

bootstrapRegistries();
const setup = () => {
  const a = createCharacter({ name: "Mentor", isPlayer: true, classes: { warrior: { level: 5, xp: 0, mastered: true } } });
  const b = createCharacter({ name: "Student", classes: { mage: { level: 1, xp: 0, mastered: false } } });
  return { a, b, e: newEstate([a.id, b.id]) };
};
describe("household bonds", () => {
  it("charges both participants energy and supper gold, adjusting only their psychology", () => {
    const { a, b, e } = setup();
    const r = spendTime(e, a, b, "meal");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(24);
    expect(r.estate.energy[a.id]).toBe(95);
    expect(r.estate.energy[b.id]).toBe(95);
    expect(r.b.psyche.loyalty).toBe(53);
    expect(r.a.psyche.loyalty).toBe(50);
    expect(r.b.psyche.morale).toBe(86);
    expect(e.gold).toBe(30);
  });
  it("limits an unordered pair once per day across save restoration and resets at dawn", () => {
    const { a, b, e } = setup();
    const r = spendTime(e, a, b, "conversation");
    if (typeof r === "string") throw new Error(r);
    const restored = JSON.parse(JSON.stringify(r.estate));
    expect(bondBetween(restored, b.id, a.id)?.affinity).toBe(8);
    expect(spendTime(restored, r.b, r.a, "spar")).toBe("These two have already spent time together today.");
    const dawn = endDay(restored, [r.a, r.b]);
    const next = spendTime(dawn.estate, r.a, r.b, "conversation");
    if (typeof next === "string") throw new Error(next);
    expect(bondBetween(next.estate, a.id, b.id)?.affinity).toBe(16);
  });
  it("teaches only a mastered base class and grants XP only to that class", () => {
    const { a, b, e } = setup();
    expect(mentorClasses(a, b).map((c) => c.id)).toEqual(["warrior"]);
    const r = spendTime(e, a, b, "mentor", "warrior");
    if (typeof r === "string") throw new Error(r);
    expect(r.b.classes["warrior"]).toEqual({ level: 1, xp: 25, mastered: false });
    expect(r.b.classes["mage"]?.xp).toBe(0);
    expect(r.a.classes["warrior"]?.xp).toBe(0);
    expect(r.estate.energy[a.id]).toBe(75);
    expect(spendTime(e, a, b, "mentor", "paladin")).toBe("Choose a mastered base class to teach.");
  });
  it("rejects self, missing rooms, insufficient gold and energy without spending", () => {
    const { a, b, e } = setup();
    expect(spendTime(e, a, a, "conversation")).toBe("Choose someone else.");
    expect(spendTime({ ...e, rooms: {} }, a, b, "meal")).toBe("Build the required room first.");
    expect(spendTime({ ...e, gold: 5 }, a, b, "meal")).toBe("Not enough gold.");
    expect(spendTime({ ...e, energy: { [a.id]: 9, [b.id]: 100 } }, a, b, "conversation")).toBe("Both need more energy.");
  });
  it("allows passive conversation during strain but rejects sparring", () => {
    const { a, b, e } = setup();
    const strained = { ...b, statusEffects: [{ id: "strain", name: "Strain", blocksStrenuous: true, modifiers: {} }] };
    expect(spendTime(e, a, strained, "spar")).toBe("Strain prevents this activity.");
    expect(typeof spendTime(e, a, strained, "conversation")).toBe("object");
  });
  it("clamps affinity and psychology, preserving the starter companion's loyalty", () => {
    const { a, b, e } = setup();
    const companion = { ...b, isCompanion: true, psyche: { ...b.psyche, stress: 2, morale: 99, loyalty: 100 } };
    const r = spendTime(e, a, companion, "conversation");
    if (typeof r === "string") throw new Error(r);
    expect(r.b.psyche).toMatchObject({ stress: 0, morale: 100, loyalty: 100 });
    const key = Object.keys(r.estate.bonds ?? {})[0];
    if (!key) throw new Error("Missing bond");
    const bond = r.estate.bonds?.[key];
    if (!bond) throw new Error("Missing bond");
    const next = spendTime({ ...r.estate, day: 2, bonds: { [key]: { ...bond, affinity: 99 } } }, r.a, r.b, "conversation");
    if (typeof next === "string") throw new Error(next);
    expect(bondBetween(next.estate, a.id, b.id)?.affinity).toBe(100);
  });
});