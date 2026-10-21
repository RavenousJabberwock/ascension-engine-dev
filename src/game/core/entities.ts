/**
 * Ascension Engine — entity model (Spec §1, §3, §4).
 * Characters are raw data nodes; the biomancy dashboard edits these directly.
 */

export type SpeciesId = string;
export type TraitId = string;
export type SkillId = string;

export interface AbilityScores {
  might: number;
  agility: number;
  intellect: number;
  willpower: number;
  charisma: number;
  vitality: number;
}

export type Alignment = "lawful" | "neutral" | "chaotic";
export type Morality = "benevolent" | "pragmatic" | "malevolent";

/** Psychological profile — fully rewritable via biomancy (Spec §3). */
export interface Psyche {
  personalityTraits: string[];
  alignment: Alignment;
  morality: Morality;
  loyalty: number; // 0–100
  obedience: number; // 0–100
  stress: number; // 0–100
  morale: number; // 0–100, drives combat escape behavior (Spec §5)
}

/** Additive anatomical grafts (Spec §3): extra arms, wings, hardened skin... */
export interface Graft {
  id: string;
  traitId: TraitId;
  /** Free-form effect payload interpreted by the systems that consume it. */
  effects: Record<string, number | string | boolean>;
}

export interface Appearance {
  skinTone: string;
  hairColor: string;
  eyeColor: string;
  hairStyle: "short" | "long" | "braided" | "shaved" | "wild";
  build: "slight" | "average" | "athletic" | "heavy";
  heightCm: number;
  notes: string;
}

/** Portrait: procedurally generated from appearance, or a custom uploaded image. */
export type Portrait = { kind: "generated" } | { kind: "custom"; dataUrl: string };

export interface Character {
  id: string;
  name: string;
  species: SpeciesId;
  appearance: Appearance;
  portrait: Portrait;
  biography: string;
  gender: string;
  orientation: string;
  age: number;
  /** Maximum biological lifespan in years — biomancy can raise/lower it. */
  maxLifespan: number;
  abilities: AbilityScores;
  skills: SkillId[];
  grafts: Graft[];
  psyche: Psyche;
  /** Organically unlocked role paths (Monarch, Dictator, Holy Figure...). */
  rolePaths: string[];
  backgroundId: string | null;
  /** Class progress by class id; "mastered" unlocks prestige/exclusive classes. */
  classes: Record<string, { level: number; mastered: boolean; xp?: number }>;
  /** One starting bonus trait, plus an optional extra bonus paired with a flaw. */
  traitIds: TraitId[];
  statusEffects: StatusEffect[];
  /** Independent recall anchor (Spec §5): a world node id, set per character. */
  recallAnchorId: string | null;
  /** Worn gear by slot id (see core/equipment.ts); optional for older saves. */
  equipment?: Partial<Record<string, string>>;
  /** Kinship (Spec §4): ids of parents, children, spouses, siblings. */
  kinship: KinshipLinks;
  isPlayer: boolean;
  isCompanion: boolean;
}

export interface KinshipLinks {
  parentIds: string[];
  childIds: string[];
  spouseIds: string[];
  siblingIds: string[];
}

export interface StatusEffect {
  id: string;
  name: string;
  /** Remaining duration in in-game days; undefined = permanent. */
  daysRemaining?: number;
  /** Blocks strenuous activity (combat, travel) but allows passive tasks. */
  blocksStrenuous: boolean;
  modifiers: Partial<AbilityScores> & { morale?: number; stress?: number };
}

/** The "Severe Strain/Exhaustion" effect inflicted by Recall Nexus use. */
export const RECALL_STRAIN: StatusEffect = {
  id: "recall-strain",
  name: "Severe Strain",
  daysRemaining: 2, // randomized 1–3 at application time
  blocksStrenuous: true,
  modifiers: { morale: -20, stress: 30 },
};

export function createCharacter(partial: Partial<Character> & { name: string }): Character {
  return {
    id: crypto.randomUUID(),
    species: "human",
    appearance: {
      skinTone: "#c99a76",
      hairColor: "#3b2a1e",
      eyeColor: "#4a6b8a",
      hairStyle: "short",
      build: "average",
      heightCm: 170,
      notes: "",
    },
    portrait: { kind: "generated" },
    biography: "",
    gender: "unspecified",
    orientation: "unspecified",
    age: 20,
    maxLifespan: 80,
    abilities: { might: 10, agility: 10, intellect: 10, willpower: 10, charisma: 10, vitality: 10 },
    skills: [],
    grafts: [],
    psyche: {
      personalityTraits: [],
      alignment: "neutral",
      morality: "pragmatic",
      loyalty: 50,
      obedience: 50,
      stress: 0,
      morale: 80,
    },
    rolePaths: [],
    backgroundId: null,
    classes: {},
    traitIds: [],
    statusEffects: [],
    recallAnchorId: null,
    kinship: { parentIds: [], childIds: [], spouseIds: [], siblingIds: [] },
    isPlayer: false,
    isCompanion: false,
    ...partial,
  };
}
