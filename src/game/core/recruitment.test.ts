import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate } from "./estate";
import { generateRecruit, hireRecruit, partyCapacity, recruitCost } from "./recruitment";
import { registries } from "../registries/registry";

bootstrapRegistries();

describe("recruitment", () => {
  it("party capacity is 2 plus guest-room level", () => {
    const e = newEstate(["a", "b"]);
    expect(partyCapacity(e)).toBe(2);
    expect(partyCapacity({ ...e, rooms: { ...e.rooms, "guest-room": 3 } })).toBe(5);
  });

  it("generated recruits use real registry content", () => {
    const c = generateRecruit();
    expect(registries.get("races", c.species)).toBeTruthy();
    expect(registries.get("backgrounds", c.backgroundId!)).toBeTruthy();
    expect(Object.keys(c.classes)).toHaveLength(1);
    expect(registries.get("classes", Object.keys(c.classes)[0])).toBeTruthy();
  });

  it("hiring costs gold and fails without a spare bed", () => {
    const e = newEstate(["a", "b"]);
    const c = generateRecruit();
    const cost = recruitCost(c);
    const rich = { ...e, gold: cost };
    // party of 2 with no guest room = full
    expect(hireRecruit(rich, c, 2)).toBe("No spare beds — build or upgrade the guest room.");
    const withBeds = { ...rich, rooms: { ...rich.rooms, "guest-room": 1 } };
    const r = hireRecruit(withBeds, c, 2);
    expect(typeof r).not.toBe("string");
    if (typeof r !== "string") {
      expect(r.estate.gold).toBe(0);
      expect(r.estate.energy[c.id]).toBe(100);
    }
  });
});
