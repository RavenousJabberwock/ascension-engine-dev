/**
 * Town recruitment: generate hireable characters and add them to the party.
 * Pure functions; candidates are ordinary Character records.
 */
import { registries } from "../registries/registry";
import { createCharacter, type AbilityScores, type Character } from "./entities";
import { ABILITY_KEYS } from "./creation";
import type { EstateState } from "./estate";

const NAMES = [
  "Aldric", "Bryn", "Cassia", "Dorian", "Elspeth", "Fenwick", "Greta", "Havelock",
  "Isolde", "Joren", "Kessa", "Lucan", "Mira", "Nyle", "Odette", "Percival",
  "Quilla", "Rosalind", "Sten", "Tamsin", "Ulric", "Vesper", "Wren", "Ysolde",
];

const SKIN_TONES = ["#c99a76", "#8a5a3b", "#e8c39e", "#6b4632", "#d9a066", "#a67c52"];
const HAIR_COLORS = ["#3b2a1e", "#a8743a", "#1a1a1a", "#c0c0c0", "#7a3b2e", "#d4b26a"];
const EYE_COLORS = ["#4a6b8a", "#5a7a4a", "#8a5a2a", "#6b4a8a", "#3a3a3a"];

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;
const roll = (n: number) => Math.floor(Math.random() * n) + 1;

/** Party size limit: the master bedroom fits 2; each guest-room level adds a bed. */
export function partyCapacity(e: EstateState): number {
  return 2 + (e.rooms["guest-room"] ?? 0);
}

/** Hiring fee scales with raw ability totals. */
export function recruitCost(c: Character): number {
  const total = ABILITY_KEYS.reduce((s, k) => s + c.abilities[k], 0);
  return Math.max(40, 50 + (total - 60) * 15);
}

/** A random townsperson looking for work: random species, background and base class. */
export function generateRecruit(): Character {
  const species = pick(registries.all("races"));
  const bg = pick(registries.all("backgrounds"));
  const base = registries.all("classes").filter((c) => !c["requires"]);
  const cls = pick(base);
  const spMods = (species.abilityModifiers as Partial<AbilityScores>) ?? {};
  const bgMods = (bg.abilityModifiers as Partial<AbilityScores>) ?? {};
  const abilities = Object.fromEntries(
    ABILITY_KEYS.map((k) => [k, Math.max(4, 7 + roll(6) + (spMods[k] ?? 0) + (bgMods[k] ?? 0))]),
  ) as unknown as AbilityScores;
  const gender = pick(["male", "female", "nonbinary"]);
  const c = createCharacter({
    name: pick(NAMES),
    species: species.id,
    gender,
    orientation: "unspecified",
    age: 16 + roll(20),
    maxLifespan: Number(species.baseLifespan ?? 80),
    abilities,
    skills: ((bg.startingSkills as string[]) ?? []).slice(),
    backgroundId: bg.id,
    classes: { [cls.id]: { level: 1, mastered: false } },
    traitIds: [],
    appearance: {
      skinTone: pick(SKIN_TONES),
      hairColor: pick(HAIR_COLORS),
      eyeColor: pick(EYE_COLORS),
      hairStyle: pick(["short", "long", "braided", "shaved", "wild"] as const),
      build: pick(["slight", "average", "athletic", "heavy"] as const),
      heightCm: 150 + roll(50),
      notes: "",
    },
    biography: `A ${bg.name.toLowerCase()} looking for steady work and a warm hearth.`,
    psyche: {
      personalityTraits: [],
      alignment: "neutral",
      morality: "pragmatic",
      loyalty: 40 + roll(30),
      obedience: 40 + roll(30),
      stress: 0,
      morale: 80,
    },
  });
  return c;
}

/** Hire a candidate: pay the fee, join the party at full energy. */
export function hireRecruit(
  e: EstateState,
  c: Character,
  partySize: number,
): { estate: EstateState; character: Character } | string {
  if (partySize >= partyCapacity(e)) return "No spare beds — build or upgrade the guest room.";
  const cost = recruitCost(c);
  if (e.gold < cost) return "Not enough gold.";
  const estate: EstateState = {
    ...e,
    gold: e.gold - cost,
    energy: { ...e.energy, [c.id]: 100 },
    log: [{ day: e.day, text: `${c.name} joined the household for ${cost} gold.` }, ...e.log].slice(0, 60),
  };
  return { estate, character: c };
}
