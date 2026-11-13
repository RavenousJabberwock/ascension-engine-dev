/**
 * Unique artifacts: rare one-of-a-kind items found after battle victories.
 * Rules live in each item's `artifact` block (items JSON): minimum dungeon clears,
 * minimum day, base chance, optional boss-only and job-only sources.
 * Found ids are recorded on the estate so each artifact appears once per save.
 */
import { registries } from "../registries/registry";
import type { EstateState } from "./estate";

export interface ArtifactRule { minClears: number; minDay: number; chance: number; bossOnly?: boolean; jobs?: string[] }
export type ArtifactSource = { boss?: boolean; jobId?: string };

export const artifactRule = (id: string) => registries.get("items", id)?.["artifact"] as ArtifactRule | undefined;
export const allArtifacts = () => registries.all("items").filter((i) => i["artifact"]);

export function eligibleArtifacts(e: EstateState, src: ArtifactSource): string[] {
  const clears = e.journeyProgress?.cleared.length ?? 0, found = e.artifactsFound ?? [];
  return allArtifacts().filter((i) => {
    const r = i["artifact"] as ArtifactRule;
    if (found.includes(i.id) || clears < r.minClears || e.day < r.minDay) return false;
    if (r.jobs) return Boolean(src.jobId && r.jobs.includes(src.jobId));
    if (src.jobId) return false;
    return !r.bossOnly || Boolean(src.boss);
  }).map((i) => i.id);
}

/** Rolls for one artifact; bosses triple the odds. Returns the estate unchanged when nothing drops. */
export function rollArtifact(e: EstateState, src: ArtifactSource, random: () => number = Math.random): { estate: EstateState; found?: string } {
  for (const id of eligibleArtifacts(e, src)) {
    const r = artifactRule(id)!;
    if (random() < r.chance * (src.boss ? 3 : 1)) {
      const name = registries.get("items", id)?.name ?? id;
      return { found: id, estate: { ...e, artifactsFound: [...(e.artifactsFound ?? []), id], inventory: { ...e.inventory, [id]: (e.inventory[id] ?? 0) + 1 },
        log: [{ day: e.day, text: `Artifact discovered: ${name}!` }, ...e.log].slice(0, 60) } };
    }
  }
  return { estate: e };
}
