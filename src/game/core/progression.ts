/**
 * Class progression: classes gain XP from work and fights, level every
 * XP_PER_LEVEL, and are mastered at MASTERY_LEVEL. Mastery unlocks prestige
 * classes whose "requires.classes" are all mastered (classes.json).
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";

export const XP_PER_LEVEL = 100;
export const MASTERY_LEVEL = 5;

export function gainClassXp(c: Character, amount: number): Character {
  const classes = Object.fromEntries(Object.entries(c.classes).map(([id, p]) => {
    if (p.mastered) return [id, p];
    let xp = (p.xp ?? 0) + amount, level = p.level;
    while (xp >= XP_PER_LEVEL && level < MASTERY_LEVEL) { xp -= XP_PER_LEVEL; level++; }
    return [id, { level, xp: level >= MASTERY_LEVEL ? 0 : xp, mastered: level >= MASTERY_LEVEL }];
  }));
  return { ...c, classes };
}

export function availablePrestige(c: Character): RegistryEntry[] {
  return registries.all("classes").filter((k) => {
    if (k["tier"] !== "prestige" || c.classes[k.id]) return false;
    const req = (k["requires"] as { classes?: Record<string, string> } | undefined)?.classes ?? {};
    return Object.keys(req).length > 0 && Object.keys(req).every((id) => c.classes[id]?.mastered);
  });
}

export function takePrestige(c: Character, classId: string): Character | string {
  if (!availablePrestige(c).some((k) => k.id === classId)) return "Not yet qualified.";
  return { ...c, classes: { ...c.classes, [classId]: { level: 1, xp: 0, mastered: false } } };
}
