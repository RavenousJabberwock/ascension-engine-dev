import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { HEIR_COST, MARRIAGE_COST, marry, raiseHeir } from "./family";

bootstrapRegistries();

const pair = () => [createCharacter({ name: "A", age: 30 }), createCharacter({ name: "B", age: 28 })] as const;

describe("family", () => {
  it("weds two adults for the marriage fee", () => {
    const [a, b] = pair();
    const e = { ...newEstate([a.id, b.id]), gold: 200 };
    const r = marry(e, a, b);
    if (typeof r === "string") throw new Error(r);
    expect(r.estate.gold).toBe(200 - MARRIAGE_COST);
    expect(r.a.kinship.spouseIds).toEqual([b.id]);
    expect(typeof marry(r.estate, r.a, r.b)).toBe("string");
  });
  it("requires marriage before an heir", () => {
    const [a, b] = pair();
    const e = { ...newEstate([a.id, b.id]), gold: 500, rooms: { "guest-room": 3 } };
    expect(raiseHeir(e, a, b, 2)).toBe("They must be wed first.");
  });
  it("raises a linked heir who cannot wed their parent", () => {
    const [a, b] = pair();
    const e = { ...newEstate([a.id, b.id]), gold: 500, rooms: { "guest-room": 3 } };
    const m = marry(e, a, b);
    if (typeof m === "string") throw new Error(m);
    const h = raiseHeir(m.estate, m.a, m.b, 2, () => 0.4);
    if (typeof h === "string") throw new Error(h);
    expect(h.estate.gold).toBe(500 - MARRIAGE_COST - HEIR_COST);
    expect(h.child.kinship.parentIds).toEqual([a.id, b.id]);
    expect(h.a.kinship.childIds).toEqual([h.child.id]);
    expect(h.child.abilities.might).toBe(10);
    expect(marry(h.estate, h.child, h.a)).toBe("Close kin cannot wed.");
  });
  it("needs a spare bed", () => {
    const [a, b] = pair();
    const m = marry({ ...newEstate([a.id, b.id]), gold: 500, rooms: { "guest-room": 0 } }, a, b);
    if (typeof m === "string") throw new Error(m);
    expect(raiseHeir(m.estate, m.a, m.b, 2)).toMatch(/No spare beds/);
  });
});
