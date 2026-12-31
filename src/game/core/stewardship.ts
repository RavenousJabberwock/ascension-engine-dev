// Large-household management: an appointed steward, standing duty policies and bulk orders.
// Pure transitions over the optional estate.stewardship record; policies are registry content.
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { assignmentBlocked, assignmentYield, dutyUnsuitable } from "./assignments";
import { gainClassXp } from "./progression";
import { isChild } from "./upbringing";

export type DutyKind = "gold" | "items" | "recovery";
export interface StewardPolicy extends RegistryEntry { prefers: DutyKind[]; restStress: number; spread?: boolean; manual?: boolean }
export interface StewardshipState { stewardId?: string; policyId?: string; exempt?: string[] }
export interface DutyChange { id: string; name: string; to: string | null; text: string }

/** People one head of house can keep in order alone. */
export const UNSUPERVISED_SPAN = 4;
/** People a steward keeps in order before their own talent is counted. */
export const STEWARD_SPAN = 6;
/** Nightly stress each member gains per person beyond the span. */
export const STRAIN_PER_EXCESS = 2;
export const STEWARD_XP = 10;
export const DEFAULT_POLICY = "manual";
export const WEARY_STRESS = 70;

export const stewardPolicies = () => registries.all<StewardPolicy>("stewardPolicies");
export const stewardPolicy = (e: EstateState): StewardPolicy | undefined =>
  registries.get<StewardPolicy>("stewardPolicies", e.stewardship?.policyId ?? DEFAULT_POLICY) ?? registries.get<StewardPolicy>("stewardPolicies", DEFAULT_POLICY);

/** The steward only counts while they still live in the household as an adult. */
export const activeSteward = (e: EstateState, party: Character[]): Character | undefined =>
  party.find((c) => c.id === e.stewardship?.stewardId && !isChild(c));

export const stewardTalent = (c: Character) => Math.max(0, Math.floor((Math.max(c.abilities.charisma, c.abilities.intellect) - 10) / 2));
export function householdSpan(e: EstateState, party: Character[]): number {
  const s = activeSteward(e, party);
  return s ? STEWARD_SPAN + stewardTalent(s) : UNSUPERVISED_SPAN;
}
export const householdStrain = (e: EstateState, party: Character[]) => Math.max(0, party.length - householdSpan(e, party)) * STRAIN_PER_EXCESS;

/** Whether the steward's standing policy sets this member's duties. */
export function stewardManages(e: EstateState, party: Character[]): (c: Character) => boolean {
  const steward = activeSteward(e, party), policy = stewardPolicy(e);
  const active = Boolean(steward && policy && !policy.manual);
  return (c) => active && !isChild(c) && c.id !== steward?.id && !(e.stewardship?.exempt ?? []).includes(c.id);
}

const withLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
const roleName = (id: string | null | undefined) => (id ? registries.get("assignments", id)?.name ?? id : "off duty");

export function appointSteward(e: EstateState, party: Character[], id: string | null): EstateState | string {
  const { stewardId: _old, ...rest } = e.stewardship ?? {};
  if (!id) return e.stewardship?.stewardId ? withLog({ ...e, stewardship: rest }, "The steward's keys are returned to you.") : e;
  const c = party.find((x) => x.id === id);
  if (!c) return "They are not part of the household.";
  if (isChild(c)) return "A child cannot serve as steward.";
  if (e.stewardship?.stewardId === id) return e;
  const assignments = { ...e.assignments };
  delete assignments[id];
  const exempt = (rest.exempt ?? []).filter((x) => x !== id);
  return withLog({ ...e, assignments, stewardship: { ...rest, exempt, stewardId: id, policyId: rest.policyId ?? DEFAULT_POLICY } }, `${c.name} is appointed steward of the household.`);
}

export function setStewardPolicy(e: EstateState, policyId: string): EstateState | string {
  if (!registries.get("stewardPolicies", policyId)) return "Unknown standing policy.";
  return { ...e, stewardship: { ...e.stewardship, policyId } };
}

export function setExempt(e: EstateState, c: Character, exempt: boolean): EstateState {
  const others = (e.stewardship?.exempt ?? []).filter((x) => x !== c.id);
  return { ...e, stewardship: { ...e.stewardship, exempt: exempt ? [...others, c.id] : others } };
}

export function dutyKind(role: RegistryEntry): DutyKind {
  return Number(role["recovery"] ?? 0) > 0 ? "recovery" : Number(role["gold"] ?? 0) > 0 ? "gold" : "items";
}
function dutyValue(c: Character, role: RegistryEntry): number {
  const y = assignmentYield(c, role);
  return y.gold || y.recovery || Object.values(y.items).reduce((s, n) => s + n, 0);
}

/** The best open duty for one person under a policy; null when nothing suits tonight. */
function bestDuty(e: EstateState, c: Character, policy: StewardPolicy, held: Record<string, string>): RegistryEntry | null {
  const holders = (id: string) => Object.values(held).filter((x) => x === id).length;
  const rank = (r: RegistryEntry) => { const i = policy.prefers.indexOf(dutyKind(r)); return i < 0 ? 99 : i; };
  const open = registries.all("assignments").filter((r) => !assignmentBlocked(e, c, r) && !(dutyKind(r) === "recovery" && holders(r.id) > 0));
  const sorted = [...open].sort((a, b) =>
    (policy.spread ? holders(a.id) - holders(b.id) : 0) || rank(a) - rank(b) || (policy.spread ? 0 : holders(a.id) - holders(b.id)) || dutyValue(c, b) - dutyValue(c, a) || a.id.localeCompare(b.id));
  return sorted[0] ?? null;
}

/**
 * Standing orders for a set of members: rest the weary, replace duties that can no longer
 * be held and place idle hands. Duties a member already holds validly are never changed.
 */
export function planDuties(e: EstateState, members: Character[], policy: StewardPolicy, opts: { rest?: boolean } = {}): { assignments: Record<string, string>; changes: DutyChange[] } {
  const assignments = { ...e.assignments };
  const changes: DutyChange[] = [];
  for (const c of members) {
    if (isChild(c) || e.stewardship?.stewardId === c.id) continue;
    const current = assignments[c.id];
    const role = current ? registries.get("assignments", current) : undefined;
    if (opts.rest !== false && c.psyche.stress >= policy.restStress) {
      if (current) { delete assignments[c.id]; changes.push({ id: c.id, name: c.name, to: null, text: `${c.name} rests (stress ${c.psyche.stress})` }); }
      continue;
    }
    if (role && !dutyUnsuitable(e, c, role)) continue;
    delete assignments[c.id];
    const next = bestDuty(e, c, policy, assignments);
    if (next) { assignments[c.id] = next.id; changes.push({ id: c.id, name: c.name, to: next.id, text: `${c.name} to ${next.name}` }); }
    else if (current) changes.push({ id: c.id, name: c.name, to: null, text: `${c.name} stood down from ${roleName(current)}` });
  }
  return { assignments, changes };
}

/** What the steward will order at nightfall; empty without an active steward and policy. */
export function stewardPlan(e: EstateState, party: Character[]) {
  const policy = stewardPolicy(e), manages = stewardManages(e, party);
  if (!policy) return { assignments: { ...e.assignments }, changes: [] as DutyChange[] };
  return planDuties(e, party.filter(manages), policy);
}

/** Nightfall: apply the steward's standing policy once, before duties resolve. */
export function runSteward(e: EstateState, party: Character[]): { estate: EstateState; party: Character[] } {
  const steward = activeSteward(e, party);
  if (!steward) return { estate: e, party };
  const plan = stewardPlan(e, party);
  let estate = e;
  if (plan.changes.length) estate = withLog({ ...e, assignments: plan.assignments }, `Steward ${steward.name}'s orders: ${plan.changes.map((c) => c.text).join("; ")}.`);
  return { estate, party: party.map((c) => (c.id === steward.id ? gainClassXp(c, STEWARD_XP) : c)) };
}

// --- Bulk orders the player can give at any time, with or without a steward ---

const bulkPolicy = (e: EstateState): StewardPolicy => {
  const chosen = stewardPolicy(e);
  return chosen && !chosen.manual ? chosen : registries.get<StewardPolicy>("stewardPolicies", "balanced") ?? { id: "balanced", name: "Even shares", prefers: ["gold", "items", "recovery"], restStress: WEARY_STRESS, spread: true };
};

export function fillIdleHands(e: EstateState, party: Character[]): EstateState | string {
  const plan = planDuties(e, party, bulkPolicy(e), { rest: false });
  const placed = plan.changes.filter((c) => c.to);
  if (!placed.length) return "No idle hands can take a duty tonight.";
  return withLog({ ...e, assignments: plan.assignments }, `Idle hands set to work: ${placed.map((c) => c.text).join("; ")}.`);
}

export function standDownWeary(e: EstateState, party: Character[], threshold = WEARY_STRESS): EstateState | string {
  const weary = party.filter((c) => c.psyche.stress >= threshold && e.assignments?.[c.id]);
  if (!weary.length) return `Nobody on duty is at ${threshold} stress or more.`;
  const assignments = { ...e.assignments };
  for (const c of weary) delete assignments[c.id];
  return withLog({ ...e, assignments }, `Stood down to rest: ${weary.map((c) => c.name).join(", ")}.`);
}

export function clearDuties(e: EstateState): EstateState | string {
  if (!Object.keys(e.assignments ?? {}).length) return "Nobody holds a duty.";
  return withLog({ ...e, assignments: {} }, "Every standing duty is cleared.");
}

/** One duty (or none) for several people at once; those who cannot hold it are left unchanged. */
export function assignMany(e: EstateState, members: Character[], roleId: string | null): EstateState | string {
  const role = roleId ? registries.get("assignments", roleId) : undefined;
  if (roleId && !role) return "Unknown assignment.";
  if (!members.length) return "Select at least one person first.";
  const assignments = { ...e.assignments };
  const done: string[] = [], skipped: string[] = [];
  for (const c of members) {
    if (!role) { if (assignments[c.id]) { delete assignments[c.id]; done.push(c.name); } continue; }
    if (isChild(c) || e.stewardship?.stewardId === c.id || dutyUnsuitable(e, c, role)) { skipped.push(c.name); continue; }
    assignments[c.id] = role.id; done.push(c.name);
  }
  if (!done.length) return role ? `None of them can serve as ${role.name}.` : "None of them holds a duty.";
  return withLog({ ...e, assignments }, `${done.join(", ")} ${role ? `set to ${role.name}` : "taken off duty"}.${skipped.length ? ` Unchanged: ${skipped.join(", ")}.` : ""}`);
}

export type RosterStatus = "steward" | "child" | "working" | "skipped" | "idle";
export function rosterStatus(e: EstateState, c: Character): RosterStatus {
  if (e.stewardship?.stewardId === c.id && !isChild(c)) return "steward";
  if (isChild(c)) return "child";
  const role = registries.get("assignments", e.assignments?.[c.id] ?? "");
  if (!role) return "idle";
  return assignmentBlocked(e, c, role) ? "skipped" : "working";
}

/** Tonight's expected duty results from the orders as they stand now. */
export function dutyForecast(e: EstateState, party: Character[]) {
  const out = { gold: 0, items: {} as Record<string, number>, recovery: 0, calm: 0, working: 0, skipped: 0, idle: 0 };
  for (const c of party) {
    const status = rosterStatus(e, c);
    if (status === "idle") out.idle++;
    if (status === "skipped") out.skipped++;
    if (status !== "working") continue;
    const y = assignmentYield(c, registries.get("assignments", e.assignments?.[c.id] ?? "")!);
    out.working++; out.gold += y.gold; out.recovery += y.recovery; out.calm += y.calm;
    for (const [id, n] of Object.entries(y.items)) out.items[id] = (out.items[id] ?? 0) + n;
  }
  return out;
}
