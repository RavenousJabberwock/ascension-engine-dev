import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { battleAction, startAdventure, moveAdventure, resolveBattle, useTravelItem, currentActor } from "./adventure";
import { recoveryMissing } from "./battleItems";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const hero = createCharacter({ name: "Mage", skills: ["frost-nova", "fear", "greater-mend", "haste", "stoneskin"] });
const companion = createCharacter({ name: "Guard" });
const party = [hero, companion];
function valid(e: EstateState | string): EstateState { if (typeof e === "string") throw Error(e); return e; }
function fight() {
  let e = valid(startAdventure(newEstate(party.map((c) => c.id)), party, "sewers"));
  e = valid(moveAdventure(valid(moveAdventure(e, 1, 0)), 1, 0));
  const s = e.adventure, b = s?.battle; if (!s || !b) throw Error();
  return { ...e, adventure: { ...s, battle: { ...b, units: b.units.map((u) => u.id === hero.id ? { ...u, mp: 100, maxMp: 100 } : u.side === "enemy" ? { ...u, hp: 100, maxHp: 100, attack: 1 } : u) } } };
}
function injured(e: EstateState, id: string, hp: number) {
  const s = e.adventure, b = s?.battle; if (!s || !b) throw Error();
  return { ...e, adventure: { ...s, battle: { ...b, units: b.units.map((u) => u.id === id ? { ...u, hp } : u) } } };
}
describe("tactical battle recovery", () => {
  it("hits every standing enemy with Frost Nova for one 14 MP payment", () => {
    const e = valid(battleAction(fight(), { kind: "spell", spellId: "frost-nova", targetId: "enemy-0" }, () => 0));
    expect(e.adventure?.battle?.units.filter((u) => u.side === "enemy").map((u) => u.hp)).toEqual([90, 90]);
    expect(e.adventure?.battle?.units.find((u) => u.id === hero.id)?.mp).toBe(86);
  });
  it("Fear reduces morale beyond its damage", () => {
    const before = fight();
    const morale = before.adventure.battle.units.find((u) => u.id === "enemy-1")?.morale ?? 0;
    const e = valid(battleAction(before, { kind: "spell", spellId: "fear", targetId: "enemy-1" }, () => 0));
    expect(e.adventure?.battle?.units.find((u) => u.id === "enemy-1")?.morale).toBe(Math.max(0, morale - 18 - 35));
  });
  it("Greater Mend restores up to 35 HP and rejects a healthy target", () => {
    expect(battleAction(fight(), { kind: "spell", spellId: "greater-mend", targetId: companion.id })).toBe("That ally is already healthy.");
    const e = valid(battleAction(injured(fight(), companion.id, 1), { kind: "spell", spellId: "greater-mend", targetId: companion.id }, () => 0));
    expect(e.adventure?.battle?.units.find((u) => u.id === companion.id)?.hp).toBe(22);
    expect(e.adventure?.battle?.units.find((u) => u.id === hero.id)?.mp).toBe(75);
  });
  it("Stoneskin gives four defense rather than an attack buff", () => {
    const e = valid(battleAction(fight(), { kind: "spell", spellId: "stoneskin", targetId: companion.id }, () => 0));
    const u = e.adventure?.battle?.units.find((u) => u.id === companion.id);
    expect(u?.spellDefense).toBe(4); expect(u?.buff).toBe(0);
  });
  it("Haste reorders the next round without granting an immediate extra turn", () => {
    let e = valid(battleAction(fight(), { kind: "spell", spellId: "haste", targetId: companion.id }, () => 0));
    expect(e.adventure?.battle?.units.find((u) => u.id === companion.id)?.spellSpeed).toBe(4);
    e = valid(battleAction(e, { kind: "guard" }, () => 0));
    const b = e.adventure?.battle; if (!b) throw Error();
    expect(b.round).toBe(2); expect(currentActor(b)?.id).toBe(companion.id);
  });
  it("restores 20 MP for one mana draught and does not change the original battle", () => {
    const before = fight();
    const s = before.adventure, b = s.battle;
    const e = { ...before, inventory: { "mana-draught": 1 }, adventure: { ...s, battle: { ...b, units: b.units.map((u) => u.id === hero.id ? { ...u, mp: 0 } : u) } } };
    const after = valid(battleAction(e, { kind: "item", itemId: "mana-draught", targetId: hero.id }, () => 0));
    expect(after.adventure?.battle?.units.find((u) => u.id === hero.id)?.mp).toBe(20);
    expect(after.inventory["mana-draught"]).toBe(0);
    expect(e.adventure.battle.units.find((u) => u.id === hero.id)?.mp).toBe(0);
  });
  it("revives a KO ally with 12 HP, retains KO units after victory and persists recovery", () => {
    let e: EstateState = { ...injured(fight(), companion.id, 0), inventory: { "phoenix-salve": 1 } };
    const s = e.adventure, b = s?.battle; if (!s || !b) throw Error();
    e = { ...e, adventure: { ...s, battle: { ...b, result: "victory" } } };
    const resolved = resolveBattle(e, party); if (typeof resolved === "string") throw Error(resolved);
    expect(resolved.estate.adventure?.units.find((u) => u.id === companion.id)?.hp).toBe(0);
    e = valid(useTravelItem(resolved.estate, "phoenix-salve", companion.id));
    expect(e.adventure?.units.find((u) => u.id === companion.id)?.hp).toBe(12);
    expect(e.inventory["phoenix-salve"]).toBe(0);
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, resolved.party, null, 1, { estate: e })));
    expect(saved.estate?.adventure).toEqual(e.adventure);
    const unit = e.adventure?.units.find((u) => u.id === companion.id); if (!unit) throw Error();
    expect(recoveryMissing(unit, "phoenix-salve")).toBe("Choose a knocked-out ally.");
  });
  it("uses brewed healing during travel and rejects healing a KO traveller", () => {
    const e = valid(startAdventure({ ...newEstate(party.map((c) => c.id)), inventory: { "minor-healing-draught": 2 } }, party, "sewers"));
    const s = e.adventure; if (!s) throw Error();
    const low = { ...e, adventure: { ...s, units: s.units.map((u) => u.id === hero.id ? { ...u, hp: 1 } : { ...u, hp: 0 }) } };
    const healed = valid(useTravelItem(low, "minor-healing-draught", hero.id));
    expect(healed.adventure?.units.find((u) => u.id === hero.id)?.hp).toBe(16);
    expect(healed.inventory["minor-healing-draught"]).toBe(1);
    expect(useTravelItem(low, "minor-healing-draught", companion.id)).toBe("That ally needs a revival item.");
  });
});describe("battle morale", () => {
  function withEnemies(e: EstateState, patch: (u: import("./adventure").BattleUnit) => import("./adventure").BattleUnit) {
    const s = e.adventure, b = s?.battle; if (!s || !b) throw Error();
    return { ...e, adventure: { ...s, battle: { ...b, units: b.units.map((u) => u.side === "enemy" ? patch(u) : u) } } };
  }
  it("a broken enemy flees on its turn and counts as defeated", () => {
    const e = valid(battleAction(withEnemies(fight(), (u) => ({ ...u, morale: 0 })), { kind: "guard" }, () => 0));
    const b = e.adventure?.battle;
    if (b?.result === "active") { const e2 = valid(battleAction(e, { kind: "guard" }, () => 0)); expect(e2.adventure?.battle?.result).toBe("victory"); }
    else expect(b?.result).toBe("victory");
  });
  it("leaders never flee", () => {
    let e: EstateState = withEnemies(fight(), (u) => ({ ...u, morale: 0, leader: true }));
    e = valid(battleAction(e, { kind: "guard" }, () => 0));
    e = valid(battleAction(e, { kind: "guard" }, () => 0));
    expect(e.adventure?.battle?.units.filter((u) => u.side === "enemy" && u.fled)).toHaveLength(0);
  });
  it("knocking out a foe shakes the morale of the others", () => {
    const e = withEnemies(fight(), (u) => u.id === "enemy-0" ? { ...u, hp: 1 } : { ...u, morale: 50 });
    const actor = currentActor(e.adventure.battle);
    const after = valid(battleAction(e, { kind: "attack", targetId: "enemy-0" }, () => 0));
    expect(actor?.side).toBe("party");
    expect(after.adventure?.battle?.units.find((u) => u.id === "enemy-1")?.morale).toBe(50 - 15);
  });
});
