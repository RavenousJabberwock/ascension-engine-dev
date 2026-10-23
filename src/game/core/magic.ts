/**
 * The arcane arts (Spec §3): spells are learned from tomes and live in the
 * spells JSON registry. Attack spells add battle damage on expeditions;
 * utility spells (cure, calm, buff) are cast on party members from the Arcanum.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { AbilityScores, Character } from "./entities";
import type { EstateState } from "./estate";

export interface SpellEffect {
  kind: "attack" | "cure" | "calm" | "buff";
  power?: number;
  cures?: string[];
  stress?: number;
  ability?: keyof AbilityScores;
  amount?: number;
  days?: number;
}

export const spellEffect = (s: RegistryEntry): SpellEffect => s["effect"] as SpellEffect;

/** All spells a character has learned (spell ids live in `skills`). */
export const knownSpells = (c: Character): RegistryEntry[] =>
  c.skills.map((id) => registries.get("spells", id)).filter((s): s is RegistryEntry => Boolean(s));

/** Total battle-magic power a character brings to an expedition. */
export const attackSpellPower = (c: Character): number =>
  knownSpells(c).reduce((sum, s) => {
    const fx = spellEffect(s);
    return fx.kind === "attack" ? sum + (fx.power ?? 0) : sum;
  }, 0);

const clamp = (n: number) => Math.max(0, Math.min(100, n));
const addLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

export interface LearnResult { estate: EstateState; character: Character; message: string }

/** Study a tome from the packs: consumes it and teaches its spell. */
export function learnSpell(e: EstateState, c: Character, tomeId: string): LearnResult | string {
  const it = registries.get("items", tomeId);
  const spellId = it?.["teaches"] as string | undefined;
  if (!it || !spellId || !registries.get("spells", spellId)) return "That tome holds no spell.";
  if ((e.inventory[tomeId] ?? 0) < 1) return "No such tome in the packs.";
  if (c.skills.includes(spellId)) return `${c.name} already knows that spell.`;
  const inv = { ...e.inventory, [tomeId]: (e.inventory[tomeId] ?? 0) - 1 };
  if (inv[tomeId] === 0) delete inv[tomeId];
  const spell = registries.get("spells", spellId)!;
  const message = `${c.name} studies the ${it.name} and learns ${spell.name}.`;
  return { estate: addLog({ ...e, inventory: inv }, message), character: { ...c, skills: [...c.skills, spellId] }, message };
}

export interface CastResult { estate: EstateState; caster: Character; target: Character; message: string }

/** Cast a utility spell on a party member. Attack spells are battle-only. */
export function castSpell(e: EstateState, caster: Character, target: Character, spellId: string): CastResult | string {
  const s = registries.get("spells", spellId);
  if (!s || !caster.skills.includes(spellId)) return `${caster.name} doesn't know that spell.`;
  const fx = spellEffect(s);
  if (fx.kind === "attack") return "Attack spells can only be unleashed in battle.";
  const cost = Number(s["energy"]);
  if ((e.energy[caster.id] ?? 0) < cost) return `${caster.name} is too tired to cast.`;

  let t = target;
  if (fx.kind === "cure") {
    const cures = fx.cures ?? [];
    if (!t.statusEffects.some((se) => cures.includes(se.id))) return `${t.name} has nothing this spell can cure.`;
    t = { ...t, statusEffects: t.statusEffects.filter((se) => !cures.includes(se.id)) };
  } else if (fx.kind === "calm") {
    t = { ...t, psyche: { ...t.psyche, stress: clamp(t.psyche.stress + (fx.stress ?? 0)) } };
  } else if (fx.kind === "buff") {
    const id = `spell-${spellId}`;
    t = {
      ...t,
      statusEffects: [
        ...t.statusEffects.filter((se) => se.id !== id),
        { id, name: s.name, daysRemaining: fx.days ?? 1, blocksStrenuous: false, modifiers: { [fx.ability!]: fx.amount ?? 1 } },
      ],
    };
  }

  const message = `${caster.name} casts ${s.name} on ${t.name}.`;
  const estate = addLog({ ...e, energy: { ...e.energy, [caster.id]: (e.energy[caster.id] ?? 0) - cost } }, message);
  return { estate, caster, target: t, message };
}
