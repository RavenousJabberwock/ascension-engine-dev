/** Yearly ageing (§ lineage): everyone ages one year when a new calendar year dawns. No save fields. */
import type { Character, StatusEffect } from "./entities";
import { seasonYear } from "./seasons";
import { ADULT_AGE, CHILD_STATUS, childStatus } from "./family";
import { selectSuccessor } from "./succession";

export const ELDER_FRACTION = 0.8;

const ELDER: StatusEffect = { id: "elder", name: "Elder", blocksStrenuous: false, modifiers: { might: -1, agility: -1, willpower: 1 } };
const FAILING: StatusEffect = { id: "failing-health", name: "Failing health", blocksStrenuous: true, modifiers: { vitality: -2 } };

export type LifeStage = "young" | "adult" | "elder" | "beyond";

export function lifeStage(c: Character): LifeStage {
  if (c.age >= c.maxLifespan) return "beyond";
  if (c.age >= c.maxLifespan * ELDER_FRACTION) return "elder";
  return c.age < ADULT_AGE ? "young" : "adult";
}

/** Status effects implied by age; replaces any earlier age statuses. */
export function applyAgeStatus(c: Character): Character {
  const wasChild = c.statusEffects.some((s) => s.id === CHILD_STATUS);
  const rest = c.statusEffects.filter((s) => s.id !== "elder" && s.id !== "failing-health" && s.id !== CHILD_STATUS);
  const stage = lifeStage(c);
  const extra = stage === "beyond" ? [ELDER, FAILING] : stage === "elder" ? [ELDER] : wasChild && c.age < ADULT_AGE ? [childStatus()] : [];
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
    if (before === "young" && after !== "young" && c.statusEffects.some((s) => s.id === CHILD_STATUS)) notes.push(`${c.name} has come of age and may now work and travel.`);
    if (after !== before && after === "elder") notes.push(`${c.name} has become an elder of the house.`);
    if (after !== before && after === "beyond") notes.push(`${c.name} has outlived their natural years; their health is failing.`);
    return aged;
  });
  return { party: next, notes: [`A new year dawns. The household grows one year older.`, ...notes] };
}

/** Years a character may live past their natural lifespan before passing away. */
export const GRACE_YEARS = 3;

/** Picks the heir of `head`: eldest adult child, then spouse, then eldest adult, then anyone. */
export function chooseHeir(head: Character, others: Character[], designatedId?: string, lawId?: string): Character | undefined {
  return selectSuccessor(head, others, designatedId, lawId);
}

/**
 * Removes characters who have outlived their lifespan by GRACE_YEARS. The first party
 * member is the head of house; if they pass, the heir moves to the front. The last
 * living member never dies so the house always continues.
 */
export function resolveDeaths(party: Character[], designatedId?: string, lawId?: string): { party: Character[]; notes: string[] } {
  const notes: string[] = [];
  const due = party.filter((c) => c.age >= c.maxLifespan + GRACE_YEARS);
  const departed = due.length === party.length ? due.slice(0, -1) : due;
  const deadIds = new Set(departed.map((c) => c.id));
  let living = party.filter((c) => !deadIds.has(c.id)).map((c) => ({
    ...c, kinship: { ...c.kinship, spouseIds: c.kinship.spouseIds.filter((id) => !deadIds.has(id)) },
  }));
  for (const c of departed) notes.push(`${c.name} has passed away at the age of ${c.age}.`);
  const head = party[0];
  if (head && deadIds.has(head.id)) {
    const heir = chooseHeir(head, living, designatedId, lawId);
    if (heir) {
      living = [heir, ...living.filter((c) => c.id !== heir.id)];
      notes.push(`${heir.name} succeeds as head of the house.`);
    }
  }
  return { party: living, notes };
}
