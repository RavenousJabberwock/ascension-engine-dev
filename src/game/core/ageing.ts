/** Yearly ageing (§ lineage): everyone ages one year when a new calendar year dawns. No save fields. */
import type { Character, StatusEffect } from "./entities";
import { seasonYear } from "./seasons";

export const ELDER_FRACTION = 0.8;

const ELDER: StatusEffect = { id: "elder", name: "Elder", blocksStrenuous: false, modifiers: { might: -1, agility: -1, willpower: 1 } };
const FAILING: StatusEffect = { id: "failing-health", name: "Failing health", blocksStrenuous: true, modifiers: { vitality: -2 } };

export type LifeStage = "young" | "adult" | "elder" | "beyond";

export function lifeStage(c: Character): LifeStage {
  if (c.age >= c.maxLifespan) return "beyond";
  if (c.age >= c.maxLifespan * ELDER_FRACTION) return "elder";
  return c.age < 18 ? "young" : "adult";
}

/** Status effects implied by age; replaces any earlier age statuses. */
export function applyAgeStatus(c: Character): Character {
  const rest = c.statusEffects.filter((s) => s.id !== "elder" && s.id !== "failing-health");
  const stage = lifeStage(c);
  const extra = stage === "beyond" ? [ELDER, FAILING] : stage === "elder" ? [ELDER] : [];
  return { ...c, statusEffects: [...rest, ...extra] };
}

/** Ages the household if `newDay` starts a later calendar year than `oldDay`. */
export function ageHousehold(oldDay: number, newDay: number, party: Character[]): { party: Character[]; notes: string[] } {
  const years = seasonYear(newDay) - seasonYear(oldDay);
  if (years <= 0) return { party, notes: [] };
  const notes: string[] = [];
  const next = party.map((c) => {
    const before = lifeStage(c);
    const aged = applyAgeStatus({ ...c, age: c.age + years });
    const after = lifeStage(aged);
    if (after !== before && after === "elder") notes.push(`${c.name} has become an elder of the house.`);
    if (after !== before && after === "beyond") notes.push(`${c.name} has outlived their natural years; their health is failing.`);
    return aged;
  });
  return { party: next, notes: [`A new year dawns. The household grows one year older.`, ...notes] };
}
