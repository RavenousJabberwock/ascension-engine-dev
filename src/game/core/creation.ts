/**
 * Awakening (Spec §1): builds the player avatar and the impossibly loyal servant
 * from a creation draft, applying species, background, class and trait data.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import {
  createCharacter,
  type AbilityScores,
  type Alignment,
  type Appearance,
  type Character,
  type Morality,
  type Portrait,
} from "./entities";

export const ABILITY_KEYS: (keyof AbilityScores)[] = [
  "might", "agility", "intellect", "willpower", "charisma", "vitality",
];
export const POINT_POOL = 6;
export const ABILITY_MIN = 6;
export const ABILITY_MAX = 16;

export interface CreationDraft {
  name: string;
  species: string;
  gender: string;
  orientation: string;
  age: number;
  backgroundId: string;
  classId: string;
  bonusTraitId: string;
  /** Second bonus is only allowed when a flaw is also taken. */
  extraBonusId: string | null;
  flawId: string | null;
  /** Points spent from POINT_POOL (can be negative to free points). */
  allocation: AbilityScores;
  personalityTraits: string[];
  alignment: Alignment;
  morality: Morality;
  appearance: Appearance;
  portrait: Portrait;
  biography: string;
}

const zero: AbilityScores = { might: 0, agility: 0, intellect: 0, willpower: 0, charisma: 0, vitality: 0 };

export function defaultDraft(role: "avatar" | "servant"): CreationDraft {
  return {
    name: role === "avatar" ? "" : "",
    species: "human",
    gender: role === "avatar" ? "male" : "female",
    orientation: "unspecified",
    age: role === "avatar" ? 24 : 20,
    backgroundId: role === "avatar" ? "noble" : "peasant",
    classId: role === "avatar" ? "warrior" : "servant",
    bonusTraitId: role === "avatar" ? "born-leader" : "devoted",
    extraBonusId: null,
    flawId: null,
    allocation: { ...zero },
    personalityTraits: [],
    alignment: "neutral",
    morality: "pragmatic",
    appearance: {
      skinTone: "#c99a76",
      hairColor: role === "avatar" ? "#3b2a1e" : "#a8743a",
      eyeColor: "#4a6b8a",
      hairStyle: role === "avatar" ? "short" : "long",
      build: "average",
      heightCm: 170,
      notes: "",
    },
    portrait: { kind: "generated" },
    biography: "",
  };
}

export function pointsSpent(a: AbilityScores): number {
  return ABILITY_KEYS.reduce((s, k) => s + a[k], 0);
}

type Mods = Partial<Record<keyof AbilityScores, number>>;
const modsOf = (e: RegistryEntry | undefined): Mods => (e?.abilityModifiers as Mods) ?? {};
const effectsOf = (id: string | null): Record<string, number | boolean> =>
  (id ? (registries.get("traits", id)?.effects as Record<string, number | boolean>) : undefined) ?? {};

/** Final ability scores after allocation, species, background and traits. */
export function computeAbilities(d: CreationDraft): AbilityScores {
  const sp = modsOf(registries.get("races", d.species));
  const bg = modsOf(registries.get("backgrounds", d.backgroundId));
  const tr = [d.bonusTraitId, d.extraBonusId, d.flawId].map(effectsOf);
  const out = { ...zero };
  for (const k of ABILITY_KEYS) {
    let v = 10 + d.allocation[k] + (sp[k] ?? 0) + (bg[k] ?? 0);
    for (const e of tr) if (typeof e[k] === "number") v += e[k] as number;
    out[k] = Math.max(1, v);
  }
  return out;
}

export function validateDraft(d: CreationDraft): string[] {
  const errs: string[] = [];
  if (!d.name.trim()) errs.push("Give them a name.");
  if (pointsSpent(d.allocation) > POINT_POOL) errs.push("Too many ability points spent.");
  if (d.extraBonusId && !d.flawId) errs.push("A second bonus requires taking a flaw.");
  if (d.extraBonusId && d.extraBonusId === d.bonusTraitId) errs.push("Pick a different second bonus.");
  return errs;
}

function lifespanFor(d: CreationDraft): number {
  const base = Number(registries.get("races", d.species)?.baseLifespan ?? 80);
  let pct = 0;
  for (const id of [d.bonusTraitId, d.extraBonusId, d.flawId]) {
    const v = effectsOf(id)["lifespanPct"];
    if (typeof v === "number") pct += v;
  }
  return Math.round(base * (1 + pct / 100));
}

export function buildCharacter(d: CreationDraft, role: "avatar" | "servant"): Character {
  const traitIds = [d.bonusTraitId, d.extraBonusId, d.flawId].filter(Boolean) as string[];
  const psycheAdj = { loyalty: 0, obedience: 0, morale: 0, stress: 0 };
  for (const id of traitIds) {
    const e = effectsOf(id);
    for (const k of Object.keys(psycheAdj) as (keyof typeof psycheAdj)[]) {
      if (typeof e[k] === "number") psycheAdj[k] += e[k] as number;
    }
  }
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  const bg = registries.get("backgrounds", d.backgroundId);
  const servant = role === "servant";
  return createCharacter({
    name: d.name.trim(),
    species: d.species,
    gender: d.gender,
    orientation: d.orientation,
    age: d.age,
    maxLifespan: lifespanFor(d),
    abilities: computeAbilities(d),
    skills: ((bg?.startingSkills as string[]) ?? []).slice(),
    appearance: d.appearance,
    portrait: d.portrait,
    biography: d.biography,
    backgroundId: d.backgroundId,
    classes: { [d.classId]: { level: 1, mastered: false } },
    traitIds,
    psyche: {
      personalityTraits: d.personalityTraits,
      alignment: d.alignment,
      morality: d.morality,
      // "Impossibly loyal" starting servant (Spec §1).
      loyalty: servant ? 100 : clamp(50 + psycheAdj.loyalty),
      obedience: servant ? 100 : clamp(50 + psycheAdj.obedience),
      stress: clamp(psycheAdj.stress),
      morale: clamp(80 + psycheAdj.morale),
    },
    isPlayer: !servant,
    isCompanion: servant,
  });
}

export const PERSONALITY_OPTIONS = [
  "Brave", "Cautious", "Kind", "Cruel", "Ambitious", "Lazy", "Curious", "Proud",
  "Humble", "Greedy", "Generous", "Honest", "Deceitful", "Cheerful", "Gloomy",
  "Stoic", "Passionate", "Pious", "Cynical", "Romantic", "Vengeful", "Forgiving",
];
export const GENDER_OPTIONS = ["male", "female", "nonbinary", "futa", "genderless"];
export const ORIENTATION_OPTIONS = ["unspecified", "straight", "gay", "bisexual", "asexual", "pansexual"];
