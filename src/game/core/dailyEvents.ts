import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { SEASON_LENGTH, seasonFor } from "./seasons";
import { politicsFor } from "./politics";

export interface EventChoice {
  id: string;
  name: string;
  outcome: string;
  gold?: number;
  items?: Record<string, number>;
  stress?: number;
  morale?: number;
  requiresRoom?: string;
  standing?: Record<string, number>;
  influence?: number;
  unrest?: number;
}
export interface HouseholdEvent extends RegistryEntry {
  kind: "household";
  choices: EventChoice[];
  calendar?: { season: string; day: number };
  requiresTerritory?: string;
}

export const householdEvents = () => registries.all<HouseholdEvent>("events").filter((e) => e.kind === "household" && Array.isArray(e.choices));
export const eventEligible = (estate: EstateState, event: HouseholdEvent) =>
  !event.requiresTerritory || Boolean(estate.governance?.holdings[event.requiresTerritory]);

export function festivalToday(day: number): HouseholdEvent | undefined {
  const seasonDay = (Math.max(1, day) - 1) % SEASON_LENGTH + 1;
  return householdEvents().find((e) => e.calendar && e.calendar.season === seasonFor(day)?.id && e.calendar.day === seasonDay);
}

export function nextFestival(day: number): { event: HouseholdEvent; day: number } | undefined {
  for (let offset = 0; offset < SEASON_LENGTH * 4; offset++) {
    const event = festivalToday(day + offset);
    if (event) return { event, day: day + offset };
  }
  return undefined;
}

/** One visitor per dawn; unresolved visitors depart when the day ends. */
export function drawDailyEvent(estate: EstateState, random = Math.random): EstateState {
  if (estate.pendingEvent?.day === estate.day) return estate;
  const festival = festivalToday(estate.day);
  const candidates = householdEvents().filter((e) => !e.calendar && e.id !== estate.lastEventId && eventEligible(estate, e));
  const event = festival && estate.festivalClaims?.[festival.id] !== estate.day
    ? festival
    : candidates[Math.min(candidates.length - 1, Math.max(0, Math.floor(random() * candidates.length)))];
  if (!event) return estate;
  const old = estate.pendingEvent ? registries.get("events", estate.pendingEvent.id) : undefined;
  const log = old ? [{ day: estate.day - 1, text: `${old.name}: the opportunity passed without an answer.` }, ...estate.log].slice(0, 60) : estate.log;
  return { ...estate, pendingEvent: { id: event.id, day: estate.day }, lastEventId: event.id, log };
}

export function eventChoiceMissing(estate: EstateState, choice: EventChoice): string[] {
  const missing: string[] = [];
  if (estate.gold + (choice.gold ?? 0) < 0) missing.push(`Needs ${-(choice.gold ?? 0)}g`);
  if (choice.requiresRoom && !(estate.rooms[choice.requiresRoom] ?? 0)) missing.push(`Needs ${registries.get("rooms", choice.requiresRoom)?.name ?? choice.requiresRoom}`);
  for (const [id, count] of Object.entries(choice.items ?? {})) {
    if (count < 0 && (estate.inventory[id] ?? 0) < -count) missing.push(`Needs ${-count}× ${registries.get("items", id)?.name ?? id}`);
  }
  return missing;
}

export function resolveDailyEvent(estate: EstateState, party: Character[], choiceId: string): { estate: EstateState; party: Character[]; message: string } | string {
  const pending = estate.pendingEvent;
  if (!pending || pending.day !== estate.day) return "No visitor is awaiting an answer.";
  const event = householdEvents().find((e) => e.id === pending.id);
  const choice = event?.choices.find((c) => c.id === choiceId);
  if (!event || !choice) return "That choice is unavailable.";
  if (!eventEligible(estate, event)) return "Your house no longer holds the land for this petition.";
  if (event.calendar && (festivalToday(estate.day)?.id !== event.id || estate.festivalClaims?.[event.id] === estate.day)) return "That festival is not awaiting a choice today.";
  const missing = eventChoiceMissing(estate, choice);
  if (missing.length) return missing.join(" · ");
  const inventory = { ...estate.inventory };
  for (const [id, n] of Object.entries(choice.items ?? {})) {
    inventory[id] = (inventory[id] ?? 0) + n;
    if (inventory[id] === 0) delete inventory[id];
  }
  const clamp = (n: number) => Math.max(0, Math.min(100, n));
  let governed = estate;
  if (choice.standing || choice.influence) {
    const p = politicsFor(estate), factions = { ...p.factions };
    for (const [id, change] of Object.entries(choice.standing ?? {})) {
      if (!registries.get("factions", id)) continue;
      const rec = factions[id] ?? { standing: 0 };
      factions[id] = { ...rec, standing: Math.max(-100, Math.min(100, rec.standing + change)) };
    }
    governed = { ...governed, politics: { ...p, factions, influence: Math.max(0, p.influence + (choice.influence ?? 0)) } };
  }
  const territoryId = event.requiresTerritory, governance = estate.governance;
  const holding = territoryId ? governance?.holdings[territoryId] : undefined;
  if (territoryId && governance && holding && choice.unrest) {
    governed = { ...governed, governance: { ...governance, holdings: { ...governance.holdings, [territoryId]: { ...holding, unrest: clamp(holding.unrest + choice.unrest) } } } };
  }
  return {
    estate: { ...governed, pendingEvent: null, ...(event.calendar ? { festivalClaims: { ...estate.festivalClaims, [event.id]: estate.day } } : {}), inventory, gold: estate.gold + (choice.gold ?? 0), log: [{ day: estate.day, text: `${event.name}: ${choice.outcome}` }, ...estate.log].slice(0, 60) },
    party: party.map((c) => ({ ...c, psyche: { ...c.psyche, stress: clamp(c.psyche.stress + (choice.stress ?? 0)), morale: clamp(c.psyche.morale + (choice.morale ?? 0)) } })),
    message: choice.outcome,
  };
}