import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { gainClassXp } from "./progression";
import { registries, type RegistryEntry } from "../registries/registry";

export interface HouseholdBond {
  characterIds: [string, string];
  affinity: number;
  lastDay: number;
  activityId: string;
}

const clamp = (value: number) => Math.max(0, Math.min(100, value));
export const bondKey = (a: string, b: string) => JSON.stringify([a, b].sort());
export const bondBetween = (e: EstateState, a: string, b: string) => e.bonds?.[bondKey(a, b)];
export function bondLabel(affinity: number): string {
  return affinity >= 75 ? "Devoted" : affinity >= 50 ? "Trusted" : affinity >= 25 ? "Friendly" : "Acquainted";
}

/** A mentor may teach a mastered base class; prestige unlocks still follow progression rules. */
export function mentorClasses(mentor: Character, student: Character): RegistryEntry[] {
  return registries.all("classes").filter((entry) =>
    entry["tier"] === "base" && mentor.classes[entry.id]?.mastered && !student.classes[entry.id]?.mastered,
  );
}

export function socialMissing(e: EstateState, a: Character, b: Character, activityId: string, classId?: string): string | null {
  const activity = registries.get("socialActivities", activityId);
  if (!activity) return "Unknown activity.";
  if (e.adventure) return "Return to the manor first.";
  if (a.id === b.id) return "Choose someone else.";
  if (bondBetween(e, a.id, b.id)?.lastDay === e.day) return "These two have already spent time together today.";
  if (e.gold < Number(activity["gold"])) return "Not enough gold.";
  const roomId = activity["roomId"];
  if (typeof roomId === "string" && (e.rooms[roomId] ?? 0) < 1) return "Build the required room first.";
  if ([a, b].some((c) => (e.energy[c.id] ?? 0) < Number(activity["energy"]))) return "Both need more energy.";
  if (activity["strenuous"] && [a, b].some((c) => c.statusEffects.some((s) => s.blocksStrenuous))) return "Strain prevents this activity.";
  if (activity["mentorship"] && !mentorClasses(a, b).some((c) => c.id === classId)) return "Choose a mastered base class to teach.";
  return null;
}

export function spendTime(e: EstateState, a: Character, b: Character, activityId: string, classId?: string): { estate: EstateState; a: Character; b: Character; message: string } | string {
  const missing = socialMissing(e, a, b, activityId, classId);
  if (missing) return missing;
  const activity = registries.get("socialActivities", activityId);
  if (!activity) return "Unknown activity.";
  const adjust = (c: Character): Character => ({ ...c, psyche: {
    ...c.psyche,
    stress: clamp(c.psyche.stress + Number(activity["stress"] ?? 0)),
    morale: clamp(c.psyche.morale + Number(activity["morale"] ?? 0)),
    loyalty: c.isPlayer || c.isCompanion ? c.psyche.loyalty : clamp(c.psyche.loyalty + Number(activity["loyalty"] ?? 0)),
  } });
  let nextA = adjust(a), nextB = adjust(b);
  const xp = Number(activity["xp"] ?? 0);
  if (activity["mentorship"] && classId) {
    const progress = nextB.classes[classId] ?? { level: 1, xp: 0, mastered: false };
    const learned = gainClassXp({ ...nextB, classes: { [classId]: progress } }, xp);
    nextB = { ...nextB, classes: { ...nextB.classes, ...learned.classes } };
  } else if (xp) {
    nextA = gainClassXp(nextA, xp);
    nextB = gainClassXp(nextB, xp);
  }
  const key = bondKey(a.id, b.id);
  const affinity = clamp((e.bonds?.[key]?.affinity ?? 0) + Number(activity["bond"]));
  const message = activity["mentorship"]
    ? `${a.name} mentored ${b.name} in ${registries.get("classes", classId ?? "")?.name}; +${xp} class XP.`
    : `${a.name} and ${b.name}: ${activity.name}. Bond +${Number(activity["bond"])}.`;
  const energy = Number(activity["energy"]);
  return { a: nextA, b: nextB, message, estate: {
    ...e, gold: e.gold - Number(activity["gold"]),
    energy: { ...e.energy, [a.id]: (e.energy[a.id] ?? 0) - energy, [b.id]: (e.energy[b.id] ?? 0) - energy },
    bonds: { ...e.bonds, [key]: { characterIds: [a.id, b.id], affinity, lastDay: e.day, activityId } },
    log: [{ day: e.day, text: message }, ...e.log].slice(0, 60),
  } };
}