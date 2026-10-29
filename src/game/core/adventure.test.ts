import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate, endDay } from "./estate";
import { startAdventure, moveAdventure, battleAction, currentActor, resolveBattle, tameWildPet, restAtInn, leaveAdventure } from "./adventure";
import { addPet, trainPet, evolvePet } from "./pets";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";
import type { EstateState } from "./estate";

bootstrapRegistries();
const hero = createCharacter({ name: "Tester", classes: { warrior: { level: 1, mastered: false } }, skills: ["spark", "mend-wounds"] });
const companion = createCharacter({ name: "Companion" });
const party = [hero, companion];
function valid(value: EstateState | string): EstateState { if (typeof value === "string") throw new Error(value); return value; }
const fresh = () => newEstate(party.map((c) => c.id));
const entered = (site = "sewers") => valid(startAdventure(fresh(), party, site));
const encounter = () => valid(moveAdventure(valid(moveAdventure(entered(), 1, 0)), 1, 0));

describe("navigable adventures", () => {
  it("maps dungeons, villages, a town and a bandit camp", () => {
    expect(registries.all("adventures").filter((s) => s["kind"] === "settlement").map((s) => s.id)).toEqual(expect.arrayContaining(["oakhearth", "riverford", "stonebridge"]));
    expect(registries.get("adventures", "bandit-camp")?.["kind"]).toBe("camp");
    expect(registries.get("adventures", "sunken-crypt")?.["kind"]).toBe("dungeon");
    for (const site of registries.all("adventures")) {
      const grid = site["grid"] as string[];
      const startY = grid.findIndex((row) => row.includes("S"));
      const startX = grid[startY]?.indexOf("S") ?? -1;
      const queue = [[startX, startY]], seen = new Set<string>();
      while (queue.length) {
        const point = queue.shift(); if (!point) break;
        const [x = -1, y = -1] = point, key = `${x},${y}`, tile = grid[y]?.[x];
        if (!tile || tile === "#" || seen.has(key)) continue;
        seen.add(key); queue.push([x+1,y],[x-1,y],[x,y+1],[x,y-1]);
      }
      expect(seen.size, `${site.id} must have reachable paths and landmarks`).toBe(grid.reduce((n, row) => n + [...row].filter((t) => t !== "#").length, 0));
    }
  });
  it("spends travel energy once, rejects walls and diagonal movement, and blocks sleeping or restarting mid-journey", () => {
    const e = entered();
    expect(e.energy[hero.id]).toBe(70);
    expect(moveAdventure(e, -1, 0)).toBe("A wall blocks the way.");
    expect(moveAdventure(e, 1, 1)).toBe("Move one adjacent tile at a time.");
    expect(startAdventure(e, party, "sewers")).toBe("Return from your current journey first.");
    expect(endDay(e, party).estate.day).toBe(1);
  });
  it("pays chest loot exactly once", () => {
    const chest = valid(moveAdventure(valid(moveAdventure(entered(), 0, 1)), 0, 1));
    expect(chest.gold).toBe(40);
    expect(chest.inventory["minor-healing-draught"]).toBe(1);
    const repeat = valid(moveAdventure(valid(moveAdventure(chest, 0, -1)), 0, 1));
    expect(repeat.gold).toBe(40);
  });
  it("requires weakened capturable enemies and keeps enemies and turns saved", () => {
    const e = encounter();
    expect(e.adventure?.battle?.units.filter((u) => u.side === "enemy")).toHaveLength(2);
    expect(battleAction(e, { kind: "capture", targetId: "enemy-0" })).toBe("That foe cannot be taken prisoner.");
    expect(battleAction(e, { kind: "capture", targetId: "enemy-1" })).toBe("Weaken the foe below half health or break their morale first.");
    const attacked = valid(battleAction(e, { kind: "attack", targetId: "enemy-0" }, () => 0));
    expect(attacked.adventure?.battle?.units.find((u) => u.id === "enemy-0")?.hp).toBe(1);
    expect(currentActor(attacked.adventure?.battle ?? (() => { throw Error(); })())?.name).toBe("Companion");
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, party, null, 1, { estate: attacked, partyIds: party.map((c) => c.id) })));
    expect(saved.estate?.adventure).toEqual(attacked.adventure);
    expect(moveAdventure(attacked, 1, 0)).toBe("Finish this battle first.");
  });
  it("guards, spends spell MP and consumes healing items without allowing invalid targets", () => {
    let e = encounter();
    expect(battleAction(e, { kind: "spell", spellId: "fireball", targetId: "enemy-0" })).toBe("That spell is not known.");
    e = valid(battleAction(e, { kind: "spell", spellId: "spark", targetId: "enemy-0" }, () => 0));
    expect(e.adventure?.battle?.units.find((u) => u.id === hero.id)?.mp).toBe(12);
    e = valid(battleAction(e, { kind: "guard" }, () => 0));
    expect(e.adventure?.battle?.units.find((u) => u.id === companion.id)?.guard).toBe(true);
    const b = e.adventure?.battle; if (!b || !e.adventure) throw Error("missing battle");
    const injured = { ...e, inventory: { ...e.inventory, "healing-draught": 1 }, adventure: { ...e.adventure, battle: { ...b, units: b.units.map((u) => u.id === hero.id ? { ...u, hp: 1 } : u) } } };
    const healed = valid(battleAction(injured, { kind: "item", itemId: "healing-draught", targetId: hero.id }, () => 0));
    expect(healed.inventory["healing-draught"]).toBe(0);
    expect(healed.adventure?.battle?.units.find((u) => u.id === hero.id)?.hp).toBe(16);
  });
  it("resolves a manual fight, rewards once, and clears the encounter", () => {
    let e = encounter();
    for (let i = 0; i < 30; i++) {
      const b = e.adventure?.battle;
      if (!b || b.result !== "active") break;
      const target = b.units.find((u) => u.side === "enemy" && u.hp > 0);
      e = valid(battleAction(e, { kind: "attack", targetId: target?.id }, () => 0));
    }
    expect(e.adventure?.battle?.result).toBe("victory");
    const r = resolveBattle(e, party); if (typeof r === "string") throw Error(r);
    expect(r.estate.gold).toBe(38);
    expect(r.estate.adventure?.battle).toBeUndefined();
    expect(r.estate.adventure?.cleared).toContain("3,1");
    expect(resolveBattle(r.estate, r.party)).toBe("Finish the battle first.");
    expect(r.party[0]?.classes["warrior"]?.xp).toBe(20);
  });
  it("flee exits without rewards and restores travel control", () => {
    const e = valid(battleAction(encounter(), { kind: "flee" }));
    const r = resolveBattle(e, party); if (typeof r === "string") throw Error(r);
    expect(r.estate.gold).toBe(30);
    expect(r.estate.adventure).toBeUndefined();
  });
  it("village inns cost 10 gold and restore session health", () => {
    let e = entered("riverford");
    for (const [dx, dy] of [[1, 0], [1, 0], [0, 1], [0, 1], [1, 0]]) e = valid(moveAdventure(e, dx ?? 0, dy ?? 0));
    const s = e.adventure; if (!s) throw Error();
    e = { ...e, adventure: { ...s, units: s.units.map((u) => ({ ...u, hp: 1, mp: 0 })) } };
    const rested = valid(restAtInn(e));
    expect(rested.gold).toBe(20);
    expect(rested.adventure?.units.every((u) => u.hp === u.maxHp && u.mp === u.maxMp)).toBe(true);
    expect(valid(leaveAdventure(rested)).adventure).toBeUndefined();
  });
});
describe("battle pets", () => {
  it("chooses only one free starter and includes the active pet in turn order", () => {
    const petEstate = valid(addPet(fresh(), "emberfox", true));
    expect(addPet(petEstate, "moonmoth", true)).toBe("You already have a battle pet.");
    const e = valid(startAdventure(petEstate, party, "sewers"));
    expect(e.adventure?.units.some((u) => u.petId === petEstate.activePetId)).toBe(true);
  });
  it("charges training and gates evolution at level 3 and 50 gold", () => {
    let e = valid(addPet({ ...fresh(), gold: 200 }, "emberfox", true));
    const id = e.activePetId; if (!id) throw Error();
    expect(evolvePet(e, id)).toBe("Evolution requires level 3 and an unevolved pet.");
    for (let i = 0; i < 4; i++) e = valid(trainPet(e, id));
    expect(e.gold).toBe(140);
    expect(e.pets?.[0]?.level).toBe(3);
    e = valid(evolvePet(e, id));
    expect(e.gold).toBe(90);
    expect(e.pets?.[0]?.name).toBe("Pyretail");
    expect(e.pets?.[0]?.evolved).toBe(true);
  });
  it("tames a wild pet for one bread exactly once and preserves the roster through saves", () => {
    let e = entered();
    for (const [dx, dy] of [[0,1],[0,1],[0,1],[0,1],[1,0],[1,0]]) e = valid(moveAdventure(e, dx ?? 0, dy ?? 0));
    e = valid(tameWildPet(e));
    expect(e.inventory["bread-loaf"]).toBe(2);
    expect(e.pets?.[0]?.speciesId).toBe("mossturtle");
    expect(tameWildPet(e)).toBe("This creature already joined you.");
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, party, null, 1, { estate: e })));
    expect(saved.estate?.pets).toEqual(e.pets);
  });
});
