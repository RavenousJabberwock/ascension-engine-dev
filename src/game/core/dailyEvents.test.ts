import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { endDay, newEstate } from "./estate";
import { drawDailyEvent, resolveDailyEvent } from "./dailyEvents";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
function setup(id = "travelling-herbalist") {
  const c = createCharacter({ name: "Tester" });
  return { c, e: { ...newEstate([c.id]), pendingEvent: { id, day: 1 } } };
}
describe("daily household choices", () => {
  it("draws at dawn for an old estate without visitor fields", () => {
    const { c } = setup();
    const next = endDay(newEstate([c.id]), [c]);
    expect(next.estate.pendingEvent?.day).toBe(2);
    expect(next.estate.pendingEvent?.id).toBeTruthy();
  });
  it("avoids the last visitor and logs an unanswered departure", () => {
    const { e } = setup();
    const next = drawDailyEvent({ ...e, day: 2, lastEventId: "travelling-herbalist" }, () => 0);
    expect(next.pendingEvent?.id).toBe("hungry-neighbours");
    expect(next.log[0]?.day).toBe(1);
  });
  it("charges and grants goods exactly once", () => {
    const { e, c } = setup();
    const r = resolveDailyEvent(e, [c], "buy");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(20);
    expect(r.estate.inventory["wild-herbs"]).toBe(3);
    expect(r.estate.inventory["glowcap"]).toBe(1);
    expect(resolveDailyEvent(r.estate, r.party, "buy")).toBe("No visitor is awaiting an answer.");
    expect(e.gold).toBe(30);
  });
  it("blocks unaffordable choices without spending anything", () => {
    const { e, c } = setup();
    expect(resolveDailyEvent({ ...e, gold: 9 }, [c], "buy")).toBe("Needs 10g");
  });
  it("requires bread before charity and clamps party morale", () => {
    const { e, c } = setup("hungry-neighbours");
    expect(resolveDailyEvent({ ...e, inventory: {} }, [c], "bread")).toBe("Needs 2× Loaf of Bread");
    const r = resolveDailyEvent(e, [{ ...c, psyche: { ...c.psyche, morale: 98 } }], "bread");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.inventory["bread-loaf"]).toBe(1);
    expect(r.party[0]?.psyche.morale).toBe(100);
  });
  it("requires a laboratory for reagent exchanges", () => {
    const { e, c } = setup("arcane-exchange");
    const stocked = { ...e, inventory: { glowcap: 2 } };
    expect(resolveDailyEvent(stocked, [c], "trade")).toBe("Needs Laboratory");
    const r = resolveDailyEvent({ ...stocked, rooms: { laboratory: 1 } }, [c], "trade");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.inventory["glowcap"]).toBeUndefined();
    expect(r.estate.inventory["silver-dust"]).toBe(2);
  });
  it("restores pending visitors and resolved outcomes through JSON", () => {
    const { e, c } = setup();
    const saved = importFromJson(exportToJson(buildSaveFile(initialGameState, [c], null, 1, { estate: e, partyIds: [c.id] })));
    expect(saved.estate?.pendingEvent).toEqual({ id: "travelling-herbalist", day: 1 });
    const r = resolveDailyEvent(e, [c], "buy");
    if (typeof r === "string") throw new Error(r);
    const resolved = importFromJson(exportToJson(buildSaveFile(initialGameState, r.party, null, 1, { estate: r.estate, partyIds: [c.id] })));
    expect(resolved.estate?.pendingEvent).toBeNull();
    expect(resolved.estate?.gold).toBe(20);
  });
});