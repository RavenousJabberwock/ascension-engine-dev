import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay } from "./estate";
import { drawDailyEvent, festivalToday, nextFestival, resolveDailyEvent } from "./dailyEvents";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();

describe("seasonal festivals", () => {
  it("holds festivals on day 45 of each 90-day season and repeats annually", () => {
    expect([45, 135, 225, 315, 405].map((day) => festivalToday(day)?.id)).toEqual([
      "spring-seedfair", "summer-tourney", "autumn-harvest", "winter-lanterns", "spring-seedfair",
    ]);
    expect(festivalToday(44)).toBeUndefined();
    expect(festivalToday(46)).toBeUndefined();
    expect(nextFestival(316)?.day).toBe(405);
  });

  it("prioritizes festivals at dawn but excludes them from ordinary visitor draws", () => {
    const c = createCharacter({ name: "Tester" });
    const e = newEstate([c.id]);
    expect(endDay({ ...e, day: 44 }, [c]).estate.pendingEvent).toEqual({ id: "spring-seedfair", day: 45 });
    expect(drawDailyEvent({ ...e, day: 46 }, () => 0).pendingEvent?.id).toBe("travelling-herbalist");
  });

  it("does not replace an existing same-day choice", () => {
    const e = { ...newEstate([]), day: 45, pendingEvent: { id: "spring-seedfair", day: 45 } };
    expect(drawDailyEvent(e)).toBe(e);
  });

  it("charges Seedfair goods once and preserves the claim through export and reload", () => {
    const c = createCharacter({ name: "Tester" });
    const e = drawDailyEvent({ ...newEstate([c.id]), day: 45 });
    const r = resolveDailyEvent(e, [c], "herbs");
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(18);
    expect(r.estate.inventory["wild-herbs"]).toBe(4);
    expect(r.estate.inventory["glowcap"]).toBe(2);
    const restored = importFromJson(exportToJson(buildSaveFile(initialGameState, r.party, null, 45, { estate: r.estate, partyIds: [c.id] }))).estate;
    if (!restored) throw new Error("Missing saved estate");
    expect(restored.festivalClaims?.["spring-seedfair"]).toBe(45);
    expect(drawDailyEvent(restored).pendingEvent?.id).not.toBe("spring-seedfair");
    expect(resolveDailyEvent({ ...restored, pendingEvent: { id: "spring-seedfair", day: 45 } }, r.party, "herbs")).toBeTypeOf("string");
    expect(drawDailyEvent({ ...restored, day: 405 }).pendingEvent?.id).toBe("spring-seedfair");
  });

  it("rejects unaffordable festival goods and out-of-date festival choices", () => {
    const e = drawDailyEvent({ ...newEstate([]), day: 45, gold: 11 });
    expect(resolveDailyEvent(e, [], "herbs")).toBe("Needs 12g");
    expect(resolveDailyEvent({ ...e, day: 46, pendingEvent: { id: "spring-seedfair", day: 46 } }, [], "join")).toBeTypeOf("string");
  });

  it("requires a kitchen for the winter supper", () => {
    const e = drawDailyEvent({ ...newEstate([]), day: 315, rooms: {} });
    expect(resolveDailyEvent(e, [], "feast")).toBe("Needs Kitchen");
  });
});