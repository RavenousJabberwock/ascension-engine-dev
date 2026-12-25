import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { householdCsv, HOUSEHOLD_CSV_HEADER } from "./householdCsv";

bootstrapRegistries();
describe("household roster CSV", () => {
  it("exports one row per member in household order without portraits or non-household characters", () => {
    const a = createCharacter({ id: "a", name: "Head", portrait: { kind: "custom", dataUrl: "private-portrait-data" } });
    const b = createCharacter({ id: "b", name: "Friend", isCompanion: true });
    const c = createCharacter({ id: "c", name: "Outside the household" });
    const csv = householdCsv(newEstate([a.id, b.id]), [a, b], { c });
    const rows = csv.split("\r\n");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toContain('"Head","Head of house"');
    expect(rows[2]).toContain('"Friend","Companion"');
    expect(csv).not.toContain("private-portrait-data");
    expect(csv).not.toContain("Outside the household");
  });
  it("uses readable registry names, XP, conditions, lessons, kinship and saved enchantments", () => {
    const spouse = createCharacter({ id: "spouse", name: "Mira" });
    const c = createCharacter({ id: "head", name: "Arlen", species: "human", classes: { warrior: { level: 2, xp: 17, mastered: false } }, equipment: { mainHand: "iron-sword" }, kinship: { spouseIds: [spouse.id], childIds: [], parentIds: [], siblingIds: [] }, statusEffects: [{ id: "strain", name: "Severe Strain", daysRemaining: 2, blocksStrenuous: true, modifiers: {} }] });
    const e = { ...newEstate([c.id]), enchants: { "iron-sword": ["keen"] }, dynasty: { designatedHeirId: c.id, memorials: [], successions: [] } };
    const csv = householdCsv(e, [c], { spouse });
    expect(csv).toContain('"Human"');
    expect(csv).toContain("Warrior Lv 2, 17 XP");
    expect(csv).toContain("Severe Strain (2d)");
    expect(csv).toContain("Mira");
    expect(csv).toContain("Keen");
    expect(csv).toContain('"yes"');
  });
  it("escapes formulas, quotes, commas and line breaks in user-supplied names", () => {
    const c = createCharacter({ name: '=SUM(A1), "hello"\nsecond line' });
    const csv = householdCsv(newEstate([c.id]), [c]);
    expect(csv).toContain('"\'=SUM(A1), ""hello""\nsecond line"');
    expect(csv.startsWith("\uFEFF")).toBe(true);
  });
  it("produces a header-only export for an empty roster", () => {
    const csv = householdCsv(newEstate([]), []);
    expect(csv.split("\r\n")).toHaveLength(1);
    expect(csv).toContain('"designated_heir"');
    expect(HOUSEHOLD_CSV_HEADER).toHaveLength(36);
  });
});
