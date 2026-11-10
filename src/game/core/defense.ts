/**
 * Manor defence (Spec §manor): occasional dawn raids resolved against household
 * strength. Pure; optional `EstateState.defense` keeps old saves loading.
 */
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { petStats } from "./pets";

export interface DefenseState { perfect?: boolean; lastRaidDay?: number; repelled?: number; lost?: number }
export const RAID_GRACE_DAYS = 7;
export const RAID_CHANCE = 0.08;

const RAIDERS = ["bandit gang", "goblin war-band", "starving wolves", "rival house thugs", "grave-robbers"];

export function defenseStrength(e: EstateState, party: Character[]): number {
  const people = party.reduce((s, c) => s + (c.abilities.might + c.abilities.agility) / 2, 0);
  const pets = (e.pets ?? []).reduce((s, p) => s + petStats(p).attack, 0);
  return Math.round(people + pets + 5 * (e.rooms["kennels"] ?? 0));
}
export const raidPower = (day: number, r: number) => Math.round(15 + day / 4 + r * 25);

/** Called at dawn. Rolls for a raid and resolves it immediately. */
export function rollRaid(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } {
  if (e.day <= RAID_GRACE_DAYS || random() >= RAID_CHANCE) return { estate: e, party };
  return resolveRaid(e, party, random);
}

export function resolveRaid(e: EstateState, party: Character[], random: () => number = Math.random): { estate: EstateState; party: Character[] } {
  const d = e.defense ?? {};
  const who = RAIDERS[Math.floor(random() * RAIDERS.length)] ?? "raiders";
  const power = raidPower(e.day, random());
  const won = d.perfect || defenseStrength(e, party) >= power;
  const log = (text: string) => [{ day: e.day, text }, ...e.log].slice(0, 60);
  if (won) {
    const bounty = 10 + Math.floor(random() * 30);
    return { party, estate: { ...e, gold: e.gold + bounty, defense: { ...d, lastRaidDay: e.day, repelled: (d.repelled ?? 0) + 1 },
      log: log(`A ${who} struck the manor at dawn and was driven off${d.perfect ? " (perfect defence)" : ""}. Spoils: ${bounty} gold.`) } };
  }
  const stolen = Math.floor(e.gold * (0.1 + random() * 0.15));
  return {
    party: party.map((c) => ({ ...c, psyche: { ...c.psyche, stress: Math.min(100, c.psyche.stress + 10) } })),
    estate: { ...e, gold: e.gold - stolen, defense: { ...d, lastRaidDay: e.day, lost: (d.lost ?? 0) + 1 },
      log: log(`A ${who} overran the manor at dawn and made off with ${stolen} gold. The household is shaken.`) },
  };
}
