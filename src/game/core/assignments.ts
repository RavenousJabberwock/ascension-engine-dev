import { registries, type RegistryEntry } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import type { EstateState } from "./estate";
import { gainClassXp } from "./progression";

/** Persistent duty orders; resolved once by endDay, before recovery. */
/** Reasons a duty cannot be held at all, whatever tonight's energy. */
export function dutyUnsuitable(e: EstateState, c: Character, role: RegistryEntry): string | null {
  const roomId = String(role["roomId"]);
  const level = Number(role["roomLevel"]);
  if ((e.rooms[roomId] ?? 0) < level) return `Needs ${registries.get("rooms", roomId)?.name ?? roomId} Lv ${level}.`;
  if (role["strenuous"] && c.statusEffects.some((s) => s.blocksStrenuous)) return "Cannot do strenuous work while recovering.";
  return null;
}

export function assignmentBlocked(e: EstateState, c: Character, role: RegistryEntry): string | null {
  const unsuitable = dutyUnsuitable(e, c, role);
  if (unsuitable) return unsuitable;
  if ((e.energy[c.id] ?? 0) < Number(role["energy"])) return "Not enough energy tonight.";
  return null;
}

export function assignDuty(e: EstateState, c: Character, roleId: string | null): EstateState | string {
  if (roleId && !registries.get("assignments", roleId)) return "Unknown assignment.";
  if (roleId && e.stewardship?.stewardId === c.id) return "The steward's evenings are spent running the household.";
  if (roleId) {
    const role = registries.get("assignments", roleId);
    if (role && (e.rooms[String(role["roomId"])] ?? 0) < Number(role["roomLevel"])) return "Build the required room first.";
  }
  const assignments = { ...e.assignments };
  if (roleId) assignments[c.id] = roleId; else delete assignments[c.id];
  return { ...e, assignments };
}

export function assignmentYield(c: Character, role: RegistryEntry) {
  const ability = role["ability"] as keyof AbilityScores;
  const bonus = Math.max(0, Math.floor((c.abilities[ability] - 10) / 2));
  const baseGold = Number(role["gold"] ?? 0);
  return { gold: baseGold ? baseGold + bonus : 0, recovery: Number(role["recovery"] ?? 0), calm: Number(role["calm"] ?? 0), items: (role["items"] ?? {}) as Record<string, number> };
}

export function resolveAssignments(e: EstateState, party: Character[]) {
  let estate = { ...e, energy: { ...e.energy }, inventory: { ...e.inventory } };
  let recovery = 0, calm = 0;
  const logs: EstateState["log"] = [];
  const nextParty = party.map((c) => {
    const roleId = e.assignments?.[c.id];
    if (!roleId) return c;
    const role = registries.get("assignments", roleId);
    const blocked = role ? assignmentBlocked(e, c, role) : "Assignment no longer exists.";
    if (!role || blocked) {
      logs.push({ day: e.day, text: `${c.name}'s duty skipped: ${blocked}` });
      return c;
    }
    const reward = assignmentYield(c, role);
    estate.gold += reward.gold;
    estate.energy[c.id] = (estate.energy[c.id] ?? 0) - Number(role["energy"]);
    for (const [id, n] of Object.entries(reward.items)) estate.inventory[id] = (estate.inventory[id] ?? 0) + n;
    recovery += reward.recovery;
    calm += reward.calm;
    const gains = [reward.gold ? `${reward.gold} gold` : "", ...Object.entries(reward.items).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id}`), reward.recovery ? `household +${reward.recovery} rest / −${reward.calm} stress` : ""].filter(Boolean);
    logs.push({ day: e.day, text: `${c.name} worked as ${role.name}: ${gains.join(", ")}. +10 class XP.` });
    return gainClassXp(c, 10);
  });
  estate = { ...estate, log: [...logs, ...estate.log].slice(0, 60) };
  return { estate, party: nextParty, recovery, calm };
}