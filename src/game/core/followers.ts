/**
 * Created followers (Spec §3): golems, familiars, summons, undead, constructs,
 * walking plants and living spells are built in the laboratory from the
 * followers JSON registry. Created followers are utterly loyal and join the
 * household like recruits — they need a spare bed.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import { createCharacter, type AbilityScores, type Character } from "./entities";
import type { EstateState } from "./estate";
import { partyCapacity } from "./recruitment";

const NAMES: Record<string, string[]> = {
  golem: ["Bulwark", "Maul", "Titan", "Rampart"],
  familiar: ["Snik", "Pip", "Cinder", "Mischief"],
  necromancy: ["Marrow", "Grime", "Hollow", "Wretch"],
  construct: ["Cogsworth", "Ticktock", "Brass", "Piston"],
  plant: ["Briar", "Rootgnash", "Thorn", "Mossback"],
  summon: ["Ember", "Zephyr", "Undine", "Terra"],
  "living-spell": ["Arc", "Glimmer", "Pulse", "Sigil"],
};

const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)]!;

/** Reagent ids the estate is short of for this creation. */
export function followerMissing(e: EstateState, f: RegistryEntry): string[] {
  const reagents = f["reagents"] as Record<string, number>;
  return Object.entries(reagents).filter(([id, n]) => (e.inventory[id] ?? 0) < n).map(([id]) => id);
}

export interface FollowerResult { estate: EstateState; character: Character; message: string }

/** Shape a follower in the laboratory. Costs gold, reagents and the maker's energy. */
export function createFollower(e: EstateState, maker: Character, f: RegistryEntry, partySize: number): FollowerResult | string {
  const lab = e.rooms["laboratory"] ?? 0;
  if (lab < Number(f["labLevel"])) return `Needs a level ${String(f["labLevel"])} laboratory.`;
  if (partySize >= partyCapacity(e)) return "No spare beds — build or upgrade the guest room.";
  if (e.gold < Number(f["gold"])) return "Not enough gold.";
  const cost = Number(f["energy"]);
  if ((e.energy[maker.id] ?? 0) < cost) return `${maker.name} is too tired.`;
  const missing = followerMissing(e, f);
  if (missing.length) return `Missing: ${missing.map((id) => registries.get("items", id)?.name ?? id).join(", ")}.`;

  const inv = { ...e.inventory };
  for (const [id, n] of Object.entries(f["reagents"] as Record<string, number>)) {
    inv[id] = (inv[id] ?? 0) - n;
    if (inv[id]! <= 0) delete inv[id];
  }

  const kind = String(f["kind"]);
  const species = String(f["species"]);
  const race = registries.get("races", species);
  const c = createCharacter({
    name: pick(NAMES[kind] ?? ["Servant"]),
    species,
    gender: "none",
    age: 0,
    maxLifespan: Number(race?.baseLifespan ?? 9999),
    abilities: f["abilities"] as AbilityScores,
    biography: `${f.name} — shaped in your laboratory on day ${e.day}.`,
    psyche: { personalityTraits: [], alignment: "neutral", morality: "pragmatic", loyalty: 100, obedience: 100, stress: 0, morale: 100 },
  });

  const message = `${maker.name} completes the ritual — ${c.name} the ${race?.name ?? f.name} rises to serve.`;
  return {
    estate: {
      ...e,
      gold: e.gold - Number(f["gold"]),
      inventory: inv,
      energy: { ...e.energy, [maker.id]: (e.energy[maker.id] ?? 0) - cost, [c.id]: 100 },
      log: [{ day: e.day, text: message }, ...e.log].slice(0, 60),
    },
    character: c,
    message,
  };
}
