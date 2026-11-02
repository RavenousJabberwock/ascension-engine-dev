import { afterEach, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { discoverFrontier, frontierGrid, generateCharter, hireFrontierNpc, restoreFrontier } from "./frontier";
import { newEstate, type EstateState } from "./estate";
import { createCharacter } from "./entities";
import { acceptQuest, claimQuest } from "./quests";
import { leaveAdventure, moveAdventure, startAdventure } from "./adventure";
import { equip, gearBonus } from "./equipment";
bootstrapRegistries();
const estate = (e: EstateState | string) => { if (typeof e === "string") throw new Error(e); return e; };
afterEach(() => restoreFrontier(null));
describe("procedural frontiers", () => {
  it("reproduces NPCs, equipment, quests and dungeons from a seed, with distinct charters", () => {
    const a = generateCharter("world", 0);
    expect(generateCharter("world", 0)).toEqual(a);
    expect(generateCharter("world", 1)).not.toEqual(a);
    expect(a.sites).toHaveLength(4); expect(a.npcs).toHaveLength(3); expect(a.items).toHaveLength(4); expect(a.quests).toHaveLength(3);
    for (const n of a.npcs) { expect(n.character.traitIds).toHaveLength(1); expect(registries.get("races", n.character.species)).toBeDefined(); }
  });
  it("carves connected maps with reachable entrances, leaders, chests and services", () => {
    for (let i = 0; i < 40; i++) for (const settlement of [true, false]) {
      const grid = frontierGrid(`map-${i}`, settlement), y = grid.findIndex((r) => r.includes("S")), x = grid[y]?.indexOf("S") ?? -1;
      expect(x).toBeGreaterThanOrEqual(0);
      const seen = new Set<string>(), queue = [[x, y]];
      for (let n = 0; n < queue.length; n++) { const p = queue[n]; if (!p) continue; const [px = 0, py = 0] = p, key = `${px},${py}`;
        if (seen.has(key) || !grid[py]?.[px] || grid[py]?.[px] === "#") continue;
        seen.add(key); queue.push([px + 1, py], [px - 1, py], [px, py + 1], [px, py - 1]);
      }
      expect(seen.size).toBe(grid.join("").split("").filter((t) => t !== "#").length);
      for (const tile of settlement ? ["I", "M", "J", "T"] : ["B", "C", "R", "P"]) expect(grid.join("")).toContain(tile);
    }
  });
  it("restores only generated definitions and removes another world's entries", () => {
    const e = estate(discoverFrontier(newEstate([]), "original")); restoreFrontier(e);
    const a = generateCharter("original", 0), id = a.items[0]?.id ?? "";
    expect(registries.get("items", id)).toEqual(a.items[0]);
    restoreFrontier(null); expect(registries.get("items", id)).toBeUndefined();
    restoreFrontier(JSON.parse(JSON.stringify(e))); expect(registries.get("items", id)).toEqual(a.items[0]);
    restoreFrontier(estate(discoverFrontier(newEstate([]), "other"))); expect(registries.get("items", id)).toBeUndefined();
    expect(registries.get("adventures", "sewers")).toBeDefined();
  });
  it("lets a generated contract reward be claimed once and equipped after a reload", () => {
    const c = createCharacter({ name: "Explorer" }); let e = estate(discoverFrontier(newEstate([c.id]), "contract")); restoreFrontier(e);
    const a = generateCharter("contract", 0), q = a.quests[0], site = a.sites[0], item = a.items[0]; if (!q || !site || !item) throw new Error("Missing content");
    e = estate(acceptQuest(e, q.id)); e = estate(leaveAdventure(estate(startAdventure(e, [c], site.id))));
    const claimed = estate(claimQuest(e, q.id)); expect(claimed.inventory[item.id]).toBe(1);
    restoreFrontier(null); restoreFrontier(JSON.parse(JSON.stringify(claimed)));
    expect(typeof claimQuest(claimed, q.id)).toBe("string");
    const worn = equip(claimed, c, "mainHand", item.id); if (typeof worn === "string") throw new Error(worn);
    expect(gearBonus(worn.character).attack).toBeGreaterThan(0);
  });
  it("grants generated chest gear only once per saved journey", () => {
    const c = createCharacter({ name: "Explorer" }); let e = estate(discoverFrontier(newEstate([c.id]), "chest")); restoreFrontier(e);
    const site = generateCharter("chest", 0).sites[1]; if (!site) throw new Error("Missing dungeon");
    e = estate(startAdventure(e, [c], site.id)); const s = e.adventure; if (!s) throw new Error("No session");
    const grid = site["grid"] as string[], y = grid.findIndex((r) => r.includes("C")), x = grid[y]?.indexOf("C") ?? -1;
    const beside = [[x - 1, y, 1, 0], [x + 1, y, -1, 0], [x, y - 1, 0, 1], [x, y + 1, 0, -1]].find(([px = 0, py = 0]) => grid[py]?.[px] && grid[py]?.[px] !== "#");
    if (!beside) throw new Error("Unreachable chest"); const [px = 0, py = 0, dx = 0, dy = 0] = beside;
    e = estate(moveAdventure({ ...e, adventure: { ...s, x: px, y: py } }, dx, dy));
    expect(e.inventory[String(site["chestItem"])]).toBe(1);
    const saved = JSON.parse(JSON.stringify(e)) as EstateState;
    e = estate(moveAdventure(estate(moveAdventure(saved, -dx, -dy)), dx, dy));
    expect(e.inventory[String(site["chestItem"])]).toBe(1);
  });
  it("persists hired residents and prevents duplicate hiring", () => {
    const e = estate(discoverFrontier({ ...newEstate([]), gold: 10000 }, "people")), npc = generateCharter("people", 0).npcs[0]; if (!npc) throw new Error("No NPC");
    const r = hireFrontierNpc(e, npc.character, 0); if (typeof r === "string") throw new Error(r);
    expect(r.estate.frontier?.hiredIds).toEqual([npc.character.id]);
    expect(typeof hireFrontierNpc(JSON.parse(JSON.stringify(r.estate)), npc.character, 1)).toBe("string");
    expect(typeof hireFrontierNpc(e, npc.character, 999)).toBe("string");
  });
});