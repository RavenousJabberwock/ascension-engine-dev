/**
 * Household lineage (Spec §4): marriage and heirs. Pure functions; heirs are
 * ordinary Characters whose kinship links live on the existing records.
 */
import { createCharacter, type AbilityScores, type Character, type StatusEffect } from "./entities";
import { ABILITY_KEYS } from "./creation";
import { crossoverTraits, emptyKinship } from "./lineage";
import { partyCapacity } from "./recruitment";
import type { EstateState } from "./estate";

export const MARRIAGE_COST = 50;
export const HEIR_COST = 120;
/** Newborns are cheaper but spend their childhood unable to work or fight. */
export const NEWBORN_COST = 60;
export const CHILD_STATUS = "childhood";
export const ADULT_AGE = 16;

const HEIR_NAMES = ["Aric", "Bela", "Corin", "Dara", "Eamon", "Faye", "Gideon", "Hesper", "Ivo", "Juna", "Kael", "Lira"];

const kin = (c: Character) => c.kinship ?? emptyKinship();
const withLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

/** Close kin (parent, child, sibling, half-sibling). Unions are allowed but heirs suffer blood weakness. */
export function areCloseKin(a: Character, b: Character): boolean {
  const k = kin(a);
  const other = kin(b);
  return k.parentIds.includes(b.id) || k.childIds.includes(b.id) || k.siblingIds.includes(b.id)
    || other.parentIds.includes(a.id) || other.childIds.includes(a.id) || other.siblingIds.includes(a.id)
    || k.parentIds.some((id) => other.parentIds.includes(id));
}

/** Update existing siblings when another heir joins, including older save links. */
export function linkHeirSiblings(characters: Record<string, Character>, child: Character): Record<string, Character> {
  const siblings = Object.values(characters).filter((c) => c.id !== child.id
    && kin(c).parentIds.some((id) => kin(child).parentIds.includes(id)));
  const linked = { ...child, kinship: { ...kin(child), siblingIds: siblings.map((c) => c.id) } };
  return { ...characters, [child.id]: linked, ...Object.fromEntries(siblings.map((c) => [c.id, {
    ...c, kinship: { ...kin(c), siblingIds: [...new Set([...kin(c).siblingIds, child.id])] },
  }])) };
}

export const CLOSE_KIN_STATUS = "close-kin-blood";
/** Generations of close-kin descent carried by a character (0 for outbred lines). */
export const kinBloodDepth = (c: Character) => c.statusEffects.filter((s) => s.id === CLOSE_KIN_STATUS).length;
/** Warning text for a close-kin union, or null. Shown in the UI, never blocks. */
export function closeKinWarning(a: Character, b: Character): string | null {
  return areCloseKin(a, b) ? "Close kin: heirs will be weaker and shorter-lived, though their line stays pure." : null;
}

export function marriageMissing(e: EstateState, a: Character, b: Character): string | null {
  if (a.id === b.id) return "Choose a different partner.";
  if (a.age < ADULT_AGE || b.age < ADULT_AGE) return "Both must be adults.";
  if (kin(a).spouseIds.includes(b.id)) return "They are already wed.";
  if (e.gold < MARRIAGE_COST) return "Not enough gold.";
  return null;
}

export function marry(e: EstateState, a: Character, b: Character): { estate: EstateState; a: Character; b: Character } | string {
  const missing = marriageMissing(e, a, b);
  if (missing) return missing;
  const na = { ...a, kinship: { ...kin(a), spouseIds: [...kin(a).spouseIds, b.id] } };
  const nb = { ...b, kinship: { ...kin(b), spouseIds: [...kin(b).spouseIds, a.id] } };
  const estate = withLog({ ...e, gold: e.gold - MARRIAGE_COST }, `${a.name} and ${b.name} were wed in the manor chapel.`);
  return { estate, a: na, b: nb };
}

export function heirMissing(e: EstateState, a: Character, b: Character, partySize: number, newborn = false): string | null {
  if (!kin(a).spouseIds.includes(b.id)) return "They must be wed first.";
  if (partySize >= partyCapacity(e)) return "No spare beds — upgrade the guest room.";
  if (e.gold < (newborn ? NEWBORN_COST : HEIR_COST)) return "Not enough gold.";
  return null;
}

/** An heir blends both parents' abilities (±1 variation) and may inherit grafts and skills. */
export function raiseHeir(
  e: EstateState,
  a: Character,
  b: Character,
  partySize: number,
  random: () => number = Math.random,
  newborn = false,
): { estate: EstateState; child: Character; a: Character; b: Character } | string {
  const missing = heirMissing(e, a, b, partySize, newborn);
  if (missing) return missing;
  const close = areCloseKin(a, b);
  // Compounding weakness: each prior close-kin generation in either parent deepens the penalty.
  const depth = close ? 1 + Math.max(kinBloodDepth(a), kinBloodDepth(b)) : 0;
  const abilities = Object.fromEntries(
    ABILITY_KEYS.map((k) => [k, Math.max(3, Math.round((a.abilities[k] + b.abilities[k]) / 2) + Math.floor(random() * 3) - 1 - (close ? depth : 0))]),
  ) as unknown as AbilityScores;
  const inherit = crossoverTraits(a, b, 0.05, random);
  // Pure lines keep the elder parent's species and look; outbred heirs pick at random.
  const from = close ? a : random() < 0.5 ? a : b;
  const other = from === a ? b : a;
  const child = createCharacter({
    name: HEIR_NAMES[Math.floor(random() * HEIR_NAMES.length)] ?? "Heir",
    species: from.species,
    gender: random() < 0.5 ? "male" : "female",
    age: newborn ? 0 : ADULT_AGE,
    maxLifespan: Math.round(((a.maxLifespan + b.maxLifespan) / 2) * (close ? Math.max(0.6, 1 - 0.1 * depth) : 1)),
    abilities,
    skills: inherit.skills,
    grafts: inherit.grafts,
    appearance: { ...from.appearance, eyeColor: other.appearance.eyeColor, notes: "" },
    biography: `Heir of ${a.name} and ${b.name}, raised within the manor walls.`,
    psyche: { personalityTraits: [], alignment: "neutral", morality: "pragmatic", loyalty: 90, obedience: 70, stress: 0, morale: 85 },
  });
  if (close) child.statusEffects = Array.from({ length: depth }, () => ({ id: CLOSE_KIN_STATUS, name: "Close-kin blood", blocksStrenuous: false, modifiers: {} }));
  if (newborn) child.statusEffects = [...child.statusEffects, childStatus()];
  const siblings = Array.from(new Set([...kin(a).childIds, ...kin(b).childIds]));
  child.kinship = { parentIds: [a.id, b.id], childIds: [], spouseIds: [], siblingIds: siblings };
  const na = { ...a, kinship: { ...kin(a), childIds: [...kin(a).childIds, child.id] } };
  const nb = { ...b, kinship: { ...kin(b), childIds: [...kin(b).childIds, child.id] } };
  const estate = withLog(
    { ...e, gold: e.gold - (newborn ? NEWBORN_COST : HEIR_COST), energy: { ...e.energy, [child.id]: 100 } },
    `${a.name} and ${b.name} welcomed their ${newborn ? "newborn " : ""}heir, ${child.name}.${close ? ` The pure line shows strain (blood depth ${depth}).` : ""}`,
  );
  return { estate, child, a: na, b: nb };
}

/** Children cannot take strenuous work, battles or journeys until they reach ADULT_AGE. */
export function childStatus(): StatusEffect {
  return { id: CHILD_STATUS, name: "Child", blocksStrenuous: true, modifiers: {} };
}
