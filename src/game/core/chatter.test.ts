import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay, type EstateState } from "./estate";
import { homeChatter } from "./chatter";
import { startAdventure, moveAdventure, battleSpeak, battleAction, currentActor } from "./adventure";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const a = createCharacter({ name: "Mira" }), b = createCharacter({ name: "Rowan" });
const party = [a, b];
const fresh = () => newEstate(party.map((c) => c.id));
function valid(e: EstateState | string): EstateState { if (typeof e === "string") throw Error(e); return e; }
function encounter() { return valid(moveAdventure(valid(moveAdventure(valid(startAdventure(fresh(), party, "sewers")), 1, 0)), 1, 0)); }
function restore(e: EstateState): EstateState {
  const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, party, null, e.day, { estate: e })));
  if (!saved.estate) throw Error("Missing estate");
  return saved.estate;
}
describe("household chatter", () => {
  it("records a two-member conversation at home without spending resources or granting bonds", () => {
    const e = fresh(), spoken = homeChatter(e, party);
    expect(spoken.chatter?.conversations[0]?.speakerIds).toEqual([a.id, b.id]);
    expect(spoken.chatter?.conversations[0]?.lines).toHaveLength(2);
    expect(spoken.gold).toBe(e.gold);
    expect(spoken.energy).toEqual(e.energy);
    expect(spoken.bonds).toBeUndefined();
  });
  it("limits home chatter to once each day after reload and adds the next conversation at dawn", () => {
    const saved = restore(homeChatter(fresh(), party));
    expect(homeChatter(saved, party)).toBe(saved);
    const dawn = endDay(saved, party).estate;
    expect(dawn.chatter?.lastHomeDay).toBe(2);
    expect(dawn.chatter?.conversations).toHaveLength(2);
    expect(homeChatter(dawn, party)).toBe(dawn);
  });
  it("does not chat at home during a journey or with no second member", () => {
    const e = encounter();
    expect(homeChatter(e, party)).toBe(e);
    const solo = fresh();
    expect(homeChatter(solo, [a])).toBe(solo);
  });
  it("retains only twelve daily conversations", () => {
    let e = fresh();
    for (let day = 1; day <= 20; day++) e = homeChatter({ ...e, day }, party);
    expect(e.chatter?.conversations).toHaveLength(12);
    expect(e.chatter?.conversations[11]?.day).toBe(9);
  });
});
describe("battlefield chatter", () => {
  it("lets allies issue comments and enemies be taunted without consuming a turn or changing combat stats", () => {
    const e = encounter(), spoken = valid(battleSpeak(e, "taunt", "enemy-0"));
    expect(spoken.adventure?.battle?.log.length).toBe((e.adventure?.battle?.log.length ?? 0) + 2);
    expect(spoken.adventure?.battle?.units).toEqual(e.adventure?.battle?.units);
    expect(spoken.adventure?.battle?.cursor).toBe(0);
    expect(spoken.inventory).toEqual(e.inventory);
    expect(e.adventure?.battle?.lastSpeechTurn).toBeUndefined();
  });
  it("limits speech per acting turn across reload, allowing the next actor to speak", () => {
    const spoken = restore(valid(battleSpeak(encounter(), "rally", b.id)));
    expect(battleSpeak(spoken, "warning", b.id)).toBe("Already spoken this turn.");
    const next = valid(battleAction(spoken, { kind: "guard" }, () => 0));
    const battle = next.adventure?.battle;
    if (!battle) throw Error("Missing battle");
    expect(currentActor(battle)?.id).toBe(b.id);
    expect(typeof battleSpeak(next, "warning", a.id)).toBe("object");
  });
  it("rejects wrong-side, self, absent and defeated targets", () => {
    const e = encounter();
    expect(typeof battleSpeak(e, "taunt", a.id)).toBe("string");
    expect(typeof battleSpeak(e, "rally", "enemy-0")).toBe("string");
    expect(typeof battleSpeak(e, "warning", a.id)).toBe("string");
    expect(typeof battleSpeak(e, "taunt", "missing")).toBe("string");
    const s = e.adventure, battle = s?.battle;
    if (!s || !battle) throw Error("Missing battle");
    const down = { ...e, adventure: { ...s, battle: { ...battle, units: battle.units.map((u) => u.id === "enemy-0" ? { ...u, hp: 0 } : u) } } };
    expect(typeof battleSpeak(down, "taunt", "enemy-0")).toBe("string");
    expect(battleSpeak(fresh(), "taunt", "enemy-0")).toBe("No active battle.");
  });
  it("adds automatic party and enemy banter during real battle actions and saves it", () => {
    const first = valid(battleAction(encounter(), { kind: "guard" }, () => 0));
    const second = valid(battleAction(first, { kind: "guard" }, () => 0));
    const log = second.adventure?.battle?.log ?? [];
    expect(log.filter((line) => line.includes("“")).length).toBeGreaterThanOrEqual(4);
    expect(restore(second).adventure?.battle?.log).toEqual(log);
  });
});