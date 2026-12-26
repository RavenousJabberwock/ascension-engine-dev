import { describe, expect, it, vi } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay, type EstateState } from "./estate";
import { childStatus } from "./family";
import { setUpbringing, advanceUpbringing } from "./upbringing";
import { advanceCadets, cadetMissing, foundCadetBranch } from "./cadets";
import { settleDynasty, nextHeir } from "./dynasty";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { gameStore } from "../state/store";
import { buyBond } from "./exchange";

bootstrapRegistries();
const fixture = () => {
  const head = createCharacter({ name: "Founder", age: 40 });
  const elder = createCharacter({ name: "Elder", age: 25 });
  const younger = createCharacter({ name: "Younger", age: 20 });
  const child = createCharacter({ name: "Little", age: 6, statusEffects: [childStatus()] });
  head.kinship.childIds = [elder.id, younger.id, child.id];
  for (const c of [elder, younger, child]) c.kinship.parentIds = [head.id];
  const party = [head, elder, younger, child];
  const estate = { ...newEstate(party.map((c) => c.id)), gold: 901, rooms: { "guest-room": 3 }, defense: { perfect: true } };
  return { head, elder, younger, child, party, estate };
};
const asEstate = (r: ReturnType<typeof setUpbringing>) => { if (typeof r === "string") throw new Error(r); return r; };

describe("childhood upbringing", () => {
  it("charges 40g and grants one intellect at an annual lesson", () => {
    const f = fixture();
    const e = asEstate(setUpbringing(f.estate, f.child, "letters"));
    const r = advanceUpbringing(e, [f.child], [{ ...f.child, age: 7 }]);
    expect(r.estate.gold).toBe(861);
    expect(r.party[0]?.abilities.intellect).toBe(f.child.abilities.intellect + 1);
    expect(r.estate.upbringing?.[f.child.id]?.gained).toBe(1);
  });
  it("does not teach before age six or again on an ordinary day", () => {
    const f = fixture(); const child = { ...f.child, age: 4 };
    const e = asEstate(setUpbringing(f.estate, child, "letters"));
    expect(advanceUpbringing(e, [child], [{ ...child, age: 5 }]).estate.gold).toBe(901);
    expect(advanceUpbringing(e, [child], [child]).party[0]?.abilities).toEqual(child.abilities);
  });
  it("skips unpaid lessons without taking gold or awarding ability", () => {
    const f = fixture();
    const e = asEstate(setUpbringing({ ...f.estate, gold: 39 }, f.child, "letters"));
    const r = advanceUpbringing(e, [f.child], [{ ...f.child, age: 7 }]);
    expect(r.estate.gold).toBe(39);
    expect(r.party[0]?.abilities).toEqual(f.child.abilities);
    expect(r.estate.log[0]?.text).toContain("could not pay");
  });
  it("free roaming costs nothing and grants agility", () => {
    const f = fixture(); const e = asEstate(setUpbringing({ ...f.estate, gold: 0 }, f.child, "free-roaming"));
    const r = advanceUpbringing(e, [f.child], [{ ...f.child, age: 7 }]);
    expect(r.estate.gold).toBe(0);
    expect(r.party[0]?.abilities.agility).toBe(f.child.abilities.agility + 1);
  });
  it("caps gains at six across changes and pauses", () => {
    const f = fixture();
    let e: EstateState = { ...f.estate, upbringing: { [f.child.id]: { id: "letters", gained: 6 } } };
    e = asEstate(setUpbringing(e, f.child));
    e = asEstate(setUpbringing(e, f.child, "squire-drills"));
    const r = advanceUpbringing(e, [f.child], [{ ...f.child, age: 7 }]);
    expect(r.estate.upbringing?.[f.child.id]?.gained).toBe(6);
    expect(r.party[0]?.abilities).toEqual(f.child.abilities);
    expect(r.estate.gold).toBe(901);
  });
  it("allows the final lesson at sixteen but no adult tuition", () => {
    const f = fixture(); const child = { ...f.child, age: 15 };
    const e = asEstate(setUpbringing(f.estate, child, "letters"));
    const r = advanceUpbringing(e, [child], [{ ...child, age: 16, statusEffects: [] }]);
    expect(r.party[0]?.abilities.intellect).toBe(child.abilities.intellect + 1);
    expect(r.estate.upbringing?.[child.id]?.id).toBe("");
    expect(typeof setUpbringing(e, f.elder, "letters")).toBe("string");
  });
  it("new-year sleep commits the lesson and does not repeat it on the next dawn", () => {
    const f = fixture(); const before = { ...f.estate, day: 360 };
    const e = asEstate(setUpbringing(before, f.child, "letters"));
    const r = endDay(e, f.party);
    const child = r.party.find((c) => c.id === f.child.id)!;
    expect(child.age).toBe(7);
    expect(child.abilities.intellect).toBe(f.child.abilities.intellect + 1);
    const next = endDay(r.estate, r.party);
    expect(next.party.find((c) => c.id === child.id)?.abilities.intellect).toBe(child.abilities.intellect);
    expect(next.estate.upbringing?.[child.id]?.gained).toBe(1);
  });
});

describe("cadet households and partition", () => {
  it("costs an endowment, frees the member, clears heir and returns their gear once", () => {
    const f = fixture(); f.younger.equipment = { mainHand: "iron-dagger" };
    const e = { ...f.estate, assignments: { [f.younger.id]: "farm" }, dynasty: { memorials: [], successions: [], designatedHeirId: f.younger.id } };
    const r = foundCadetBranch(e, f.party, f.younger.id, 200);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(701);
    expect(r.party.map((c) => c.id)).not.toContain(f.younger.id);
    expect(r.estate.dynasty?.designatedHeirId).toBeUndefined();
    expect(r.estate.assignments?.[f.younger.id]).toBeUndefined();
    expect(r.estate.energy[f.younger.id]).toBeUndefined();
    expect(r.estate.inventory["iron-dagger"]).toBe(1);
    expect(typeof foundCadetBranch(r.estate, r.party, f.younger.id, 200)).toBe("string");
    expect(r.estate.dynasty?.branches?.[0]).toMatchObject({ id: f.younger.id, endowment: 200 });
  });
  it("rejects minors, outsiders, the head, bad amounts and a household spouse", () => {
    const f = fixture(); const outsider = createCharacter({ name: "Guest", age: 24 });
    expect(cadetMissing(f.estate, f.party, f.head, 200)).toContain("head");
    expect(cadetMissing(f.estate, f.party, f.child, 200)).toContain("adults");
    expect(cadetMissing(f.estate, [...f.party, outsider], outsider, 200)).toContain("child or sibling");
    for (const amount of [199, 5001, 201.5, NaN]) expect(cadetMissing(f.estate, f.party, f.younger, amount)).not.toBeNull();
    f.younger.kinship.spouseIds = [f.elder.id];
    expect(cadetMissing(f.estate, f.party, f.younger, 200)).toContain("spouse");
  });
  it("pays 5% every thirty days with no duplicate settlement on reload", () => {
    const f = fixture(); const r = foundCadetBranch(f.estate, f.party, f.younger.id, 200);
    if (typeof r === "string") throw new Error(r);
    expect(advanceCadets({ ...r.estate, day: 30 }).gold).toBe(701);
    const due = advanceCadets({ ...r.estate, day: 31 });
    expect(due.gold).toBe(711);
    expect(advanceCadets(JSON.parse(JSON.stringify(due))).gold).toBe(711);
    expect(advanceCadets({ ...due, day: 91 }).gold).toBe(731);
  });
  it("splits gold but not property, keeps minors and preserves succession and memorials", () => {
    const f = fixture(); f.head.age = f.head.maxLifespan + 3;
    const e = { ...f.estate, dynasty: { lawId: "partition", memorials: [], successions: [] } };
    expect(nextHeir(e, f.party)?.id).toBe(f.elder.id);
    const r = settleDynasty(e, f.party);
    expect(r.party.map((c) => c.id)).toEqual([f.elder.id, f.child.id]);
    expect(r.estate.gold).toBe(451);
    expect(r.estate.rooms).toEqual(e.rooms);
    expect(r.estate.dynasty?.branches?.[0]).toMatchObject({ id: f.younger.id, endowment: 450, partition: true });
    expect(r.estate.dynasty?.memorials.map((m) => m.id)).toEqual([f.head.id]);
    expect(r.estate.dynasty?.successions[0]).toMatchObject({ heirId: f.elder.id, lawId: "partition" });
    expect(settleDynasty(r.estate, r.party).estate.gold).toBe(451);
    expect(settleDynasty(r.estate, r.party).estate.dynasty?.branches).toHaveLength(1);
  });
  it("chosen heir overrides elder while other adult children form branches", () => {
    const f = fixture(); f.head.age = f.head.maxLifespan + 3;
    const e = { ...f.estate, dynasty: { lawId: "partition", designatedHeirId: f.younger.id, memorials: [], successions: [] } };
    const r = settleDynasty(e, f.party);
    expect(r.party[0]?.id).toBe(f.younger.id);
    expect(r.estate.dynasty?.branches?.[0]?.id).toBe(f.elder.id);
    expect(r.estate.dynasty?.successions[0]?.chosen).toBe(true);
  });
  it("zero-gold partition does not create money from an unfunded branch", () => {
    const f = fixture(); f.head.age = f.head.maxLifespan + 3;
    const r = settleDynasty({ ...f.estate, gold: 0, dynasty: { lawId: "partition", memorials: [], successions: [] } }, f.party);
    expect(advanceCadets({ ...r.estate, day: 31 }).gold).toBe(0);
  });
  it("legacy laws leave the purse and other children in the main house", () => {
    const f = fixture(); f.head.age = f.head.maxLifespan + 3;
    const r = settleDynasty(f.estate, f.party);
    expect(r.estate.gold).toBe(901);
    expect(r.party.map((c) => c.id)).toContain(f.younger.id);
    expect(r.estate.dynasty?.branches).toBeUndefined();
  });
  it("a shared dawn pays bond and cadet tribute before collecting a loan and completing passage", () => {
    const f = fixture();
    const r = foundCadetBranch(f.estate, f.party, f.younger.id, 200);
    if (typeof r === "string") throw new Error(r);
    const bought = buyBond(r.estate, "crown-short", 100);
    if (typeof bought === "string") throw new Error(bought);
    const before: EstateState = { ...bought, day: 30, gold: 0,
      defense: { ...bought.defense, lastRaidDay: 31 }, // Isolate settlement from random raid rewards.
      lending: { history: [], loan: { principal: 100, owed: 100, rate: 0.01, takenDay: 1, dueDay: 31, lastDay: 30 } },
      travel: { regionId: "hearthlands", visited: ["hearthlands"], history: [], voyage: { passageId: "test", from: "hearthlands", to: "sunreach", departedDay: 28, arrivalDay: 31, fare: 0 } },
    };
    // The perfect-defence fixture can otherwise earn random raid spoils.
    const random = vi.spyOn(Math, "random").mockReturnValue(0.99);
    let dawn: ReturnType<typeof endDay>;
    try { dawn = endDay(before, r.party); } finally { random.mockRestore(); }
    expect(dawn.estate.lending?.loan).toBeUndefined();
    expect(dawn.estate.lending?.repaid).toBe(1);
    expect(dawn.estate.lending?.defaults ?? 0).toBe(0);
    expect(dawn.estate.gold).toBe(13); // 104g bond + 10g tribute - 101g loan, manor net clamped to zero first.
    expect(dawn.estate.travel?.regionId).toBe("sunreach");
    expect(dawn.estate.travel?.voyage).toBeUndefined();
    expect(dawn.estate.exchange?.bonds).toHaveLength(0);
    expect(dawn.estate.dynasty?.branches?.[0]?.lastTributeDay).toBe(31);
  });
  it("portable saves retain branches, tribute dates and childhood gains", () => {
    const f = fixture();
    const r = foundCadetBranch(asEstate(setUpbringing(f.estate, f.child, "letters")), f.party, f.younger.id, 200);
    if (typeof r === "string") throw new Error(r);
    const file = buildSaveFile(gameStore.getState().game, f.party, null, r.estate.day, { estate: r.estate, partyIds: r.party.map((c) => c.id) });
    const loaded = importFromJson(exportToJson(file));
    expect(loaded.estate?.upbringing).toEqual(r.estate.upbringing);
    expect(loaded.estate?.dynasty?.branches).toEqual(r.estate.dynasty?.branches);
    expect(loaded.partyIds).not.toContain(f.younger.id);
  });
});
