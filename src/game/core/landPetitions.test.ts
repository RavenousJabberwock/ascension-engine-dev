import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { drawDailyEvent, eventChoiceMissing, householdEvents, resolveDailyEvent } from "./dailyEvents";
import { factionStanding } from "./politics";
import { advanceGovernance, landIncome, type Territory } from "./governance";
import { EXAMPLE_MOD, validateModPack } from "./mods";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const c = createCharacter({ name: "Steward" });
const estate = (id = "greenmere-water-rights", territory = "greenmere-fields"): EstateState => ({
  ...newEstate([c.id]), gold: 100, pendingEvent: { id, day: 1 },
  governance: { totalIncome: 0, holdings: { [territory]: { level: 1, policyId: "stewardship", unrest: 30, acquiredDay: 1 } } },
});
const resolve = (e: EstateState, choice: string) => {
  const result = resolveDailyEvent(e, [c], choice);
  if (typeof result === "string") throw new Error(result);
  return result;
};
describe("optional landowner petitions", () => {
  it("never draws land petitions for a household without the required charter", () => {
    for (let i = 0; i <= 100; i++) {
      const next = drawDailyEvent(newEstate([c.id]), () => i / 100);
      expect(householdEvents().find(e => e.id === next.pendingEvent?.id)?.requiresTerritory).toBeUndefined();
    }
  });
  it("draws only owned-land petitions and preserves today's saved opportunity", () => {
    const e = estate(); delete e.pendingEvent;
    const drawn = drawDailyEvent(e, () => 0);
    expect(drawn.pendingEvent?.id).toBe("greenmere-water-rights");
    expect(drawDailyEvent(JSON.parse(JSON.stringify(drawn)), () => 0.99)).toEqual(drawn);
  });
  it("funds irrigation atomically with exact gold, faction and unrest effects", () => {
    const e = estate(), result = resolve(e, "repair").estate;
    expect(result.gold).toBe(65);
    expect(factionStanding(result, "commons")).toBe(10);
    expect(factionStanding(result, "crown")).toBe(3);
    expect(result.governance?.holdings["greenmere-fields"]?.unrest).toBe(15);
    expect(e.gold).toBe(100); expect(e.governance?.holdings["greenmere-fields"]?.unrest).toBe(30);
    expect(resolveDailyEvent(result, [c], "repair")).toBe("No visitor is awaiting an answer.");
  });
  it("offers a free tenant ruling with a genuine diplomatic trade-off", () => {
    const result = resolve({ ...estate(), gold: 0 }, "tenants").estate;
    expect(result.gold).toBe(0); expect(factionStanding(result, "commons")).toBe(8);
    expect(factionStanding(result, "crown")).toBe(-8);
    expect(result.governance?.holdings["greenmere-fields"]?.unrest).toBe(22);
  });
  it("rejects insufficient funds and stale land claims without consuming the petition", () => {
    const e = { ...estate(), gold: 34 };
    expect(resolveDailyEvent(e, [c], "repair")).toBe("Needs 35g");
    expect(e.pendingEvent?.id).toBe("greenmere-water-rights");
    expect(resolveDailyEvent({ ...e, governance: { totalIncome: 0, holdings: {} } }, [c], "defer")).toBe("Your house no longer holds the land for this petition.");
  });
  it("gives every petition a free neutral response and no penalty for ignoring it", () => {
    for (const event of householdEvents().filter(e => e.requiresTerritory)) {
      const e = estate(event.id, event.requiresTerritory), neutral = event.choices.find(c => c.id === "defer");
      expect(neutral).toBeDefined();
      if (!neutral) throw new Error("No neutral response");
      expect(eventChoiceMissing({ ...e, gold: 0 }, neutral)).toEqual([]);
      const result = resolve(e, "defer").estate;
      expect(result.gold).toBe(e.gold); expect(result.governance).toEqual(e.governance); expect(result.politics).toEqual(e.politics);
      const passed = drawDailyEvent({ ...e, day: 2, lastEventId: event.id }, () => 0.9);
      expect(passed.gold).toBe(e.gold); expect(passed.governance).toEqual(e.governance); expect(passed.politics).toEqual(e.politics);
    }
  });
  it("pays the quarry levy and lets resulting unrest halt next-dawn production", () => {
    const e = estate("ironvale-quarry-safety", "ironvale-quarry");
    const h = e.governance?.holdings["ironvale-quarry"];
    if (!e.governance || !h) throw new Error("Missing holding");
    e.governance.holdings["ironvale-quarry"] = { ...h, unrest: 50 };
    const result = resolve(e, "levy").estate;
    expect(result.gold).toBe(130); expect(factionStanding(result, "commons")).toBe(-12);
    expect(factionStanding(result, "crown")).toBe(6);
    expect(advanceGovernance({ ...result, day: 2 }).gold).toBe(125);
    const t = registries.get<Territory>("territories", "ironvale-quarry"), holding = result.governance?.holdings["ironvale-quarry"];
    if (!t || !holding) throw new Error("Missing charter");
    expect(landIncome(t, holding)).toBe(-5);
  });
  it("repairs quarry supports and grants influence without changing governance order markers", () => {
    const result = resolve(estate("ironvale-quarry-safety", "ironvale-quarry"), "repair").estate;
    expect(result.gold).toBe(55); expect(result.politics?.influence).toBe(3);
    expect(result.governance?.holdings["ironvale-quarry"]?.unrest).toBe(10);
  });
  it("supports a toll-free day or collects the wharf toll with distinct consequences", () => {
    const e = estate("silvercross-wharf-tolls", "silvercross-wharf");
    const waived = resolve(e, "waive").estate, toll = resolve(e, "toll").estate;
    expect(waived.gold).toBe(75); expect(waived.politics?.influence).toBe(5);
    expect(waived.governance?.holdings["silvercross-wharf"]?.unrest).toBe(20);
    expect(toll.gold).toBe(140); expect(factionStanding(toll, "merchants")).toBe(8);
    expect(factionStanding(toll, "commons")).toBe(-10); expect(toll.governance?.holdings["silvercross-wharf"]?.unrest).toBe(42);
  });
  it("clamps standing and unrest while retaining alliance and daily delegation markers", () => {
    const e = estate();
    e.politics = { influence: 20, factions: { commons: { standing: 99, allied: true, lastActionDay: 1 } } };
    if (!e.governance?.holdings["greenmere-fields"]) throw new Error("No holding");
    e.governance.holdings["greenmere-fields"].unrest = 2;
    const result = resolve(e, "repair").estate;
    expect(result.politics?.factions["commons"]).toEqual({ standing: 100, allied: true, lastActionDay: 1 });
    expect(result.governance?.holdings["greenmere-fields"]?.unrest).toBe(0);
  });
  it("round-trips pending petitions and resolved political/land effects in portable saves", () => {
    const e = estate();
    const roundtrip = (e: EstateState) => importFromJson(exportToJson(buildSaveFile(initialGameState, [c], null, 1, { estate: e }))).estate;
    expect(roundtrip(e)?.pendingEvent).toEqual(e.pendingEvent);
    const result = resolve(e, "repair").estate, restored = roundtrip(result);
    expect(restored?.politics).toEqual(result.politics); expect(restored?.governance).toEqual(result.governance);
    if (!restored) throw new Error("Missing estate");
    expect(resolveDailyEvent(restored, [c], "repair")).toBe("No visitor is awaiting an answer.");
  });
  it("validates bounded mod petition consequences, including arbitrary faction keys", () => {
    const base = householdEvents().find(e => e.id === "greenmere-water-rights");
    if (!base) throw new Error("No petition");
    const pack = (change: object) => ({ ...EXAMPLE_MOD, scripts: [], registries: { events: [{ ...base, id: "petition", choices: [{ ...base.choices[0], ...change }] }] } });
    expect(validateModPack(pack({ standing: { "mod:faction": 10 } })).registries?.events).toHaveLength(1);
    expect(() => validateModPack(pack({ standing: { "mod:faction": "many" } }))).toThrow();
    expect(() => validateModPack(pack({ influence: 101 }))).toThrow();
    expect(() => validateModPack(pack({ unrest: -101 }))).toThrow();
  });
});