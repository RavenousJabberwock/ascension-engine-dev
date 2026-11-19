import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { endDay, newEstate } from "./estate";
import { designateHeir, nextHeir, settleDynasty } from "./dynasty";
import { resolveDeaths } from "./ageing";
import { ADULT_AGE } from "./family";
import { exchangeFor } from "./exchange";

beforeAll(bootstrapRegistries);
const household = () => {
  const head = createCharacter({ name: "Founder", age: 82, maxLifespan: 80, isPlayer: true, equipment: { mainHand: "trinket" } });
  const eldest = createCharacter({ name: "Eldest", age: 30 });
  const chosen = createCharacter({ name: "Chosen", age: ADULT_AGE, isCompanion: true });
  head.kinship.childIds = [eldest.id, chosen.id];
  const party = [head, eldest, chosen];
  const estate = { ...newEstate(party.map((c) => c.id)), day: 360, gold: 1000, defense: { perfect: true } };
  return { party, estate, head, eldest, chosen };
};
describe("dynasty", () => {
  it("allows an adult chosen heir to precede the eldest child", () => {
    const { estate, party, chosen } = household();
    const result = designateHeir(estate, party, chosen.id);
    if (typeof result === "string") throw new Error(result);
    expect(nextHeir(result, party)?.id).toBe(chosen.id);
    expect(nextHeir(estate, party)?.name).toBe("Eldest");
  });
  it("rejects the head, absent candidates and minors", () => {
    const { estate, party, head } = household();
    const minor = createCharacter({ name: "Minor", age: ADULT_AGE - 1 });
    for (const id of [head.id, "missing", minor.id]) expect(typeof designateHeir(estate, [...party, minor], id)).toBe("string");
    expect(estate.dynasty).toBeUndefined();
  });
  it("restores automatic bloodline selection when designation is cleared", () => {
    const { estate, party, chosen, eldest } = household();
    const selected = designateHeir(estate, party, chosen.id);
    if (typeof selected === "string") throw new Error(selected);
    const cleared = designateHeir(selected, party);
    if (typeof cleared === "string") throw new Error(cleared);
    expect(nextHeir(cleared, party)?.id).toBe(eldest.id);
  });
  it("records dawn succession, returns gear and clears departed duties", () => {
    const { estate, party, head, chosen } = household();
    const selected = designateHeir({ ...estate, assignments: { [head.id]: "guard" } }, party, chosen.id);
    if (typeof selected === "string") throw new Error(selected);
    const result = endDay(selected, party);
    expect(result.party.map((c) => c.id)).toEqual([chosen.id, party[1]?.id]);
    expect(result.party[0]?.isPlayer).toBe(true);
    expect(result.party[0]?.isCompanion).toBe(false);
    expect(result.estate.inventory["trinket"]).toBe(2);
    expect(result.estate.energy[head.id]).toBeUndefined();
    expect(result.estate.assignments?.[head.id]).toBeUndefined();
    expect(result.estate.dynasty?.memorials).toEqual([{ id: head.id, name: "Founder", age: 83, day: 361, wasHead: true }]);
    expect(result.estate.dynasty?.successions[0]?.heirId).toBe(chosen.id);
    expect(result.estate.dynasty?.designatedHeirId).toBeUndefined();
    const restored = JSON.parse(JSON.stringify(result)) as typeof result;
    expect(settleDynasty(restored.estate, restored.party).estate.dynasty?.memorials).toHaveLength(1);
  });
  it("never selects an heir who is also dying that dawn", () => {
    const { party, chosen, eldest } = household();
    const due = party.map((c, i) => c.id === chosen.id || i === 0 ? { ...c, age: 83, maxLifespan: 80 } : c);
    expect(resolveDeaths(due, chosen.id).party.map((c) => c.id)).toEqual([eldest.id]);
  });
  it("preserves estate wealth, rooms and investments through succession", () => {
    const { estate, party } = household();
    const withInvestment = { ...estate, exchange: { ...exchangeFor(estate), bonds: [{ id: 1, bondId: "test", principal: 100, payout: 104, boughtDay: 350, maturesDay: 380 }] } };
    const result = settleDynasty(withInvestment, party.map((c, i) => i === 0 ? { ...c, age: 83 } : c));
    expect(result.estate.gold).toBe(1000);
    expect(result.estate.rooms).toEqual(estate.rooms);
    expect(result.estate.exchange).toEqual(withInvestment.exchange);
    expect(result.estate.exchange?.bonds?.[0]?.principal).toBe(100);
  });
});