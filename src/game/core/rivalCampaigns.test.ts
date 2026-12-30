import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { newEstate, type EstateState } from "./estate";
import { createCharacter } from "./entities";
import { advanceRivalMoves, respondToRival, rivalMoveConsequence } from "./rivalMoves";
import { envoyBlocked, pactActive, pactBlocked, rivalHostility, rivalStance, sendRivalEnvoy, signRivalPact } from "./rivalCampaigns";
import { schemeAgainst, rivalPriceMultiplier } from "./rivals";
import { morningDesk } from "./morningDesk";
import { initialGameState } from "../engine/types";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { EXAMPLE_MOD, validateModPack } from "./mods";
bootstrapRegistries();
const c = createCharacter({ id: "head", name: "Arlen" });
const id = "house-varrow";
const base = (hostility = 0): EstateState => ({ ...newEstate([c.id]), day: 31, gold: 400, rooms: {}, defense: { perfect: true }, politics: { influence: 100, factions: {} }, rivals: { [id]: { setback: 0, hostility } }, governance: { totalIncome: 0, holdings: { "greenmere-fields": { level: 1, policyId: "stewardship", unrest: 30, acquiredDay: 1 } } } });
const result = (e: EstateState | string): EstateState => { if (typeof e === "string") throw new Error(e); return e; };
const round = (e: EstateState) => importFromJson(exportToJson(buildSaveFile(initialGameState, [c], null, e.day, { estate: e, partyIds: [c.id] }))).estate!;
describe("connected rival campaigns", () => {
  it("loads older records as Wary with normal damage and no pact", () => {
    const e = { ...base(), rivals: { [id]: { setback: 10 } } };
    expect(rivalHostility(e, id)).toBe(0); expect(rivalStance(e, id).name).toBe("Wary");
    expect(pactActive(e, id)).toBe(false);
    expect(advanceRivalMoves(e).rivalMoves?.pending?.severity).toBe(1);
  });
  it("takes stances and damage multipliers from content at each boundary", () => {
    expect([0, 24, 25, 49, 50, 74, 75, 100].map(n => rivalStance(base(n), id).name)).toEqual(["Wary", "Wary", "Open rivalry", "Open rivalry", "Blood feud", "Blood feud", "Vendetta", "Vendetta"]);
    expect(advanceRivalMoves(base(50)).rivalMoves?.pending?.severity).toBe(1.5);
    expect(rivalMoveConsequence(advanceRivalMoves(base(50)).rivalMoves!.pending!)).toBe("Greenmere Fields: +18 unrest");
  });
  it("counterplay deepens the grudge; mediation, refusal and expiry each move it separately", () => {
    const pending = advanceRivalMoves(base(30));
    expect(result(respondToRival(pending, "counter")).rivals?.[id]?.hostility).toBe(45);
    expect(result(respondToRival(pending, "negotiate")).rivals?.[id]?.hostility).toBe(20);
    expect(result(respondToRival(pending, "refuse")).rivals?.[id]?.hostility).toBe(35);
    expect(advanceRivalMoves({ ...pending, day: 35 }).rivals?.[id]?.hostility).toBe(40);
  });
  it("caps grudge changes at zero and 100", () => {
    expect(result(respondToRival(advanceRivalMoves(base()), "negotiate")).rivals?.[id]?.hostility).toBe(0);
    expect(result(respondToRival(advanceRivalMoves(base(99)), "refuse")).rivals?.[id]?.hostility).toBe(100);
  });
  it("feuding houses press ahead of rotation, but still observe the fourteen-day interval", () => {
    const e = { ...base(50), rooms: { kitchen: 8 }, rivals: { [id]: { setback: 0, hostility: 50, lastMoveDay: 30 }, "house-morrow": { setback: 0 } } };
    expect(advanceRivalMoves(e).rivalMoves?.pending?.rivalId).toBe(id);
    const done = result(respondToRival(advanceRivalMoves(e), "counter"));
    expect(advanceRivalMoves({ ...done, day: 44 }).rivalMoves?.pending).toBeUndefined();
    expect(advanceRivalMoves({ ...done, day: 45 }).rivalMoves?.pending?.rivalId).toBe(id);
  });
  it("locks the stronger target, text and damage for settlement even if the grudge later cools", () => {
    const pending = advanceRivalMoves(base(50));
    const cooled = { ...pending, rivals: { [id]: { setback: 0, hostility: 0 } } };
    const done = result(respondToRival(cooled, "refuse"));
    expect(done.governance?.holdings["greenmere-fields"]?.unrest).toBe(48);
    expect(respondToRival(done, "refuse")).toBe("No rival challenge awaits an answer.");
  });
  it("doubles vendetta damage and exposes an authored reckoning to humble the house", () => {
    const pending = advanceRivalMoves(base(75));
    expect(pending.rivalMoves?.pending).toMatchObject({ name: "The Border Reckoning", reckoning: true, severity: 2 });
    expect(result(respondToRival(pending, "refuse")).governance?.holdings["greenmere-fields"]?.unrest).toBe(54);
    const done = result(respondToRival(pending, "counter"));
    expect(done.rivals?.[id]).toMatchObject({ hostility: 25, setback: 40 });
    expect(done.politics?.influence).toBe(90); expect(done.governance).toEqual(pending.governance);
  });
  it("applies stronger council and prestige consequences without removing alliances or going negative", () => {
    const council: EstateState = { ...base() };
    delete council.governance;
    council.politics = { influence: 100, factions: { crown: { standing: 70, allied: true } } };
    council.rivals = { "house-lisle": { setback: 0, hostility: 75 } };
    const done = result(respondToRival(advanceRivalMoves(council), "refuse"));
    expect(done.politics?.factions["crown"]).toEqual({ standing: 50, allied: true });
    const prestige = { ...base(), rooms: { kitchen: 8 }, rivals: { "house-morrow": { setback: 0, hostility: 75 } }, politics: { influence: 10, factions: {} } };
    expect(result(respondToRival(advanceRivalMoves(prestige), "refuse")).politics?.influence).toBe(0);
  });
  it("a peace envoy costs 50g and removes 15 hostility, preserving all history", () => {
    const e = base(30); e.rivals![id] = { setback: 12, hostility: 30, lastOutcome: "Past challenge", lastMoveDay: 20, pactUntilDay: 45 };
    const done = result(sendRivalEnvoy(e, id));
    expect(done.gold).toBe(350); expect(e.gold).toBe(400);
    expect(done.rivals?.[id]).toMatchObject({ hostility: 15, lastEnvoyDay: 31, lastOutcome: "Past challenge", lastMoveDay: 20, setback: 12, pactUntilDay: 45 });
    expect(sendRivalEnvoy(done, id)).toBe("They will receive another envoy on Day 38.");
    expect(result(sendRivalEnvoy({ ...done, day: 38 }, id)).rivals?.[id]?.hostility).toBe(0);
  });
  it("blocks envoys without gold, for unknown houses, without a grudge and during their pending challenge", () => {
    expect(envoyBlocked({ ...base(30), gold: 49 }, id)).toBe("Requires 50 gold.");
    expect(envoyBlocked(base(30), "missing")).toBe("Unknown house.");
    expect(envoyBlocked(base(), id)).toBe("There is no grudge to soothe.");
    expect(envoyBlocked(advanceRivalMoves(base(30)), id)).toBe("Answer their challenge first.");
  });
  it("a pact costs 15 influence and holds through day 61, then permits the next challenge", () => {
    const e = result(signRivalPact(base(), id));
    expect(e.politics?.influence).toBe(85); expect(e.rivals?.[id]?.pactUntilDay).toBe(61);
    expect(advanceRivalMoves({ ...e, day: 61 }).rivalMoves?.pending).toBeUndefined();
    expect(advanceRivalMoves({ ...e, day: 62 }).rivalMoves?.pending?.rivalId).toBe(id);
    expect(signRivalPact(e, id)).toBe("A pact already holds through Day 61.");
  });
  it("blocks pacts during rivalry, pending challenges and inadequate influence, but not at hostility 24", () => {
    expect(pactBlocked(base(25), id)).toBe("They refuse while hostility is above 24.");
    expect(pactBlocked(base(24), id)).toBeUndefined();
    expect(pactBlocked(advanceRivalMoves(base()), id)).toBe("Answer their challenge first.");
    expect(pactBlocked({ ...base(), politics: { influence: 14, factions: {} } }, id)).toBe("Requires 15 influence.");
  });
  it("pacts suppress only their own house, not other challenges or market pressure", () => {
    const e = result(signRivalPact({ ...base(), rooms: { kitchen: 8 } }, id));
    expect(advanceRivalMoves(e).rivalMoves?.pending?.rivalId).toBe("house-morrow");
    expect(rivalPriceMultiplier(e)).toBe(rivalPriceMultiplier({ ...e, rivals: {} }));
  });
  it("ordinary rumours add 10 hostility; betraying a pact adds 25 once and preserves campaign history", () => {
    const ordinary = result(schemeAgainst(base(), id));
    expect(ordinary.rivals?.[id]?.hostility).toBe(10);
    const pact = result(signRivalPact(base(), id));
    const broken = result(schemeAgainst(pact, id));
    expect(broken.gold).toBe(360); expect(broken.rivals?.[id]).toMatchObject({ hostility: 25, setback: 20 });
    expect(pactActive(broken, id)).toBe(false); expect(broken.rivals?.[id]?.pactUntilDay).toBeUndefined();
    expect(typeof schemeAgainst(broken, id)).toBe("string");
    expect(result(schemeAgainst({ ...broken, day: 32 }, id)).rivals?.[id]?.hostility).toBe(35);
  });
  it("does not call a rumour after an expired pact a betrayal", () => {
    const e = { ...result(signRivalPact(base(), id)), day: 62 };
    expect(result(schemeAgainst(e, id)).rivals?.[id]?.hostility).toBe(10);
  });
  it("round-trips grudges, pacts and locked reckonings without repeat settlement or lost history", () => {
    const pending = round(advanceRivalMoves(base(75)));
    expect(advanceRivalMoves(pending)).toEqual(pending);
    const done = round(result(respondToRival(pending, "counter")));
    expect(done.rivals?.[id]).toMatchObject({ hostility: 25, setback: 40 });
    expect(respondToRival(done, "counter")).toBe("No rival challenge awaits an answer.");
    const envoy = result(sendRivalEnvoy(done, id));
    const pact = round(result(signRivalPact(envoy, id)));
    expect(pact.rivals?.[id]).toMatchObject({ hostility: 10, setback: 40, lastEnvoyDay: 31, pactUntilDay: 61 });
  });
  it("shows campaign status and pact expiry on the desk and preserves unrelated visitors", () => {
    const e = result(signRivalPact({ ...base(), pendingEvent: { id: "greenmere-water-rights", day: 31 } }, id));
    const item = morningDesk(e, [c]).find(i => i.id === `rival-${id}`);
    expect(item).toMatchObject({ view: "politics", action: "Manage rival campaign" });
    expect(item?.detail).toContain("Pact holds through Day 61");
    expect(e.pendingEvent).toEqual({ id: "greenmere-water-rights", day: 31 });
    expect(morningDesk(base(50), [c]).find(i => i.id === `rival-${id}`)?.urgent).toBe(true);
  });
  it("accepts legacy mod maneuvers without reckonings and bounds modded stance severity", () => {
    const r = registries.get("rivals", id)!;
    const maneuver = { kind: "land", name: "An old challenge", description: "Legacy" };
    const pack = { ...EXAMPLE_MOD, scripts: [], registries: { rivals: [{ ...r, maneuver }] } };
    expect(validateModPack(pack).registries?.rivals).toHaveLength(1);
    expect(() => validateModPack({ ...pack, registries: { rivalStances: [{ id: "bad", name: "Bad", hostility: 50, severity: 10, description: "Bad" }] } })).toThrow("severity");
  });
});
