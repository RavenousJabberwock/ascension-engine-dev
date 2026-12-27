/**
 * Cadet branches: adult kin of the head may leave to found their own household
 * with an endowment of gold. The branch then sends tribute home at dawn. The
 * "partition" succession law divides the purse among the late head's adult
 * children, who leave as branches. Lands, rooms and investments stay undivided.
 * Branches live in optional estate.dynasty.branches so older saves load.
 */
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { ADULT_AGE } from "./family";

export interface CadetBranch {
  id: string;
  name: string;
  founderName: string;
  day: number;
  endowment: number;
  lastTributeDay: number;
  partition?: boolean;
  /** Family ties, -100..100; absent means 0. Shaped by appeals and gifts. */
  ties?: number;
  titled?: boolean;
  appeals?: number;
  lastAppealDay?: number;
  lastGiftDay?: number;
  lastOutcome?: string;
}

export const CADET_MIN_ENDOWMENT = 200;
export const CADET_MAX_ENDOWMENT = 5000;
export const CADET_TRIBUTE_RATE = 0.05;
export const CADET_TRIBUTE_DAYS = 30;

export const CADET_DEVOTED_TIES = 30;
export const CADET_ESTRANGED_TIES = -30;
export const CADET_DEVOTED_BONUS = 0.25;

export const cadetTies = (b: CadetBranch) => b.ties ?? 0;
export const cadetMood = (b: CadetBranch): "devoted" | "cordial" | "estranged" =>
  cadetTies(b) >= CADET_DEVOTED_TIES ? "devoted" : cadetTies(b) <= CADET_ESTRANGED_TIES ? "estranged" : "cordial";
/** Tribute at the branch's current ties: devoted kin send a quarter more, estranged kin withhold it. */
export const cadetTribute = (b: CadetBranch) => {
  const mood = cadetMood(b), base = Math.round(b.endowment * CADET_TRIBUTE_RATE);
  return mood === "estranged" ? 0 : mood === "devoted" ? Math.round(base * (1 + CADET_DEVOTED_BONUS)) : base;
};
export const nextTributeDay = (b: CadetBranch) => b.lastTributeDay + CADET_TRIBUTE_DAYS;
export const cadetBranches = (e: EstateState) => e.dynasty?.branches ?? [];

const withLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
const isKinOfHead = (head: Character, c: Character) =>
  head.kinship.childIds.includes(c.id) || head.kinship.siblingIds.includes(c.id) || c.kinship.parentIds.includes(head.id) || c.kinship.siblingIds.includes(head.id);

/** Returns worn gear to the pack and clears duty, energy and lesson records of members who leave. */
export function releaseMembers(e: EstateState, departed: Character[]): EstateState {
  if (!departed.length) return e;
  const gone = new Set(departed.map((c) => c.id));
  const inventory = { ...e.inventory };
  for (const c of departed) for (const item of Object.values(c.equipment ?? {})) if (item) inventory[item] = (inventory[item] ?? 0) + 1;
  const keep = <T,>(r: Record<string, T> | undefined) => Object.fromEntries(Object.entries(r ?? {}).filter(([id]) => !gone.has(id)));
  return {
    ...e, inventory, energy: keep(e.energy), assignments: keep(e.assignments),
    ...(e.upbringing ? { upbringing: keep(e.upbringing) } : {}),
  };
}

const branchOf = (c: Character, day: number, endowment: number, partition: boolean): CadetBranch => ({
  id: c.id, name: `Cadet house of ${c.name}`, founderName: c.name, day, endowment, lastTributeDay: day, ...(partition ? { partition: true } : {}),
});

export function cadetMissing(e: EstateState, party: Character[], member: Character | undefined, endowment: number): string | null {
  const head = party[0];
  if (!head || !member || !party.some((c) => c.id === member.id)) return "Choose a household member.";
  if (member.id === head.id) return "The head of house cannot leave to found a branch.";
  if (cadetBranches(e).some((b) => b.id === member.id)) return "This relative has already founded a branch.";
  if (member.age < ADULT_AGE) return "Only adults can found a branch.";
  if (!isKinOfHead(head, member)) return "Only a child or sibling of the head can found a branch.";
  if (party.some((c) => member.kinship.spouseIds.includes(c.id))) return "Their spouse lives in this household.";
  if (e.adventure) return "Wait until the household is home.";
  if (!Number.isInteger(endowment) || endowment < CADET_MIN_ENDOWMENT) return `An endowment of at least ${CADET_MIN_ENDOWMENT}g is needed.`;
  if (endowment > CADET_MAX_ENDOWMENT) return `An endowment may not exceed ${CADET_MAX_ENDOWMENT}g.`;
  if (e.gold < endowment) return "Not enough gold.";
  return null;
}

export function foundCadetBranch(e: EstateState, party: Character[], memberId: string, endowment: number): { estate: EstateState; party: Character[]; departed: Character } | string {
  const member = party.find((c) => c.id === memberId);
  const missing = cadetMissing(e, party, member, endowment);
  if (missing || !member) return missing ?? "Choose a household member.";
  const dynasty = { memorials: [], successions: [], ...e.dynasty, branches: [...cadetBranches(e), branchOf(member, e.day, endowment, false)] };
  if (dynasty.designatedHeirId === member.id) delete dynasty.designatedHeirId;
  const estate = withLog({ ...releaseMembers(e, [member]), gold: e.gold - endowment, dynasty },
    `${member.name} leaves with ${endowment}g to found a cadet house. Tribute of ${Math.max(1, Math.round(endowment * CADET_TRIBUTE_RATE))}g will arrive every ${CADET_TRIBUTE_DAYS} days.`);
  return { estate, party: party.filter((c) => c.id !== member.id), departed: member };
}

/**
 * Partitioned inheritance: the late head's other adult children each take an equal
 * share of the purse (the heir keeps one share) and leave as cadet branches.
 */
export function partitionEstate(e: EstateState, predecessor: Character, successor: Character, living: Character[]): { estate: EstateState; party: Character[] } {
  const cadets = living.filter((c) => c.id !== successor.id && c.age >= ADULT_AGE && predecessor.kinship.childIds.includes(c.id));
  if (!cadets.length) return { estate: e, party: living };
  const share = Math.floor(e.gold / (cadets.length + 1));
  const gone = new Set(cadets.map((c) => c.id));
  let estate = releaseMembers(e, cadets);
  estate = {
    ...estate, gold: e.gold - share * cadets.length,
    dynasty: { memorials: [], successions: [], ...estate.dynasty, branches: [...cadetBranches(e), ...cadets.map((c) => branchOf(c, e.day, share, true))] },
  };
  for (const c of cadets) estate = withLog(estate, `${c.name} takes a ${share}g share of the inheritance and founds a cadet house.`);
  const party = living.filter((c) => !gone.has(c.id));
  return { estate, party };
}

/** Dawn: every branch pays any tribute that has fallen due; lastTributeDay prevents repeats on reload. */
export function advanceCadets(e: EstateState): EstateState {
  const branches = cadetBranches(e);
  if (!branches.some((b) => e.day >= nextTributeDay(b))) return e;
  let estate = e;
  const next = branches.map((b) => {
    const periods = Math.floor((e.day - b.lastTributeDay) / CADET_TRIBUTE_DAYS);
    if (periods <= 0) return b;
    const amount = cadetTribute(b) * periods;
    const paid = { ...b, lastTributeDay: b.lastTributeDay + periods * CADET_TRIBUTE_DAYS };
    estate = amount > 0
      ? withLog({ ...estate, gold: estate.gold + amount }, `The ${b.name.toLowerCase()} sends ${amount}g in tribute.`)
      : withLog(estate, `The ${b.name.toLowerCase()} is estranged and withholds its tribute.`);
    return paid;
  });
  return { ...estate, dynasty: { memorials: [], successions: [], ...estate.dynasty, branches: next } };
}
