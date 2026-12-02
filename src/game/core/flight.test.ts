import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { startAdventure, moveAdventure, canFly, journeyCost } from "./adventure";

bootstrapRegistries();
const valid = (v: EstateState | string): EstateState => { if (typeof v === "string") throw new Error(v); return v; };
function toChasmEdge(party: ReturnType<typeof createCharacter>[]) {
  let e = valid(startAdventure(newEstate(party.map((c) => c.id)), party, "old-road"));
  for (const [dx, dy] of [[1, 0], [1, 0], [0, 1], [0, 1]] as const) e = valid(moveAdventure(e, dx, dy));
  return e;
}

describe("flight over chasms", () => {
  it("winged species and wing grafts can fly; others cannot", () => {
    expect(canFly(createCharacter({ name: "Pip", species: "fairy" }))).toBe(true);
    expect(canFly({ species: "human", grafts: [{ id: "g", traitId: "wings", effects: { flight: true } }] })).toBe(true);
    expect(canFly(createCharacter({ name: "Bo", species: "human" }))).toBe(false);
  });
  it("blocks a chasm for a grounded party and lets a winged party cross", () => {
    const grounded = toChasmEdge([createCharacter({ name: "A", species: "human" })]);
    expect(moveAdventure(grounded, 1, 0)).toMatch(/chasm/i);
    const winged = valid(moveAdventure(toChasmEdge([createCharacter({ name: "A", species: "human" }), createCharacter({ name: "Wren", species: "harpy" })]), 1, 0));
    expect(winged.adventure?.x).toBe(4);
    expect(winged.adventure?.messages[0]).toMatch(/Wren flies/);
  });
  it("a winged traveller cuts each traveller's journey energy by a quarter, rounded up", () => {
    const party = [createCharacter({ name: "A", species: "human" }), createCharacter({ name: "Wren", species: "harpy" })];
    const e = valid(startAdventure(newEstate(party.map((c) => c.id)), party, "old-road"));
    expect(journeyCost(newEstate([]), [party[0]!], { energy: 40 }).cost).toBe(40);
    for (const c of party) expect(e.energy[c.id]).toBe(100 - 30);
    expect(e.adventure?.units[0]?.name).toBe("Wren");
  });
});
