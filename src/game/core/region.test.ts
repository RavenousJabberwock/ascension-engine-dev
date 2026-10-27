import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { startingRegion, recordOuting } from "./region";
import { exportToJson, importFromJson, buildSaveFile } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
describe("starting region", () => {
  it("supports old null worlds and includes old and new destinations", () => {
    const world = startingRegion(null);
    expect(Object.values(world.nodes).filter((n) => n.isHostile).map((n) => n.encounterTableId).sort())
      .toEqual(["bandit-camp", "goblin-warren", "old-road", "ruined-keep", "sewers", "sunken-crypt", "whispering-wood"]);
    expect(["riverford", "oakhearth", "stonebridge"].every((id) => world.nodes[id]?.kind === "town")).toBe(true);
    expect(world.nodes["manor"]?.isHostile).toBe(false);
  });
  it("counts victories separately from outings and restores them through JSON saves", () => {
    const world = recordOuting(recordOuting(null, "sewers", 1, true), "sewers", 2, false);
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, [], world, 2)));
    expect(saved.world?.expeditionVisits?.["sewers"]).toEqual({ outings: 2, victories: 1, lastDay: 2 });
  });
});