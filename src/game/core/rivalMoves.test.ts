import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, endDay, type EstateState } from "./estate";
import { advanceRivalMoves, respondToRival } from "./rivalMoves";
import { schemeAgainst } from "./rivals";
import { morningDesk } from "./morningDesk";
import { createCharacter } from "./entities";
import { initialGameState } from "../engine/types";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { validateModPack, EXAMPLE_MOD } from "./mods";
import { allRivals } from "./rivals";
bootstrapRegistries();
const c = createCharacter({ id: "head", name: "Arlen" });
const base = (): EstateState => ({ ...newEstate([c.id]), rooms: {}, day: 31, gold: 100, defense: { perfect: true }, politics: { influence: 20, factions: {} } });
const land = (): EstateState => ({ ...base(), governance: { totalIncome: 0, holdings: { "greenmere-fields": { level: 1, policyId: "stewardship", unrest: 30, acquiredDay: 1, lastActionDay: 31 } } } });
const answer = (e: EstateState, action: "counter" | "negotiate" | "refuse") => {
  const next = respondToRival(e, action); if (typeof next === "string") throw new Error(next); return next;
};
describe("active rival maneuvers", () => {
  it("leaves young and unestablished houses unchallenged", () => {
    expect(advanceRivalMoves({ ...land(), day: 30 }).rivalMoves?.pending).toBeUndefined();
    expect(advanceRivalMoves(base()).rivalMoves?.pending).toBeUndefined();
  });
  it("targets owned land, locks its name and gives three full response days", () => {
    const e = land(), next = advanceRivalMoves(e), move = next.rivalMoves?.pending;
    expect(move).toMatchObject({ rivalId: "house-varrow", kind: "land", targetId: "greenmere-fields", targetName: "Greenmere Fields", startedDay: 31, dueDay: 34 });
    expect(e.rivalMoves).toBeUndefined();
    expect(advanceRivalMoves(JSON.parse(JSON.stringify(next)))).toEqual(next);
  });
  it("targets real alliances and rising renown, not unowned or unknown targets", () => {
    const allied: EstateState = { ...base(), politics: { influence: 20, factions: { crown: { standing: 70, allied: true } } } };
    expect(advanceRivalMoves(allied).rivalMoves?.pending).toMatchObject({ rivalId: "house-lisle", targetId: "crown" });
    expect(advanceRivalMoves({ ...base(), rooms: { kitchen: 8 } }).rivalMoves?.pending?.rivalId).toBe("house-morrow");
    expect(advanceRivalMoves({ ...base(), rooms: { kitchen: 7 } }).rivalMoves?.pending).toBeUndefined();
  });
  it("counterplay costs 10 influence, weakens the rival by 15 and preserves land", () => {
    const e = advanceRivalMoves(land()), next = answer(e, "counter");
    expect(next.politics?.influence).toBe(10); expect(next.gold).toBe(100);
    expect(next.rivals?.["house-varrow"]?.setback).toBe(15);
    expect(next.governance).toEqual(e.governance); expect(next.rivalMoves?.pending).toBeUndefined();
    expect(respondToRival(next, "counter")).toBe("No rival challenge awaits an answer.");
  });
  it("mediation costs 60 gold without damage or a rival setback", () => {
    const e = advanceRivalMoves(land()), next = answer(e, "negotiate");
    expect(next.gold).toBe(40); expect(next.politics?.influence).toBe(20);
    expect(next.governance).toEqual(e.governance); expect(next.rivals?.["house-varrow"]?.setback).toBe(0);
  });
  it("refusal is free and unrest is clamped, preserving other holding fields", () => {
    const e = land(); e.governance!.holdings["greenmere-fields"]!.unrest = 95;
    const next = answer(advanceRivalMoves({ ...e, gold: 0 }), "refuse");
    expect(next.gold).toBe(0); expect(next.governance?.holdings["greenmere-fields"]).toMatchObject({ unrest: 100, level: 1, lastActionDay: 31 });
  });
  it("council refusal reduces standing by 10 without erasing alliance/delegation", () => {
    const e: EstateState = { ...base(), politics: { influence: 20, factions: { crown: { standing: 65, allied: true, lastActionDay: 31 } } } };
    const next = answer(advanceRivalMoves(e), "refuse");
    expect(next.politics?.factions["crown"]).toEqual({ standing: 55, allied: true, lastActionDay: 31 });
  });
  it("prestige refusal costs at most 8 influence and never makes it negative", () => {
    const next = answer(advanceRivalMoves({ ...base(), rooms: { kitchen: 8 }, politics: { influence: 3, factions: {} } }), "refuse");
    expect(next.politics?.influence).toBe(0); expect(next.gold).toBe(100);
  });
  it("keeps blocked responses pending and accepts answers on the deadline", () => {
    const e = advanceRivalMoves(land());
    expect(respondToRival({ ...e, gold: 59 }, "negotiate")).toBe("Requires 60 gold.");
    expect(respondToRival({ ...e, politics: { influence: 9, factions: {} } }, "counter")).toBe("Requires 10 influence.");
    expect(answer({ ...e, day: 34 }, "counter").rivalMoves?.pending).toBeUndefined();
    expect(respondToRival({ ...e, day: 35 }, "counter")).toBe("The deadline has passed.");
  });
  it("settles an ignored challenge once at the dawn after its deadline", () => {
    const e = advanceRivalMoves(land());
    expect(advanceRivalMoves({ ...e, day: 34 }).rivalMoves?.pending).toBeDefined();
    const next = advanceRivalMoves({ ...e, day: 35 });
    expect(next.governance?.holdings["greenmere-fields"]?.unrest).toBe(42);
    expect(next.rivalMoves?.pending).toBeUndefined(); expect(advanceRivalMoves(next)).toEqual(next);
    expect(advanceRivalMoves({ ...next, day: 36 }).governance).toEqual(next.governance);
  });
  it("does not retarget or damage a replacement when a saved holding disappears", () => {
    const e = advanceRivalMoves(land());
    const next = answer({ ...e, governance: { totalIncome: 0, holdings: {} } }, "refuse");
    expect(next.governance?.holdings).toEqual({}); expect(next.gold).toBe(100);
  });
  it("spaces challenges at least fourteen days apart and rotates eligible rivals", () => {
    const e: EstateState = { ...land(), rooms: { kitchen: 8 } };
    const drawn = advanceRivalMoves(e), done = answer(drawn, "counter");
    expect(drawn.rivalMoves?.pending?.rivalId).toBe("house-morrow");
    expect(advanceRivalMoves({ ...done, day: 44 }).rivalMoves?.pending).toBeUndefined();
    expect(advanceRivalMoves({ ...done, day: 45 }).rivalMoves?.pending?.rivalId).toBe("house-varrow");
  });
  it("keeps normal visitors independent and shows a real desk decision", () => {
    const e = advanceRivalMoves({ ...land(), pendingEvent: { id: "greenmere-water-rights", day: 31 } });
    expect(e.pendingEvent).toEqual({ id: "greenmere-water-rights", day: 31 });
    expect(morningDesk(e, [c]).find(i => i.id === "rival-challenge")).toMatchObject({ view: "politics", action: "Answer the rival" });
    expect(answer(e, "counter").pendingEvent).toEqual(e.pendingEvent);
  });
  it("settles deadline damage before normal dawn land production", () => {
    const e = land(); e.governance!.holdings["greenmere-fields"]!.unrest = 50;
    const pending = advanceRivalMoves(e);
    const next = endDay({ ...pending, day: 34 }, [c]).estate;
    expect(next.day).toBe(35); expect(next.rivalMoves?.pending).toBeUndefined();
    expect(next.governance?.lastIncome).toBe(-2);
    expect(next.governance?.holdings["greenmere-fields"]?.unrest).toBe(61);
  });
  it("round-trips pending and resolved challenges through portable saves", () => {
    const pending = advanceRivalMoves(land());
    const round = (e: EstateState) => importFromJson(exportToJson(buildSaveFile(initialGameState, [c], null, e.day, { estate: e, partyIds: [c.id] }))).estate!;
    expect(round(pending).rivalMoves).toEqual(pending.rivalMoves);
    expect(advanceRivalMoves(round(pending))).toEqual(pending);
    const done = answer(round(pending), "counter");
    expect(round(done).rivals).toEqual(done.rivals);
    expect(respondToRival(round(done), "counter")).toBe("No rival challenge awaits an answer.");
  });
  it("ordinary rumors preserve saved maneuver history", () => {
    const done = answer(advanceRivalMoves(land()), "counter");
    const next = schemeAgainst(done, "house-varrow"); if (typeof next === "string") throw new Error(next);
    expect(next.rivals?.["house-varrow"]?.lastOutcome).toBe(done.rivals?.["house-varrow"]?.lastOutcome);
    expect(next.rivals?.["house-varrow"]?.lastMoveDay).toBe(31);
  });
  it("allows legacy mod rivals without maneuvers and rejects unknown kinds", () => {
    const { maneuver: _maneuver, ...legacy } = allRivals()[0]!;
    const pack = { ...EXAMPLE_MOD, scripts: [], registries: { rivals: [legacy] } };
    expect(validateModPack(pack).registries?.rivals).toHaveLength(1);
    expect(() => validateModPack({ ...pack, registries: { rivals: [{ ...legacy, maneuver: { kind: "money", name: "Bad", description: "Bad" } }] } })).toThrow();
  });
});
