import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { ADULT_AGE } from "./family";
import { chooseHeir, resolveDeaths } from "./ageing";

export interface DynastyState {
  designatedHeirId?: string | undefined;
  memorials: { id: string; name: string; age: number; day: number; wasHead: boolean }[];
  successions: { day: number; predecessorId: string; predecessorName: string; heirId: string; heirName: string }[];
}

export function nextHeir(e: EstateState, party: Character[]): Character | undefined {
  const head = party[0];
  if (!head) return undefined;
  return chooseHeir(head, party.slice(1), e.dynasty?.designatedHeirId);
}

export function designateHeir(e: EstateState, party: Character[], id?: string): EstateState | string {
  const candidate = party.find((c) => c.id === id);
  if (id && (!candidate || candidate.id === party[0]?.id || candidate.age < ADULT_AGE)) {
    return "Choose an adult household member other than the head.";
  }
  return {
    ...e,
    dynasty: { memorials: [], successions: [], ...e.dynasty, designatedHeirId: id },
    log: [{ day: e.day, text: candidate ? `${candidate.name} is named heir to the house.` : "The house returns to bloodline succession." }, ...e.log].slice(0, 60),
  };
}

/** Dawn-only death settlement; the surviving household keeps the estate and investments. */
export function settleDynasty(e: EstateState, party: Character[]): { estate: EstateState; party: Character[] } {
  const result = resolveDeaths(party, e.dynasty?.designatedHeirId);
  const ids = new Set(result.party.map((c) => c.id));
  const departed = party.filter((c) => !ids.has(c.id));
  if (!departed.length) return { estate: e, party: result.party };
  const previous = party[0];
  const successor = result.party[0];
  const changedHead = previous && successor && previous.id !== successor.id;
  const inventory = { ...e.inventory };
  for (const c of departed) {
    for (const item of Object.values(c.equipment ?? {})) {
      if (item) inventory[item] = (inventory[item] ?? 0) + 1;
    }
  }
  const dynasty: DynastyState = {
    memorials: [...(e.dynasty?.memorials ?? []), ...departed.map((c) => ({ id: c.id, name: c.name, age: c.age, day: e.day, wasHead: c.id === previous?.id }))],
    successions: [...(e.dynasty?.successions ?? []), ...(changedHead ? [{ day: e.day, predecessorId: previous.id, predecessorName: previous.name, heirId: successor.id, heirName: successor.name }] : [])],
    designatedHeirId: e.dynasty?.designatedHeirId,
  };
  if (!ids.has(dynasty.designatedHeirId ?? "") || dynasty.designatedHeirId === successor?.id) delete dynasty.designatedHeirId;
  return {
    estate: {
      ...e, dynasty, inventory,
      energy: Object.fromEntries(Object.entries(e.energy).filter(([id]) => ids.has(id))),
      assignments: Object.fromEntries(Object.entries(e.assignments ?? {}).filter(([id]) => ids.has(id))),
      log: [...result.notes.map((text) => ({ day: e.day, text })).reverse(), ...e.log].slice(0, 60),
    },
    party: changedHead ? result.party.map((c) => ({ ...c, isPlayer: c.id === successor.id, isCompanion: c.id === successor.id ? false : c.isCompanion })) : result.party,
  };
}