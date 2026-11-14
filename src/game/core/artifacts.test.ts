import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { eligibleArtifacts, rollArtifact, allArtifacts } from "./artifacts";
import { startJobBattle, battleAction, resolveBattle, currentActor } from "./adventure";
import type { EstateState } from "./estate";

bootstrapRegistries();
const hero = createCharacter({ name: "Brawler" });
const fresh = (): EstateState => ({ ...newEstate([hero.id]), energy: { [hero.id]: 100 } });

describe("artifacts", () => {
  it("has ten unique artifacts that are never sold", () => {
    expect(allArtifacts()).toHaveLength(10);
    expect(allArtifacts().every((i) => !i["sold"])).toBe(true);
  });
  it("boss-only and progress-gated artifacts stay locked early", () => {
    const e = fresh();
    expect(eligibleArtifacts(e, { boss: true })).not.toContain("heart-of-the-first-forge");
    const late = { ...e, day: 40, journeyProgress: { visited: [], cleared: ["a", "b", "c"] } };
    expect(eligibleArtifacts(late, { boss: true })).toContain("heart-of-the-first-forge");
    expect(eligibleArtifacts(late, {})).not.toContain("heart-of-the-first-forge");
  });
  it("job artifacts only come from their own job", () => {
    expect(eligibleArtifacts(fresh(), { jobId: "rat-clearing" })).toEqual(["ratking-scepter"]);
  });
  it("each artifact drops only once", () => {
    const first = rollArtifact(fresh(), { jobId: "rat-clearing" }, () => 0);
    expect(first.found).toBe("ratking-scepter");
    expect(rollArtifact(first.estate, { jobId: "rat-clearing" }, () => 0).found).toBeUndefined();
  });
  it("no drop when luck fails", () => { expect(rollArtifact(fresh(), {}, () => 0.99).found).toBeUndefined(); });
});

describe("turn-based town jobs", () => {
  it("spends energy, fights, and pays at least the top rate on victory", () => {
    let e = startJobBattle(fresh(), hero, "rat-clearing");
    if (typeof e === "string") throw new Error(e);
    expect(e.energy[hero.id]).toBe(65);
    for (let i = 0; i < 60 && e.adventure?.battle?.result === "active"; i++) {
      const b = e.adventure.battle; const foe = b.units.find((u) => u.side === "enemy" && u.hp > 0);
      if (currentActor(b)?.side !== "party") break;
      const n = battleAction(e, { kind: "attack", targetId: foe?.id }, () => 0.5); if (typeof n === "string") throw new Error(n); e = n;
    }
    const r = resolveBattle(e, [hero], () => 0.99);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.adventure).toBeUndefined();
    if (e.adventure?.battle?.result === "victory") expect(r.estate.gold - e.gold).toBeGreaterThanOrEqual(22);
  });
  it("jobs without a fight refuse", () => { expect(typeof startJobBattle(fresh(), hero, "scribe-work")).toBe("string"); });
});
