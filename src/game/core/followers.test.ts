import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { createCharacter } from "./entities";
import { newEstate } from "./estate";
import { createFollower } from "./followers";
import { partyCapacity } from "./recruitment";

bootstrapRegistries();

const setup = () => {
  const c = createCharacter({ name: "Maker" });
  const e = newEstate([c.id]);
  return { c, e };
};

const imp = () => registries.all("followers").find((f) => f.id === "familiar-imp")!;

describe("follower creation", () => {
  it("needs a laboratory of the right level", () => {
    const { c, e } = setup();
    expect(typeof createFollower(e, c, imp(), 1)).toBe("string");
  });

  it("needs the reagents", () => {
    const { c, e } = setup();
    const ready = { ...e, rooms: { ...e.rooms, laboratory: 5 }, gold: 500 };
    expect(typeof createFollower(ready, c, imp(), 1)).toBe("string");
  });

  it("needs a spare bed", () => {
    const { c, e } = setup();
    const ready = {
      ...e,
      rooms: { ...e.rooms, laboratory: 5 },
      gold: 500,
      inventory: { ...e.inventory, glowcap: 2, "mandrake-root": 1 },
    };
    expect(typeof createFollower(ready, c, imp(), partyCapacity(ready))).toBe("string");
  });

  it("shapes an utterly loyal follower, consuming gold, reagents and energy", () => {
    const { c, e } = setup();
    const ready = {
      ...e,
      rooms: { ...e.rooms, laboratory: 5 },
      gold: 500,
      inventory: { ...e.inventory, glowcap: 2, "mandrake-root": 1 },
    };
    const r = createFollower(ready, c, imp(), 1);
    if (typeof r === "string") throw new Error(r);
    expect(r.character.species).toBe("imp-familiar");
    expect(r.character.psyche.loyalty).toBe(100);
    expect(r.character.psyche.obedience).toBe(100);
    expect(r.estate.gold).toBe(450);
    expect(r.estate.inventory["glowcap"]).toBeUndefined();
    expect(r.estate.energy[c.id]).toBe(75);
    expect(r.estate.energy[r.character.id]).toBe(100);
  });
});
