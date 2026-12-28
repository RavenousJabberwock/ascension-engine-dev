import { describe, expect, it, vi } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, endDay, type EstateState } from "./estate";
import { createCharacter } from "./entities";
import { advanceCadets, cadetMood, cadetTribute } from "./cadets";
import { advanceCadetAppeals, respondToCadet, sendCadetGift, cadetResponseBlocked, cadetAppealDefs } from "./cadetAppeals";
import { morningDesk } from "./morningDesk";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";
import { validateModPack, EXAMPLE_MOD } from "./mods";

bootstrapRegistries();
const head = createCharacter({ id: "head", name: "Arlen" });
const base = (): EstateState => ({ ...newEstate([head.id]), day: 21, rooms: {}, gold: 200, defense: { perfect: true }, politics: { influence: 20, factions: {} },
  dynasty: { memorials: [], successions: [], branches: [{ id: "a", name: "Cadet house of Bryn", founderName: "Bryn", day: 1, lastTributeDay: 1, endowment: 200 }] } });
const asEstate = (e: EstateState | string) => { if (typeof e === "string") throw new Error(e); return e; };
const asked = () => advanceCadetAppeals(base());
const answer = (e: EstateState, action: "grant" | "compromise" | "refuse") => asEstate(respondToCadet(e, action));
const branch = (e: EstateState) => e.dynasty?.branches?.[0];

describe("cadet-house appeals", () => {
  it("waits 20 days after founding and leaves old saves without branches alone", () => {
    expect(advanceCadetAppeals({ ...base(), day: 20 }).cadetAppeals?.pending).toBeUndefined();
    const e = newEstate([head.id]); expect(advanceCadetAppeals(e)).toBe(e);
  });
  it("locks named targets, costs and a five-day deadline and never rerolls", () => {
    const e = base(), next = advanceCadetAppeals(e);
    expect(next.cadetAppeals?.pending).toMatchObject({ branchId: "a", name: "A Lean Winter", startedDay: 21, dueDay: 26, grant: { gold: 50 }, compromise: { gold: 25 } });
    expect(next.cadetAppeals?.pending?.description).toContain("Bryn");
    expect(advanceCadetAppeals(JSON.parse(JSON.stringify(next)))).toEqual(next);
    expect(e.cadetAppeals).toBeUndefined();
  });
  it("prices relief against the actual endowment with a minimum", () => {
    const e = base(); e.dynasty!.branches![0]!.endowment = 1000;
    const a = advanceCadetAppeals(e).cadetAppeals?.pending;
    expect(a?.grant.gold).toBe(200); expect(a?.compromise.gold).toBe(100);
    expect(asked().cadetAppeals?.pending?.grant.gold).toBe(50);
  });
  it("full relief costs 50g, gains 15 ties, adds 25g capital and cannot settle twice", () => {
    const e = asked(), next = answer(e, "grant");
    expect(next.gold).toBe(150); expect(branch(next)).toMatchObject({ endowment: 225, ties: 15 });
    expect(cadetTribute(branch(next)!)).toBe(11);
    expect(next.cadetAppeals?.pending).toBeUndefined(); expect(typeof respondToCadet(next, "grant")).toBe("string");
    expect(e.gold).toBe(200);
  });
  it("compromise costs 25g and gains 5 ties without increasing capital", () => {
    const next = answer(asked(), "compromise"); expect(next.gold).toBe(175);
    expect(branch(next)).toMatchObject({ endowment: 200, ties: 5 });
  });
  it("refusal is free and clamps ties without deleting history", () => {
    const e = asked(); e.dynasty!.branches![0]!.ties = -95; e.dynasty!.branches![0]!.partition = true;
    const next = answer(e, "refuse"); expect(next.gold).toBe(e.gold);
    expect(branch(next)).toMatchObject({ ties: -100, partition: true, lastAppealDay: 21 });
    expect(branch(next)?.lastOutcome).toContain("You declined");
  });
  it("blocks unaffordable paid responses but keeps refusal free", () => {
    const e = { ...asked(), gold: 0 };
    expect(cadetResponseBlocked(e, "grant")).toBe("Requires 50 gold.");
    expect(typeof respondToCadet(e, "compromise")).toBe("string");
    expect(answer(e, "refuse").gold).toBe(0);
  });
  it("accepts an answer on the deadline, then expires once the next dawn", () => {
    const e = { ...asked(), day: 26 }; expect(typeof respondToCadet(e, "grant")).not.toBe("string");
    expect(advanceCadetAppeals(e).cadetAppeals?.pending).toBeDefined();
    const expired = advanceCadetAppeals({ ...e, day: 27 });
    expect(branch(expired)?.ties).toBe(-15); expect(branch(expired)?.lastOutcome).toContain("unanswered");
    expect(advanceCadetAppeals(expired)).toEqual(expired);
    expect(typeof respondToCadet({ ...e, day: 27 }, "grant")).toBe("string");
  });
  it("never retargets or charges when a branch disappeared", () => {
    const e = asked(); e.dynasty!.branches = [];
    const next = answer(e, "grant"); expect(next.gold).toBe(200); expect(next.cadetAppeals?.pending).toBeUndefined();
  });
  it("rotates among the least recently active branches at least 21 days apart", () => {
    const e = base(); e.dynasty!.branches!.push({ id: "b", name: "Cadet house of Cora", founderName: "Cora", day: 1, endowment: 300, lastTributeDay: 1 });
    let next = answer(advanceCadetAppeals(e), "refuse");
    expect(advanceCadetAppeals({ ...next, day: 41 }).cadetAppeals?.pending).toBeUndefined();
    next = advanceCadetAppeals({ ...next, day: 42 }); expect(next.cadetAppeals?.pending?.branchId).toBe("b");
  });
  it("title sponsorship costs 8 influence and titles the branch once", () => {
    const e = base(); e.dynasty!.branches![0]!.appeals = 1;
    const next = answer(advanceCadetAppeals(e), "grant");
    expect(next.gold).toBe(200); expect(next.politics?.influence).toBe(12);
    expect(branch(next)).toMatchObject({ titled: true, ties: 20 });
    const later = advanceCadetAppeals({ ...next, day: 42 }); expect(later.cadetAppeals?.pending?.kind).toBe("feud");
  });
  it("title compromise does not award a patent and lacks-influence blocks sponsorship", () => {
    const e = base(); e.dynasty!.branches![0]!.appeals = 1;
    const pending = advanceCadetAppeals(e);
    expect(typeof respondToCadet({ ...pending, politics: { influence: 0, factions: {} } }, "grant")).toBe("string");
    const next = answer(pending, "compromise"); expect(next.gold).toBe(170); expect(branch(next)?.titled).toBeUndefined(); expect(branch(next)?.ties).toBe(5);
  });
  it("a boundary feud uses a real saved rival and preserves its other records", () => {
    const e = base(); e.dynasty!.branches![0]!.appeals = 2;
    const pending = advanceCadetAppeals(e), id = pending.cadetAppeals?.pending?.rivalId; expect(id).toBeDefined();
    pending.rivals = { [id!]: { setback: 5, lastMoveDay: 10, lastOutcome: "Old maneuver" } };
    const next = answer(pending, "grant");
    expect(next.politics?.influence).toBe(15); expect(next.rivals?.[id!]).toMatchObject({ setback: 15, lastMoveDay: 10, lastOutcome: "Old maneuver" });
    expect(branch(next)?.ties).toBe(15);
  });
  it("does not weaken a rival when a feud is arbitrated", () => {
    const e = base(); e.dynasty!.branches![0]!.appeals = 2;
    const next = answer(advanceCadetAppeals(e), "compromise"); expect(next.gold).toBe(160); expect(next.rivals).toBeUndefined();
  });
  it("gifts cost 50g and gain 10 ties once a day without answering the letter", () => {
    const pending = asked(), next = asEstate(sendCadetGift(pending, "a"));
    expect(next.gold).toBe(150); expect(branch(next)).toMatchObject({ ties: 10, lastGiftDay: 21 });
    expect(next.cadetAppeals).toEqual(pending.cadetAppeals); expect(typeof sendCadetGift(next, "a")).toBe("string");
    expect(branch(asEstate(sendCadetGift({ ...next, day: 22 }, "a")))?.ties).toBe(20);
    expect(typeof sendCadetGift({ ...pending, gold: 49 }, "a")).toBe("string");
    expect(typeof sendCadetGift(pending, "missing")).toBe("string");
  });
  it("legacy cordial kin pay unchanged tribute, devoted kin pay 25% more, estranged kin withhold", () => {
    const b = branch(base())!;
    expect(cadetMood(b)).toBe("cordial"); expect(cadetTribute(b)).toBe(10);
    expect(cadetTribute({ ...b, ties: 29 })).toBe(10); expect(cadetTribute({ ...b, ties: 30 })).toBe(13);
    expect(cadetTribute({ ...b, ties: -29 })).toBe(10); expect(cadetTribute({ ...b, ties: -30 })).toBe(0);
    const e = base(); e.day = 31; e.dynasty!.branches![0]!.ties = -30;
    const next = advanceCadets(e); expect(next.gold).toBe(200); expect(branch(next)?.lastTributeDay).toBe(31);
    expect(advanceCadets(next)).toEqual(next);
  });
  it("restoring ties never repays withheld tribute", () => {
    const e = base(); e.day = 31; e.dynasty!.branches![0]!.ties = -30;
    const withheld = advanceCadets(e), gift = asEstate(sendCadetGift(withheld, "a"));
    expect(cadetMood(branch(gift)!)).toBe("cordial");
    expect(advanceCadets(gift).gold).toBe(150);
    expect(advanceCadets({ ...gift, day: 61 }).gold).toBe(160);
  });
  it("dawn pays tribute at overnight ties before expiring a letter", () => {
    const e = asked(); e.day = 30; e.cadetAppeals!.pending!.dueDay = 30; e.dynasty!.branches![0]!.ties = -20;
    const random = vi.spyOn(Math, "random").mockReturnValue(0.99);
    try {
      const next = endDay(e, [head]).estate;
      expect(next.gold).toBe(210); expect(branch(next)?.ties).toBe(-35);
      expect(branch(next)?.lastTributeDay).toBe(31); expect(next.cadetAppeals?.pending).toBeUndefined();
    } finally { random.mockRestore(); }
  });
  it("visitors and rival challenges remain independent and the desk links to Family", () => {
    const e = base(); e.pendingEvent = { id: "wandering-merchant", day: 21 };
    const next = asked(); next.pendingEvent = e.pendingEvent;
    const before = next.pendingEvent;
    expect(answer(next, "grant").pendingEvent).toEqual(before);
    expect(morningDesk(next, [head]).find((x) => x.id === "cadet-appeal")).toMatchObject({ view: "family", action: "Answer your kin" });
    expect(morningDesk(base(), [head]).some((x) => x.id === "cadet-appeal")).toBe(false);
  });
  it("exports and imports the locked letter, ties and outcomes without resettling", () => {
    const e = asked(), save = buildSaveFile({ ...initialGameState, phase: "playing" }, [head], null, e.day, { partyIds: [head.id], estate: e, mods: [] });
    const loaded = importFromJson(exportToJson(save)); expect(loaded.estate?.cadetAppeals).toEqual(e.cadetAppeals);
    const settled = answer(loaded.estate!, "grant");
    const loadedAgain = importFromJson(exportToJson({ ...save, estate: settled }));
    expect(branch(loadedAgain.estate!)).toEqual(branch(settled)); expect(loadedAgain.estate?.gold).toBe(150);
    expect(advanceCadetAppeals(loadedAgain.estate!)).toEqual(settled);
  });
  it("accepts authored appeal mods and rejects unknown kinds or unsafe costs", () => {
    const d = cadetAppealDefs()[0]!;
    const pack = (entry: unknown) => ({ ...EXAMPLE_MOD, registries: { cadetAppeals: [entry] }, scripts: [] });
    expect(validateModPack(pack({ ...d, id: "relief" })).registries?.cadetAppeals).toHaveLength(1);
    expect(() => validateModPack(pack({ ...d, kind: "unknown" }))).toThrow();
    expect(() => validateModPack(pack({ ...d, grant: { ...d.grant, goldRate: 5 } }))).toThrow();
    expect(() => validateModPack(pack({ ...d, compromise: { ...d.compromise, influence: -1 } }))).toThrow();
  });
});
