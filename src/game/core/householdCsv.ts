// Household roster export for offline comparison. Derived from saved records only:
// readable names, no embedded portrait data, and the shared spreadsheet-safe escaping.
import { registries, type RegistryKind } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import type { EstateState } from "./estate";
import { toCsv } from "./marketExports";
import { SLOT_LABELS, gearBonus, slotsFor } from "./equipment";
import { lifeStage } from "./ageing";

const ABILITIES: (keyof AbilityScores)[] = ["might", "agility", "intellect", "willpower", "charisma", "vitality"];
const STAGES = { young: "Child", adult: "Adult", elder: "Elder", beyond: "Failing health" } as const;
const named = (kind: RegistryKind, id: string) => registries.get(kind, id)?.name ?? id.replace(/-/g, " ");
const list = (values: string[]) => values.filter(Boolean).join("; ");

export const HOUSEHOLD_CSV_HEADER = [
  "name", "position", "species", "background", "gender", "age", "max_lifespan", "life_stage",
  ...ABILITIES, "energy", "stress", "morale", "loyalty", "obedience", "conditions",
  "classes", "traits", "grafts", "skills_and_spells", "role_paths", "duty", "lessons",
  "gear", "gear_attack", "gear_defense", "gear_health",
  "spouses", "parents", "children", "siblings", "designated_heir",
];

/** One row per living household member, in household order (the head first). */
export function householdCsv(e: EstateState, party: Character[], known: Record<string, Character> = {}): string {
  const people: Record<string, Character> = { ...known, ...Object.fromEntries(party.map((c) => [c.id, c])) };
  const kin = (ids: string[]) => list(ids.map((id) => people[id]?.name ?? ""));
  const rows = party.map((c, i): (string | number)[] => {
    const bonus = gearBonus(c, e);
    const duty = e.assignments?.[c.id];
    const lesson = e.upbringing?.[c.id]?.id;
    const gear = slotsFor(c).map((slot) => {
      const id = c.equipment?.[slot];
      if (!id) return "";
      const marks = (e.enchants?.[id] ?? []).map((x) => named("enchants", x));
      return `${SLOT_LABELS[slot]}: ${named("items", id)}${marks.length ? ` (${marks.join(", ")})` : ""}`;
    });
    return [
      c.name, i === 0 ? "Head of house" : c.isCompanion ? "Companion" : "Household",
      named("races", c.species), c.backgroundId ? named("backgrounds", c.backgroundId) : "", c.gender,
      c.age, c.maxLifespan >= 9999 ? "ageless" : c.maxLifespan, STAGES[lifeStage(c)],
      ...ABILITIES.map((k) => c.abilities[k]),
      e.energy[c.id] ?? 0, c.psyche.stress, c.psyche.morale, c.psyche.loyalty, c.psyche.obedience,
      list(c.statusEffects.map((s) => s.daysRemaining === undefined ? s.name : `${s.name} (${s.daysRemaining}d)`)),
      list(Object.entries(c.classes).map(([id, p]) => `${named("classes", id)} ${p.mastered ? "(mastered)" : `Lv ${p.level}, ${p.xp ?? 0} XP`}`)),
      list(c.traitIds.map((id) => named("traits", id))),
      list(c.grafts.map((g) => named("traits", g.traitId))),
      list(c.skills.map((id) => registries.get("spells", id)?.name ?? id.replace(/-/g, " "))),
      list(c.rolePaths.map((id) => id.replace(/-/g, " "))),
      e.stewardship?.stewardId === c.id ? "Steward" : duty ? named("assignments", duty) : "Off duty",
      lesson ? named("upbringings", lesson) : "",
      list(gear), bonus.attack, bonus.defense, bonus.hp,
      kin(c.kinship.spouseIds), kin(c.kinship.parentIds), kin(c.kinship.childIds), kin(c.kinship.siblingIds),
      e.dynasty?.designatedHeirId === c.id ? "yes" : "",
    ];
  });
  return toCsv([HOUSEHOLD_CSV_HEADER, ...rows]);
}
