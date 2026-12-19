/**
 * Childhood upbringing: each child may follow one registry lesson. At every new
 * year from UPBRINGING_MIN_AGE the fee is paid and the lesson's ability grows by
 * one, up to UPBRINGING_MAX_GAIN across the whole childhood. Optional
 * estate.upbringing keeps the choice and gains, so reloads never repeat a year.
 */
import type { AbilityScores, Character } from "./entities";
import type { EstateState } from "./estate";
import { ADULT_AGE, CHILD_STATUS } from "./family";
import { registries, type RegistryEntry } from "../registries/registry";

export interface Upbringing extends RegistryEntry {
  ability: keyof AbilityScores;
  yearlyCost: number;
}
export type UpbringingState = Record<string, { id: string; gained: number }>;

export const UPBRINGING_MIN_AGE = 6;
export const UPBRINGING_MAX_GAIN = 6;

export const upbringings = () => registries.all<Upbringing>("upbringings");
export const isChild = (c: Character) => c.age < ADULT_AGE && c.statusEffects.some((s) => s.id === CHILD_STATUS);

const withLog = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });

/** Choose or clear a child's lessons. Free to change; the fee falls due at the new year. */
export function setUpbringing(e: EstateState, child: Character, id?: string): EstateState | string {
  if (!isChild(child)) return "Only children can be given an upbringing.";
  const gained = e.upbringing?.[child.id]?.gained ?? 0;
  if (!id) {
    const rest = { ...e.upbringing };
    delete rest[child.id];
    return withLog({ ...e, upbringing: rest }, `${child.name} is left to an ordinary childhood.`);
  }
  const lesson = registries.get<Upbringing>("upbringings", id);
  if (!lesson) return "Unknown upbringing.";
  return withLog({ ...e, upbringing: { ...e.upbringing, [child.id]: { id, gained } } }, `${child.name} begins ${lesson.name.toLowerCase()}.`);
}

/**
 * Settles the years that passed between `before` and `after` (the same household
 * before and after yearly ageing). Children who come of age get their final year.
 */
export function advanceUpbringing(e: EstateState, before: Character[], after: Character[]): { estate: EstateState; party: Character[] } {
  if (!e.upbringing || !Object.keys(e.upbringing).length) return { estate: e, party: after };
  let estate = e;
  const records: UpbringingState = { ...e.upbringing };
  const party = after.map((c) => {
    const record = records[c.id];
    const was = before.find((b) => b.id === c.id);
    if (!record || !was || !isChild(was)) return c;
    const lesson = registries.get<Upbringing>("upbringings", record.id);
    let grown = c;
    let gained = record.gained;
    for (let age = was.age + 1; age <= c.age && lesson; age++) {
      if (age < UPBRINGING_MIN_AGE || age > ADULT_AGE || gained >= UPBRINGING_MAX_GAIN) continue;
      if (estate.gold < lesson.yearlyCost) {
        estate = withLog(estate, `The house could not pay for ${c.name}'s ${lesson.name.toLowerCase()} this year.`);
        continue;
      }
      gained += 1;
      grown = { ...grown, abilities: { ...grown.abilities, [lesson.ability]: grown.abilities[lesson.ability] + 1 } };
      estate = withLog({ ...estate, gold: estate.gold - lesson.yearlyCost }, `${c.name}'s ${lesson.name.toLowerCase()} bore fruit: +1 ${lesson.ability}${lesson.yearlyCost ? ` (${lesson.yearlyCost}g)` : ""}.`);
    }
    if (c.age >= ADULT_AGE) delete records[c.id];
    else records[c.id] = { ...record, gained };
    return grown;
  });
  for (const id of Object.keys(records)) if (!after.some((c) => c.id === id)) delete records[id];
  return { estate: { ...estate, upbringing: records }, party };
}
