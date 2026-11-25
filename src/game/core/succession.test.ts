import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay } from "./estate";
import { designateHeir, nextHeir, setSuccessionLaw, settleDynasty } from "./dynasty";
import { selectSuccessor } from "./succession";

beforeAll(bootstrapRegistries);
const fixture = () => {
  const head = createCharacter({ name: "Founder", age: 82, maxLifespan: 80, isPlayer: true });
  const elder = createCharacter({ name: "Elder child", age: 35 });
  const younger = createCharacter({ name: "Younger child", age: 20 });
  const senior = createCharacter({ name: "Steward", age: 60 });
  const scholar = createCharacter({ name: "Scholar", age: 25, abilities: { might: 10, agility: 10, intellect: 30, willpower: 30, charisma: 30, vitality: 10 } });
  head.kinship.childIds = [elder.id, younger.id];
  const party = [head, elder, younger, senior, scholar];
  return { head, elder, younger, senior, scholar, party, estate: { ...newEstate(party.map((c) => c.id)), day: 360, defense: { perfect: true } } };
};

describe("succession laws", () => {
  it("defaults older saves to the eldest adult child", () => {
    const f = fixture();
    expect(nextHeir(f.estate, f.party)?.id).toBe(f.elder.id);
  });
  it("youngest bloodline selects the youngest adult child, not a minor", () => {
    const f = fixture();
    const minor = createCharacter({ name: "Minor", age: 15 });
    f.head.kinship.childIds.push(minor.id);
    expect(selectSuccessor(f.head, [...f.party.slice(1), minor], undefined, "youngest-child")?.id).toBe(f.younger.id);
  });
  it("seniority selects the oldest adult regardless of kinship", () => {
    const f = fixture();
    expect(selectSuccessor(f.head, f.party.slice(1), undefined, "seniority")?.id).toBe(f.senior.id);
  });
  it("merit uses combined base intellect, willpower and charisma", () => {
    const f = fixture();
    expect(selectSuccessor(f.head, f.party.slice(1), undefined, "merit")?.id).toBe(f.scholar.id);
  });
  it("breaks merit ties by age then existing household order", () => {
    const f = fixture();
    const tied = { ...f.younger, abilities: f.scholar.abilities, age: f.scholar.age };
    expect(selectSuccessor(f.head, [tied, f.scholar], undefined, "merit")?.id).toBe(tied.id);
    expect(selectSuccessor(f.head, [{ ...tied, age: 26 }, f.scholar], undefined, "merit")?.id).toBe(tied.id);
  });
  it("allows a designated adult to override every law", () => {
    const f = fixture();
    for (const law of ["eldest-child", "youngest-child", "seniority", "merit"]) {
      expect(selectSuccessor(f.head, f.party.slice(1), f.younger.id, law)?.id).toBe(f.younger.id);
    }
  });
  it("falls back to an adult spouse and keeps a surviving minor if no adult remains", () => {
    const f = fixture();
    f.head.kinship.spouseIds = [f.scholar.id];
    expect(selectSuccessor(f.head, [f.senior, f.scholar], undefined, "youngest-child")?.id).toBe(f.scholar.id);
    const minor = createCharacter({ name: "Survivor", age: 12 });
    expect(selectSuccessor(f.head, [minor], undefined, "merit")?.id).toBe(minor.id);
  });
  it("rejects unknown laws without changing the estate", () => {
    const f = fixture();
    expect(setSuccessionLaw(f.estate, "missing")).toBe("Unknown succession law.");
    expect(f.estate.dynasty).toBeUndefined();
  });
  it("retains designation when changing law and follows law when cleared", () => {
    const f = fixture();
    const chosen = designateHeir(f.estate, f.party, f.elder.id);
    if (typeof chosen === "string") throw new Error(chosen);
    const next = setSuccessionLaw(chosen, "youngest-child");
    if (typeof next === "string") throw new Error(next);
    expect(nextHeir(next, f.party)?.id).toBe(f.elder.id);
    const cleared = designateHeir(next, f.party);
    if (typeof cleared === "string") throw new Error(cleared);
    expect(nextHeir(cleared, f.party)?.id).toBe(f.younger.id);
  });
  it("settles the saved law at dawn, records it and avoids duplicate succession", () => {
    const f = fixture();
    const estate = setSuccessionLaw(f.estate, "youngest-child");
    if (typeof estate === "string") throw new Error(estate);
    const result = endDay(JSON.parse(JSON.stringify(estate)) as typeof estate, f.party);
    expect(result.party[0]?.id).toBe(f.younger.id);
    expect(result.estate.dynasty?.lawId).toBe("youngest-child");
    expect(result.estate.dynasty?.successions[0]).toMatchObject({ lawId: "youngest-child", chosen: false, heirId: f.younger.id });
    expect(settleDynasty(result.estate, result.party).estate.dynasty?.successions).toHaveLength(1);
  });
  it("excludes a candidate who dies alongside the head", () => {
    const f = fixture();
    const estate = setSuccessionLaw(f.estate, "merit");
    if (typeof estate === "string") throw new Error(estate);
    const result = settleDynasty(estate, f.party.map((c) => c.id === f.head.id || c.id === f.scholar.id ? { ...c, age: 83, maxLifespan: 80 } : c));
    expect(result.party[0]?.id).toBe(f.senior.id);
    expect(result.estate.dynasty?.memorials).toHaveLength(2);
  });
});