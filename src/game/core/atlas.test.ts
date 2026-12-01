import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { atlasDestinations } from "./atlas";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { startAdventure, moveAdventure, useAdventureLandmark, tameWildPet } from "./adventure";
import { addPet } from "./pets";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const party = [createCharacter({ name: "Explorer" })];
const valid = (e: EstateState | string): EstateState => { if (typeof e === "string") throw Error(e); return e; };
function walk(e: EstateState, tile: string) {
  const s = e.adventure; if (!s) throw Error("No adventure");
  const grid = registries.get("adventures", s.siteId)?.["grid"] as string[];
  const queue = [{ x: s.x, y: s.y, path: [] as number[][] }], seen = new Set<string>();
  while (queue.length) {
    const p = queue.shift(); if (!p) break;
    if (seen.has(`${p.x},${p.y}`)) continue;
    seen.add(`${p.x},${p.y}`);
    if (grid[p.y]?.[p.x] === tile) { for (const [dx = 0, dy = 0] of p.path) e = valid(moveAdventure(e, dx, dy)); return e; }
    for (const [dx = 0, dy = 0] of [[1,0],[-1,0],[0,1],[0,-1]]) {
      const t = grid[p.y+dy]?.[p.x+dx];
      if (t && t !== "#" && t !== "E" && t !== "B") queue.push({ x:p.x+dx,y:p.y+dy,path:[...p.path,[dx,dy]] });
    }
  }
  throw Error(`Cannot reach ${tile}`);
}
describe("expanded world", () => {
  it("provides diverse biomes with all four playable destination types and valid content references", () => {
    expect(registries.all("biomes").map((b) => b.id)).toEqual(expect.arrayContaining(["desert", "alpine", "coast", "wetland", "volcanic", "prairie", "underground", "verdant"]));
    for (const biome of registries.all("biomes").filter((b) => b.id !== "marches")) {
      expect(atlasDestinations(biome.id).filter((s) => !s["continent"]).map((s) => s["kind"])).toEqual(["settlement","wilderness","camp","dungeon"]);
      for (const site of atlasDestinations(biome.id)) {
        expect(typeof startAdventure(({ ...newEstate(party.map((c) => c.id)), travel: { regionId: String(site["continent"] ?? "mainland"), visited: [], history: [] } }), party, site.id)).toBe("object");
        for (const id of (site["enemies"] as string[])) expect(registries.get("enemies", id)).toBeDefined();
        for (const id of Object.keys(site["forage"] as Record<string, number>)) expect(registries.get("items", id)).toBeDefined();
        expect(registries.get("pets", String(site["pet"]))).toBeDefined();
      }
    }
  });
  it("combines biome, type, and search filters", () => {
    expect(atlasDestinations("desert","dungeon","Sun Temple").map((s) => s.id)).toEqual(["desert-dungeon"]);
    expect(atlasDestinations("alpine","all","Pearl")).toHaveLength(0);
  });
  it("gathers local reagents once and keeps spent landmarks through save reload", () => {
    const base = newEstate(party.map((c) => c.id));
    const e = walk(valid(startAdventure(base, party, "desert-settlement")), "R");
    const gathered = valid(useAdventureLandmark(e));
    expect(gathered.inventory["wild-herbs"]).toBe((base.inventory["wild-herbs"] ?? 0) + 2);
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, party, null, 1, { estate: gathered })));
    expect(saved.estate).toBeDefined();
    if (!saved.estate) throw Error("missing estate");
    expect(useAdventureLandmark(saved.estate)).toBe("This landmark is already spent.");
  });
  it("shrines restore eight HP and six MP without reviving fallen travellers", () => {
    let e = walk(valid(startAdventure(newEstate(party.map((c) => c.id)), party, "alpine-settlement")), "H");
    if (!e.adventure) throw Error("missing session");
    const unit = e.adventure.units[0]; if (!unit) throw Error("missing unit");
    e = { ...e, adventure: { ...e.adventure, units: [{ ...unit, hp:1,mp:0 },{ ...unit,id:"fallen",hp:0,mp:0 }] } };
    const blessed = valid(useAdventureLandmark(e));
    expect(blessed.adventure?.units[0]?.hp).toBe(9);
    expect(blessed.adventure?.units[0]?.mp).toBe(6);
    expect(blessed.adventure?.units[1]?.hp).toBe(0);
    expect(useAdventureLandmark(blessed)).toBe("This landmark is already spent.");
  });
  it("befriends a frontier pet with bread rather than selecting it as a starter", () => {
    const base = newEstate(party.map((c) => c.id));
    expect(addPet(base,"frostlynx",true)).toBe("This creature must be befriended in the wild.");
    // A cleared encounter lets the test focus on the taming rule, not combat randomness.
    let e = valid(startAdventure(base,party,"alpine-wilderness"));
    const s = e.adventure; if (!s) throw Error("missing session");
    const grid = registries.get("adventures",s.siteId)?.["grid"] as string[];
    const y = grid.findIndex((r) => r.includes("P")), x = grid[y]?.indexOf("P") ?? -1;
    e = { ...e,adventure:{ ...s,x,y } };
    const tamed = valid(tameWildPet(e));
    expect(tamed.pets?.[0]?.speciesId).toBe("frostlynx");
    expect(tamed.inventory["bread-loaf"]).toBe(2);
  });
});