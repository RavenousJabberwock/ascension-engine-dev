/**
 * Daily weather drawn once at dawn, weighted by the current season.
 * The draw is saved on the estate so reloads never reroll the day.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import { seasonFor } from "./seasons";
import type { EstateState } from "./estate";

export interface WeatherState {
  id: string;
  /** The estate day this weather applies to. */
  day: number;
}

export function currentWeather(e: EstateState): RegistryEntry | undefined {
  if (!e.weather || e.weather.day !== e.day) return undefined;
  return registries.get("weather", e.weather.id);
}

/** Called once at dawn; keeps the saved weather for the rest of the day. */
export function advanceWeather(e: EstateState, random: () => number = Math.random): EstateState {
  if ((e.weather?.day ?? 0) >= e.day) return e;
  const all = registries.all("weather");
  if (all.length === 0) return e;
  const season = seasonFor(e.day);
  const weights = all.map((w) => Number((w["weights"] as Record<string, number> | undefined)?.[String(season?.id)] ?? 1));
  const total = weights.reduce((a, b) => a + b, 0);
  if (total <= 0) return e;
  let pick = random() * total;
  let chosen = all[all.length - 1]!;
  for (let i = 0; i < all.length; i++) {
    if (weights[i]! <= 0) continue;
    pick -= weights[i]!;
    if (pick <= 0) {
      chosen = all[i]!;
      break;
    }
  }
  const changed = e.weather?.id !== chosen.id;
  return {
    ...e,
    weather: { id: chosen.id, day: e.day },
    log: changed
      ? [{ day: e.day, text: `The day dawns with ${String(chosen.name).toLowerCase()}. ${chosen.description ?? ""}` }, ...e.log].slice(0, 60)
      : e.log,
  };
}

export function weatherMultiplier(e: EstateState | undefined, kind: string): number {
  if (!e) return 1;
  const m = currentWeather(e)?.["multipliers"] as Record<string, number> | undefined;
  return m?.[kind] ?? 1;
}

/** Extra expedition danger from foul weather. */
export function weatherDanger(e: EstateState | undefined): number {
  if (!e) return 0;
  return Number(currentWeather(e)?.["danger"] ?? 0);
}
