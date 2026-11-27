import type { Character } from "./entities";
import type { EstateState } from "./estate";
import type { BattleUnit, TurnBattle } from "./adventure";
import { registries } from "../registries/registry";
import { bondBetween } from "./social";
import { ADULT_AGE } from "./family";

export interface HomeConversation { day: number; speakerIds: string[]; lines: string[] }
export interface ChatterState { lastHomeDay: number; conversations: HomeConversation[] }
export type BattleSpeech = "taunt" | "rally" | "warning";
export function dialogueLines(context: "home" | "battle", tone: string, seed: number, names: Record<string, string>): string[] {
  const pool = registries.all("chatter").filter((entry) => entry["context"] === context && entry["tone"] === tone);
  const entry = pool[Math.abs(seed) % Math.max(1, pool.length)];
  const lines = entry?.["lines"] as string[] | undefined;
  return (lines ?? []).map((line) => line.replace(/\{(\w+)\}/g, (_, key: string) => names[key] ?? "friend"));
}
/** Ambient dialogue is free and does not grant affinity, rewards or combat effects. */
export function homeChatter(e: EstateState, party: Character[]): EstateState {
  if (e.adventure || e.chatter?.lastHomeDay === e.day || party.length < 2) return e;
  const speaker = party[(e.day - 1) % party.length];
  const listener = party[e.day % party.length];
  if (!speaker || !listener || speaker.id === listener.id) return e;
  const tone = speaker.age < ADULT_AGE ? "child" : speaker.statusEffects.some((s) => s.id === "wounded") ? "wounded"
    : speaker.psyche.stress >= 60 ? "stressed" : (bondBetween(e, speaker.id, listener.id)?.affinity ?? 0) >= 50 ? "trusted" : "ordinary";
  const lines = dialogueLines("home", tone, e.day, { listener: listener.name }).map((line, i) => `${i === 0 ? speaker.name : listener.name}: “${line}”`);
  if (!lines.length) return e;
  return { ...e, chatter: { lastHomeDay: e.day, conversations: [{ day: e.day, speakerIds: [speaker.id, listener.id], lines }, ...(e.chatter?.conversations ?? [])].slice(0, 12) } };
}
export const speechTurnKey = (b: TurnBattle, actor: BattleUnit) => `${b.round}:${b.cursor}:${actor.id}`;
export function battleBanter(b: TurnBattle, actor: BattleUnit, tone: string, target?: BattleUnit): void {
  if (actor.petId) return;
  const lines = dialogueLines("battle", tone, b.round + b.cursor, { target: target?.name ?? "friend" });
  b.log = [...lines.map((line) => `${actor.name}: “${line}”`), ...b.log].slice(0, 25);
}