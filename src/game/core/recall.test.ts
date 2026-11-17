import { describe, it, expect, beforeAll } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { recallFromAdventure } from "./adventure";
import type { EstateState } from "./estate";
import type { Character } from "./entities";

beforeAll(() => { try { bootstrapRegistries(); } catch { /* already loaded */ } });
const est = (n: number) => ({ day: 3, gold: 0, log: [], inventory: { "recall-nexus": n }, adventure: { siteId: "x", units: [{ characterId: "a" }], battle: { result: "active" } } } as unknown as EstateState);
const ch = { id: "a", name: "A", recallAnchorId: "home", statusEffects: [] } as unknown as Character;

describe("voluntary recall", () => {
  it("works mid-battle, consumes one nexus and strains anchored travellers", () => {
    const r = recallFromAdventure(est(2), [ch], () => 0);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.adventure).toBeUndefined();
    expect(r.estate.inventory["recall-nexus"]).toBe(1);
    expect(r.party[0]?.statusEffects.length).toBe(1);
  });
  it("requires a Recall Nexus", () => { expect(typeof recallFromAdventure(est(0), [ch])).toBe("string"); });
  it("nexus recipe is craftable", () => { expect(registries.get("recipes", "craft-recall-nexus")?.["output"]).toBe("recall-nexus"); });
});
