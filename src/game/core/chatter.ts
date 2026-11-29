import type { Character } from "./entities";
import type { EstateState } from "./estate";
import type { BattleUnit, TurnBattle } from "./adventure";
import { registries } from "../registries/registry";
import { bondBetween } from "./social";
import { ADULT_AGE } from "./family";
import { travelFor, HOME_REGION } from "./travel";

export interface HomeConversation { day: number; speakerIds: string[]; lines: string[]; dialogueId?: string; topic?: string }
export interface ChatterState { lastHomeDay: number; conversations: HomeConversation[] }
export type HomeTopic = "daily" | "travel" | "family" | "crafting";
function hash(text: string): number { return [...text].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 0); }
export type BattleSpeech = "taunt" | "rally" | "warning";
export function dialogueLines(context: "home" | "battle", tone: string, seed: number, names: Record<string, string>): string[] {
  const pool = registries.all("chatter").filter((entry) => entry["context"] === context && entry["tone"] === tone);
  const entry = pool[Math.abs(seed) % Math.max(1, pool.length)];
  const lines = entry?.["lines"] as string[] | undefined;
  return (lines ?? []).map((line) => line.replace(/\{(\w+)\}/g, (_, key: string) => names[key] ?? "friend"));
}
/** Ambient dialogue is free and does not grant affinity, rewards or combat effects. */
export function homeChatter(e: EstateState, party: Character[], topic: HomeTopic = "daily"): EstateState {
  if (e.adventure || e.chatter?.lastHomeDay === e.day || party.length < 2) return e;
  const speaker = party[(e.day - 1) % party.length];
  const listener = party[e.day % party.length];
  if (!speaker || !listener || speaker.id === listener.id) return e;
  const travel = travelFor(e);
  const tone = topic !== "daily" ? topic : travel.voyage ? "voyage" : travel.regionId !== HOME_REGION ? "away"
    : speaker.age < ADULT_AGE ? "child" : speaker.statusEffects.some((s) => s.id === "wounded") ? "wounded"
    : speaker.psyche.stress >= 60 ? "stressed" : (bondBetween(e, speaker.id, listener.id)?.affinity ?? 0) >= 50 ? "trusted"
    : speaker.kinship.spouseIds.includes(listener.id) ? "spouses" : speaker.psyche.alignment === "chaotic" ? "mischief" : "ordinary";
  const pool = registries.all("chatter").filter((entry) => entry["context"] === "home" && entry["tone"] === tone);
  const last = e.chatter?.conversations[0]?.dialogueId;
  const choices = pool.length > 1 ? pool.filter((entry) => entry.id !== last) : pool;
  const entry = choices[hash(`${e.day}:${speaker.id}:${topic}`) % Math.max(1, choices.length)];
  const names: Record<string, string> = { listener: listener.name, speaker: speaker.name, region: registries.get("travelRegions", travel.voyage?.to ?? travel.regionId)?.name ?? "the horizon" };
  const lines = ((entry?.["lines"] as string[] | undefined) ?? []).map((line, i) => `${i % 2 === 0 ? speaker.name : listener.name}: “${line.replace(/\{(\w+)\}/g, (_, key: string) => names[key] ?? "friend")}”`);
  if (!lines.length) return e;
  return { ...e, chatter: { lastHomeDay: e.day, conversations: [{ day: e.day, speakerIds: [speaker.id, listener.id], lines, ...(entry ? { dialogueId: entry.id } : {}), topic: tone }, ...(e.chatter?.conversations ?? [])].slice(0, 12) } };
}
export const speechTurnKey = (b: TurnBattle, actor: BattleUnit) => `${b.round}:${b.cursor}:${actor.id}`;
export function battleBanter(b: TurnBattle, actor: BattleUnit, tone: string, target?: BattleUnit): void {
  const contextual = actor.petId ? "pet" : tone === "enemy" && actor.morale < 25 ? "desperate" : tone;
  const lines = dialogueLines("battle", contextual, hash(`${actor.id}:${b.round}:${b.cursor}:${b.log.length}`), { target: target?.name ?? "friend" });
  b.log = [...lines.map((line) => `${actor.name}: “${line}”`), ...b.log].slice(0, 25);
}