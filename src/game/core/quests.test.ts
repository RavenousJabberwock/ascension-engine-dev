import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { acceptQuest, claimQuest, objectiveProgress, type Quest } from "./quests";
import { startAdventure, leaveAdventure, resolveBattle } from "./adventure";
import { addPet } from "./pets";
bootstrapRegistries();
const estate = (r: EstateState | string): EstateState => { if (typeof r === "string") throw new Error(r); return r; };
describe("quest journal", () => {
  it("accepts once, preserving old saves and requiring claimed prerequisites", () => {
    const e = newEstate([]), accepted = estate(acceptQuest(e, "first-steps"));
    expect(accepted.quests?.["first-steps"]).toEqual({ acceptedDay: 1 });
    expect(e.quests).toBeUndefined();
    expect(typeof acceptQuest(accepted, "first-steps")).toBe("string");
    expect(typeof acceptQuest(e, "regional-survey")).toBe("string");
    expect(typeof claimQuest(e, "first-steps")).toBe("string");
  });
  it("records visits on travel and preserves unique history after leaving and reload", () => {
    const c = createCharacter({ name: "Traveller" });
    const e = estate(acceptQuest(newEstate([c.id]), "first-steps"));
    const travel = estate(startAdventure(e, [c], "riverford"));
    expect(typeof claimQuest(travel, "first-steps")).toBe("string");
    const returned = JSON.parse(JSON.stringify(estate(leaveAdventure(travel)))) as EstateState;
    expect(returned.journeyProgress?.visited).toEqual(["riverford"]);
    const claimed = estate(claimQuest(returned, "first-steps"));
    expect(claimed.gold).toBe(55);
    expect(claimed.inventory["minor-healing-draught"]).toBe(2);
    expect(typeof claimQuest(JSON.parse(JSON.stringify(claimed)), "first-steps")).toBe("string");
    expect(typeof acceptQuest(claimed, "regional-survey")).toBe("object");
    const again = estate(startAdventure(claimed, [c], "riverford"));
    expect(objectiveProgress(again, { kind: "visits", count: 5 })).toBe(1);
  });
  it("consumes deliveries only on claim, and refuses incomplete deliveries", () => {
    const e = estate(acceptQuest(newEstate([]), "herbal-delivery"));
    expect(typeof claimQuest({ ...e, inventory: { "wild-herbs": 3 } }, "herbal-delivery")).toBe("string");
    const supplied = { ...e, inventory: { "wild-herbs": 5 } };
    const claimed = estate(claimQuest(supplied, "herbal-delivery"));
    expect(claimed.inventory["wild-herbs"]).toBe(1);
    expect(claimed.inventory["minor-healing-draught"]).toBe(2);
    expect(claimed.gold).toBe(65);
    expect(supplied.inventory["wild-herbs"]).toBe(5);
  });
  it("records leader clears on victory, not ordinary fights or retreat", () => {
    const c = createCharacter({ name: "Hero" });
    const e = estate(startAdventure(newEstate([c.id]), [c], "sewers"));
    const s = e.adventure; if (!s) throw new Error("No adventure");
    const grid = registries.get("adventures", "sewers")?.["grid"] as string[];
    const y = grid.findIndex((row) => row.includes("B")), x = grid[y]?.indexOf("B") ?? -1;
    const r = resolveBattle({ ...e, adventure: { ...s, x, y, battle: { units: s.units, order: s.units.map((u) => u.id), cursor: 0, round: 1, result: "victory", log: [], tile: `${x},${y}` } } }, [c]);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.journeyProgress?.cleared).toEqual(["sewers"]);
    expect(objectiveProgress(estate(leaveAdventure(r.estate)), { kind: "clear", target: "sewers", count: 1 })).toBe(1);
    expect(e.journeyProgress?.cleared).toEqual([]);
  });
  it("counts biome and species diversity rather than duplicate destinations or pets", () => {
    let e = newEstate([]);
    e = estate(addPet(e, "emberfox")); e = estate(addPet(e, "emberfox"));
    expect(objectiveProgress(e, { kind: "pets", count: 1 })).toBe(2);
    expect(objectiveProgress(e, { kind: "species", count: 3 })).toBe(1);
    expect(objectiveProgress({ ...e, journeyProgress: { visited: ["riverford", "sewers", "unknown"], cleared: [] } }, { kind: "biomes", count: 4 })).toBe(1);
  });
  it("keeps every quest reference valid", () => {
    for (const q of registries.all<Quest>("quests")) {
      for (const o of q.objectives) if (o.target) expect(registries.get(o.kind === "item" ? "items" : "adventures", o.target)).toBeDefined();
      for (const id of q.requires ?? []) expect(registries.get("quests", id)).toBeDefined();
      for (const id of Object.keys(q.reward.items ?? {})) expect(registries.get("items", id)).toBeDefined();
    }
  });
});