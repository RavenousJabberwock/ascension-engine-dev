/** Spec §6: daily, save-contained regional conditions; no real-time drift. */
import { titleDiscount } from "./renown";
import { rivalPriceMultiplier } from "./rivals";
import { activeDecree } from "./politics";
import { seasonMultiplier } from "./seasons";
import { weatherMultiplier } from "./weather";
import { registries, type RegistryEntry } from "../registries/registry";
import type { EstateState } from "./estate";

export interface RegionalState {
  conditionId: string;
  /** Inclusive last day affected. */
  untilDay: number;
  lastTickDay: number;
  news: { day: number; conditionId: string; headline: string; text: string }[];
}

export function currentCondition(e: EstateState): RegistryEntry | undefined {
  if (!e.regional || e.day > e.regional.untilDay) return undefined;
  return registries.get("worldEvents", e.regional.conditionId);
}

export function setRegionalCondition(e: EstateState, conditionId: string): EstateState {
  const condition = registries.get("worldEvents", conditionId);
  if (!condition) return e;
  return {
    ...e,
    regional: {
      conditionId,
      untilDay: e.day + Number(condition["days"]) - 1,
      lastTickDay: e.day,
      news: [{ day: e.day, conditionId, headline: condition.name, text: condition.description ?? "" }, ...(e.regional?.news ?? [])].slice(0, 30),
    },
  };
}

/** Called once at dawn, retaining an active condition until its inclusive end. */
export function advanceRegion(e: EstateState, random: () => number = Math.random): EstateState {
  if ((e.regional?.lastTickDay ?? 0) >= e.day) return e;
  if (currentCondition(e) && e.regional) return { ...e, regional: { ...e.regional, lastTickDay: e.day } };
  const choices = registries.all("worldEvents").filter((c) => c.id !== e.regional?.conditionId);
  const next = choices[Math.min(choices.length - 1, Math.max(0, Math.floor(random() * choices.length)))];
  return next ? setRegionalCondition(e, next.id) : e;
}

export function priceMultiplier(e: EstateState | undefined, itemId: string): number {
  if (!e) return 1;
  const item = registries.get("items", itemId);
  const multipliers = currentCondition(e)?.["multipliers"] as Record<string, number> | undefined;
  return (multipliers?.[String(item?.kind)] ?? 1) * seasonMultiplier(e.day, String(item?.kind)) * weatherMultiplier(e, String(item?.kind));
}

export function buyPrice(e: EstateState | undefined, itemId: string): number {
  const base = Number(registries.get("items", itemId)?.["buyPrice"] ?? 0) * priceMultiplier(e, itemId);
  const decree = activeDecree(e);
  const rival = 1 + (rivalPriceMultiplier(e) - 1) * (decree?.rivalMultiplier ?? 1);
  return Math.max(1, Math.round(base * (1 - titleDiscount(e)) * rival * (decree?.marketMultiplier ?? 1)));
}
