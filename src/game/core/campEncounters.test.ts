import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { makeCamp, startAdventure, useAdventureLandmark, resolveBattle } from "./adventure";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const party = [createCharacter({ name: "Camp tester" })];
const valid = (e: EstateState | string): EstateState => { if (typeof e === "string") throw Error(e); return e; };
function at(siteId: string, tile: string): EstateState {
  const e = valid(startAdventure({ ...newEstate(party.map((c) => c.id)), inventory: { "canvas-tent": 1 } }, party, siteId));
  const grid = registries.get("adventures", siteId)?.["grid"] as string[];
  const y = grid.findIndex((row) => row.includes(tile)), x = grid[y]?.indexOf(tile) ?? -1;
  if (!e.adventure || x < 0) throw Error("Missing test tile");
  return { ...e, adventure: { ...e.adventure, x, y } };
}
describe("campsite encounters", () => {
  it("ordinary wilderness ground has a 25% ambush chance after resting", () => {
    const e = at("old-road", ".");
    expect(valid(makeCamp(e, () => 0.249)).adventure?.battle?.result).toBe("active");
    expect(valid(makeCamp(e, () => 0.25)).adventure?.battle).toBeUndefined();
  });
  it("settlements and landmark tiles never produce campsite battles", () => {
    expect(valid(makeCamp(at("oakhearth", "S"), () => 0)).adventure?.battle).toBeUndefined();
    expect(valid(makeCamp(at("old-road", "B"), () => 0)).adventure?.battle).toBeUndefined();
  });
  it("reload retains the encounter and cannot repeat camping or victory rewards", () => {
    const e = valid(makeCamp(at("old-road", "."), () => 0));
    const loaded = importFromJson(exportToJson(buildSaveFile(initialGameState, party, null, 1, { estate: e }))).estate;
    if (!loaded?.adventure?.battle) throw Error("No saved battle");
    expect(loaded.adventure).toEqual(e.adventure);
    expect(makeCamp(loaded, () => 0)).toBe("Finish your encounter first.");
    const won = { ...loaded, adventure: { ...loaded.adventure, battle: { ...loaded.adventure.battle, result: "victory" as const } } };
    const result = resolveBattle(won, party, () => 0.99);
    if (typeof result === "string") throw Error(result);
    expect(makeCamp(result.estate)).toBe("You have already camped on this journey.");
    expect(resolveBattle(result.estate, party)).toBe("Finish the battle first.");
  });
});
describe("optional foraging", () => {
  const site = registries.all("adventures").find((s) => (s["grid"] as string[]).some((row) => row.includes("R")));
  const gathering = () => { if (!site) throw Error("No forage site"); return at(site.id, "R"); };
  it("normal and skipped gathering pay the same reward", () => {
    const e = gathering();
    expect(valid(useAdventureLandmark(e)).inventory).toEqual(valid(useAdventureLandmark(e, 0)).inventory);
  });
  it("successful challenges add at most two reagents and cannot repeat a claim", () => {
    const e = gathering(), normal = valid(useAdventureLandmark(e)), extra = valid(useAdventureLandmark(e, 25));
    const count = (s: EstateState) => Object.values(s.inventory).reduce((a, n) => a + n, 0);
    expect(count(extra) - count(normal)).toBe(2);
    expect(valid(useAdventureLandmark(e, 100)).inventory).toEqual(extra.inventory);
    expect(useAdventureLandmark(extra, 25)).toBe("This landmark is already spent.");
  });
});