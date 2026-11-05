/** Seasonal calendar derived from the estate day; no save fields needed. */
import { registries, type RegistryEntry } from "../registries/registry";

export const SEASON_LENGTH = 90;

export function seasonFor(day: number): RegistryEntry | undefined {
  const all = registries.all("seasons");
  if (all.length === 0) return undefined;
  return all[Math.floor(Math.max(0, day - 1) / SEASON_LENGTH) % all.length];
}

export function seasonYear(day: number): number {
  const n = Math.max(1, registries.all("seasons").length);
  return Math.floor(Math.max(0, day - 1) / (SEASON_LENGTH * n)) + 1;
}

export function daysLeftInSeason(day: number): number {
  return SEASON_LENGTH - (Math.max(0, day - 1) % SEASON_LENGTH);
}

export function seasonMultiplier(day: number, kind: string): number {
  const m = seasonFor(day)?.["multipliers"] as Record<string, number> | undefined;
  return m?.[kind] ?? 1;
}
