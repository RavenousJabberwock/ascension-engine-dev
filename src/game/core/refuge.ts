import type { EstateState } from "./estate";
import { registries, type RegistryEntry } from "../registries/registry";

export interface RefugeState { discovered: string[]; claimed: string[] }
export function refugeKnown(e: EstateState | undefined, site: RegistryEntry): boolean {
  return site["hidden"] !== true || Boolean(e?.refuge?.discovered.includes(site.id));
}
/** Exploration, not atlas browsing, reveals the sanctuary. No random roll to reroll. */
export function discoverRefuge(e: EstateState): EstateState {
  const s = e.adventure; if (!s || s.battle) return e;
  const found = registries.all("adventures").find((site) => {
    const d = site["discovery"] as { siteId: string; x: number; y: number } | undefined;
    return d?.siteId === s.siteId && d.x === s.x && d.y === s.y && !refugeKnown(e, site);
  });
  if (!found) return e;
  const text = `Beyond the rocks you find a sheltered trail to ${found.name}. Its location is now marked on your atlas.`;
  return { ...e, refuge: { discovered: [...(e.refuge?.discovered ?? []), found.id], claimed: e.refuge?.claimed ?? [] }, adventure: { ...s, messages: [text, ...s.messages].slice(0, 12) }, log: [{ day: e.day, text }, ...e.log].slice(0, 60) };
}
export function atRefuge(e: EstateState): boolean {
  const s = e.adventure;
  return Boolean(s && !s.battle && registries.get("adventures", s.siteId)?.["hidden"] === true && e.refuge?.discovered.includes(s.siteId));
}
export function claimRefuge(e: EstateState): EstateState | string {
  const s = e.adventure; if (!s || !atRefuge(e)) return "You must reach the sanctuary first.";
  if (e.refuge?.claimed.includes(s.siteId)) return "This sanctuary is already yours.";
  const text = "You rekindle the sanctuary wards and claim a safe haven. No raiders can reach you here.";
  return { ...e, refuge: { discovered: e.refuge?.discovered ?? [], claimed: [...(e.refuge?.claimed ?? []), s.siteId] }, adventure: { ...s, messages: [text, ...s.messages].slice(0, 12) } };
}
export function restAtRefuge(e: EstateState): EstateState | string {
  const s = e.adventure;
  if (!s || !atRefuge(e) || !e.refuge?.claimed.includes(s.siteId)) return "Reach and claim this sanctuary before resting.";
  const energy = { ...e.energy };
  for (const u of s.units) if (u.characterId) energy[u.characterId] = 100;
  return { ...e, energy, adventure: { ...s, units: s.units.map((u) => ({ ...u, hp: u.maxHp, mp: u.maxMp })), messages: ["You rest behind the wards. Health, magic and travelling energy restored; the sanctuary remains peaceful.", ...s.messages].slice(0, 12) } };
}