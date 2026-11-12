/**
 * Manor defence (Spec §manor): occasional dawn raids resolved against household
 * strength. Pure; optional `EstateState.defense` keeps old saves loading.
 */
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { petStats } from "./pets";

export interface PendingRaid { who: string; power: number; day: number; foes: string[] }
export interface DefenseState { perfect?: boolean; lastRaidDay?: number; repelled?: number; lost?: number; pending?: PendingRaid | undefined }
export const RAID_GRACE_DAYS = 7;
export const RAID_CHANCE = 0.08;

/** Each raiding band names the enemy registry entries that appear in a turn-based defence. */
const RAIDER_BANDS: Record<string, string[]> = {
  "bandit gang": ["bandit", "cutpurse", "bandit-captain"], "goblin war-band": ["goblin", "kobold", "hobgoblin"],
  "starving wolves": ["wolf", "wolf", "frost-wolf"], "rival house thugs": ["cutpurse", "bandit", "orc-warrior"], "grave-robbers": ["skeleton", "cutpurse", "crypt-warden"],
};
const RAIDERS = Object.keys(RAIDER_BANDS);

/** Foe count grows with raid power: 2 at first, up to 4 late in the game. */
export function raidFoes(who: string, power: number): string[] {
  const band = RAIDER_BANDS[who] ?? ["bandit"], count = Math.min(4, 2 + (power > 40 ? 1 : 0) + (power > 70 ? 1 : 0));
  return Array.from({ length: count }, (_, i) => band[Math.min(band.length - 1, i === count - 1 && power > 40 ? band.length - 1 : i % 2)]!);
}

export function defenseStrength(e: EstateState, party: Character[]): number {
  const people = party.reduce((s, c) => s + (c.abilities.might + c.abilities.agility) / 2, 0);
  const pets = (e.pets ?? []).reduce((s, p) => s + petStats(p).attack, 0);
  return Math.round(people + pets + 5 * (e.rooms["kennels"] ?? 0));
}
export const raidPower = (day: number, r: number) => Math.round(15 + day / 4 + r * 25);

/**
 * Called at dawn. Perfect defence repels at once; otherwise raiders wait at the
 * gates so the player can fight turn by turn or let the household hold.
 */
export function rollRaid(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } {
  if (e.day <= RAID_GRACE_DAYS || random() >= RAID_CHANCE) return { estate: e, party };
  if (e.defense?.perfect) return resolveRaid(e, party, random);
  const who = RAIDERS[Math.floor(random() * RAIDERS.length)] ?? "bandit gang", power = raidPower(e.day, random());
  const pending: PendingRaid = { who, power, day: e.day, foes: raidFoes(who, power) };
  return { party, estate: { ...e, defense: { ...e.defense, pending }, log: [{ day: e.day, text: `A ${who} gathers at the manor gates!` }, ...e.log].slice(0, 60) } };
}

/** Repel bounty and loss amounts shared by automatic and turn-based defence. */
export function raidOutcome(e: EstateState, party: Character[], won: boolean, who: string, random: () => number = Math.random, note = ""): { estate: EstateState; party: Character[] } {
  const d = { ...(e.defense ?? {}), pending: undefined };
  const log = (text: string) => [{ day: e.day, text }, ...e.log].slice(0, 60);
  if (won) {
    const bounty = 10 + Math.floor(random() * 30);
    return { party, estate: { ...e, gold: e.gold + bounty, defense: { ...d, lastRaidDay: e.day, repelled: (d.repelled ?? 0) + 1 },
      log: log(`A ${who} struck the manor and was driven off${note}. Spoils: ${bounty} gold.`) } };
  }
  const stolen = Math.floor(e.gold * (0.1 + random() * 0.15));
  return {
    party: party.map((c) => ({ ...c, psyche: { ...c.psyche, stress: Math.min(100, c.psyche.stress + 10) } })),
    estate: { ...e, gold: e.gold - stolen, defense: { ...d, lastRaidDay: e.day, lost: (d.lost ?? 0) + 1 },
      log: log(`A ${who} overran the manor and made off with ${stolen} gold. The household is shaken.`) },
  };
}

/** Auto-resolves a raid (a pending one if present) against household strength. */
export function resolveRaid(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } {
  const d = e.defense ?? {};
  const who = d.pending?.who ?? RAIDERS[Math.floor(random() * RAIDERS.length)] ?? "raiders";
  const power = d.pending?.power ?? raidPower(e.day, random());
  const won = d.perfect || defenseStrength(e, party) >= power;
  return raidOutcome(e, party, Boolean(won), who, random, d.perfect ? " (perfect defence)" : "");
}
