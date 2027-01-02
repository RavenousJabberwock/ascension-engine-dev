import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate, endDay, type EstateState } from "./estate";
import { boardPassage, travelFor } from "./travel";
import { boardPortCargo } from "./portTrade";
import { buyVessel } from "./vessels";
import { activePeril, advanceVoyageHazard, answerVoyageHazard, hazardBlocked, HAZARD_CHANCE, perilsMet, rollVoyageHazard, voyageHazards } from "./voyageHazards";
import { morningDesk } from "./morningDesk";
import { validateModPack } from "./mods";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";

bootstrapRegistries();
const party = [createCharacter({ name: "Mira" }), createCharacter({ name: "Rowan" })];
const fresh = (gold = 10000): EstateState => ({ ...newEstate(party.map((c) => c.id)), gold });
const ok = <T,>(e: T | string): T => { if (typeof e === "string") throw Error(e); return e; };
/** Scripted draws: chance, which hazard, which day. */
const draws = (...values: number[]) => () => values.shift() ?? 0;
const shipHazards = () => voyageHazards().filter((h) => h.kind === "ship");
const pick = (id: string) => (shipHazards().findIndex((h) => h.id === id) + 0.5) / shipHazards().length;
const stressOf = (list: typeof party) => list.map((c) => c.psyche.stress);

describe("perils of the crossing", () => {
  it("ships every bundled hazard with a free default so no voyage can strand the household", () => {
    expect(voyageHazards().length).toBe(registries.all("voyageHazards").length);
    expect(voyageHazards().length).toBeGreaterThanOrEqual(6);
    for (const h of voyageHazards()) expect((h.options.find((o) => o.id === h.default)?.gold ?? 0)).toBeGreaterThanOrEqual(0);
  });
  it("rolls at most once at boarding, by vessel kind, and never on a calm draw", () => {
    expect(rollVoyageHazard("ship", 1, 2, () => HAZARD_CHANCE)).toBeUndefined();
    expect(ok(boardPassage(fresh(), "pearl-cutter", () => 1)).travel?.voyage?.hazard).toBeUndefined();
    const sea = rollVoyageHazard("ship", 1, 4, draws(0, 0, 0.99));
    expect(sea?.day).toBe(4);
    expect(shipHazards().some((h) => h.id === sea?.id)).toBe(true);
    const sky = rollVoyageHazard("airship", 5, 1, draws(0, 0));
    expect(sky?.day).toBe(5);
    expect(voyageHazards().find((h) => h.id === sky?.id)?.kind).toBe("airship");
  });
  it("stays hidden until its day and then asks for orders on the desk", () => {
    const e = ok(boardPassage(fresh(), "sunreach-clipper", draws(0, pick("black-sails"), 0.5)));
    const day = e.travel?.voyage?.hazard?.day ?? 0;
    expect(day).toBeGreaterThan(e.day);
    expect(activePeril(e)).toBeUndefined();
    expect(morningDesk(e, party).some((i) => i.id === "voyage-peril")).toBe(false);
    expect(answerVoyageHazard(e, party, "toll")).toBe("No peril is awaiting your orders.");
    const met = { ...e, day };
    expect(activePeril(met)?.name).toBe("Black Sails Astern");
    expect(morningDesk(met, party).find((i) => i.id === "voyage-peril")?.urgent).toBe(true);
  });
  it("applies the chosen order exactly once", () => {
    const e = ok(boardPassage(fresh(), "pearl-cutter", draws(0, pick("black-sails"), 0)));
    const met = { ...e, day: 2 };
    const paid = ok(answerVoyageHazard(met, party, "toll"));
    expect(paid.estate.gold).toBe(met.gold - 60);
    expect(paid.estate.travel?.voyage?.arrivalDay).toBe(met.travel?.voyage?.arrivalDay);
    expect(stressOf(paid.party)).toEqual(stressOf(party));
    expect(answerVoyageHazard(paid.estate, paid.party, "toll")).toBe("No peril is awaiting your orders.");
    expect(perilsMet(paid.estate)).toBe(1);
    const stood = ok(answerVoyageHazard(met, party, "stand"));
    expect(stood.estate.gold).toBe(met.gold);
    expect(stressOf(stood.party)).toEqual(stressOf(party).map((s) => Math.min(100, s + 15)));
  });
  it("blocks orders the purse cannot cover but always leaves a free one", () => {
    const e = ok(boardPassage(fresh(40), "pearl-cutter", draws(0, pick("black-sails"), 0)));
    const met = { ...e, day: 2 };
    expect(met.gold).toBe(0);
    expect(answerVoyageHazard(met, party, "toll")).toBe("Needs 60g");
    expect(activePeril(met)?.options.filter((o) => !hazardBlocked(met, o)).length).toBeGreaterThanOrEqual(1);
    expect(ok(answerVoyageHazard(met, party, "flee")).estate.gold).toBe(0);
  });
  it("delays arrival and trims cargo payment before the cargo is paid", () => {
    const owned = ok(buyVessel(fresh(), "deepwater-galleon"));
    const e = ok(boardPortCargo(owned, "sunreach-clipper", 10, 0, draws(0, pick("black-sails"), 0)));
    const voyage = ok(e.travel?.voyage ?? "no voyage"), revenue = voyage.cargo?.revenue ?? 0;
    expect(voyage.hazard?.day).toBe(e.day + 1);
    const fled = ok(answerVoyageHazard({ ...e, day: e.day + 1 }, party, "flee"));
    expect(fled.estate.travel?.voyage?.arrivalDay).toBe(voyage.arrivalDay + 1);
    expect(fled.estate.travel?.voyage?.cargo?.revenue).toBe(revenue - Math.floor(revenue * 0.25));
  });
  it("takes the free default at the next dawn when no orders are given, before landing", () => {
    const boarded = ok(boardPassage(fresh(), "pearl-cutter", draws(0, pick("shoal-squall"), 0)));
    const arrival = boarded.travel?.voyage?.arrivalDay ?? 0;
    const day2 = endDay(boarded, party);
    expect(activePeril(day2.estate)?.id).toBe("shoal-squall");
    const day3 = endDay(day2.estate, day2.party);
    const voyage = day3.estate.travel?.voyage;
    expect(voyage?.hazard?.resolved).toMatchObject({ optionId: "reef", unanswered: true });
    expect(voyage?.arrivalDay).toBe(arrival + 1);
    expect(travelFor(day3.estate).regionId).toBe("mainland");
    const again = advanceVoyageHazard(day3.estate, day3.party);
    expect(again.estate).toBe(day3.estate);
    const day4 = endDay(day3.estate, day3.party);
    expect(travelFor(day4.estate).regionId).toBe("tideglass");
    expect(travelFor(day4.estate).history[0]?.hazard?.resolved?.optionId).toBe("reef");
    expect(perilsMet(day4.estate)).toBe(1);
  });
  it("lets a becalmed cargo miss a loan due on the original arrival day, while a tow keeps the schedule", () => {
    const owned = ok(buyVessel(fresh(6000), "deepwater-galleon"));
    const sailing = ok(boardPortCargo(owned, "pearl-cutter", 30, 0, draws(0, pick("becalmed"))));
    expect(sailing.travel?.voyage?.hazard?.day).toBe(sailing.day);
    const due = (e: EstateState, gold: number): EstateState => ({ ...e, gold, lending: { history: [], loan: { principal: 50, owed: 100, takenDay: 1, dueDay: 2, lastDay: 1, rate: 0.01 } } });
    const towed = ok(answerVoyageHazard(sailing, party, "tow"));
    expect(towed.estate.gold).toBe(sailing.gold - 30);
    const onTime = endDay(due(towed.estate, 0), towed.party).estate;
    expect(onTime.travel?.regionId).toBe("tideglass");
    expect(onTime.lending?.repaid).toBe(1);
    const waited = ok(answerVoyageHazard(sailing, party, "wait"));
    expect(waited.estate.travel?.voyage?.arrivalDay).toBe(sailing.day + 2);
    const late = endDay(due(waited.estate, 0), waited.party).estate;
    expect(late.travel?.voyage?.cargo?.settledDay).toBeUndefined();
    expect(late.lending?.defaults).toBe(1);
    expect(endDay(late, waited.party).estate.travel?.history[0]?.cargo?.settledDay).toBe(3);
  });
  it("survives export, import and reload without rerolling", () => {
    const e = ok(boardPassage(fresh(), "sunreach-clipper", draws(0, pick("becalmed"), 0)));
    const json = exportToJson(buildSaveFile({ ...initialGameState, phase: "playing" }, party, null, e.day, { partyIds: party.map((c) => c.id), estate: e }));
    const loaded = importFromJson(json).estate;
    expect(loaded?.travel?.voyage?.hazard).toEqual(e.travel?.voyage?.hazard);
    const calm: EstateState = JSON.parse(JSON.stringify(ok(boardPassage(fresh(), "pearl-cutter", () => 1))));
    expect(advanceVoyageHazard(calm, party).estate).toBe(calm);
  });
  it("validates mod hazards", () => {
    const pack = (entry: Record<string, unknown>) => ({ format: "ascension-forge-mod", formatVersion: 1, id: "seas", name: "Seas", version: "1", description: "x", registries: { voyageHazards: [entry] } });
    const good = { id: "kraken", name: "Kraken", kind: "ship", description: "Arms.", default: "flee", options: [
      { id: "flee", label: "Flee", outcome: "Fled.", delay: 1 }, { id: "pay", label: "Feed it", outcome: "Fed.", gold: -5 }] };
    expect(() => validateModPack(pack(good))).not.toThrow();
    expect(() => validateModPack(pack({ ...good, default: "pay" }))).toThrow(/costs no gold/);
    expect(() => validateModPack(pack({ ...good, kind: "cart" }))).toThrow(/ship or airship/);
    expect(() => validateModPack(pack({ ...good, options: [good.options[0]] }))).toThrow(/two to four/);
  });
});
import { doJob } from "./estate";
import { startJobBattle } from "./adventure";
import { jobBlocked } from "./jobs";
describe("shared town-job rules", () => {
  it("refuses a tired worker the same way for ordinary work and for fighting", () => {
    const job = registries.all("jobs").find((j) => j["battle"])!;
    const c = party[0]!;
    const tired = { ...fresh(), energy: { [c.id]: 0 } };
    const reason = `${c.name} is too tired.`;
    expect(jobBlocked(tired, c, job)).toBe(reason);
    expect(doJob(tired, c, job)).toBe(reason);
    expect(startJobBattle(tired, c, job.id)).toBe(reason);
    expect(jobBlocked(fresh(), c, job)).toBeNull();
  });
});
