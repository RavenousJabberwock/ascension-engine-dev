import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay, type EstateState } from "./estate";
import { boardPassage, travelFor } from "./travel";
import { startAdventure } from "./adventure";
import { homeChatter } from "./chatter";

bootstrapRegistries();
const party = [createCharacter({ name: "Mira" }), createCharacter({ name: "Rowan" })];
const fresh = (gold = 500) => ({ ...newEstate(party.map((c) => c.id)), gold });
/** No peril is rolled, so dates and payments stay exact. */
const calm = () => 1;
const ok = (e: EstateState | string) => { if (typeof e === "string") throw Error(e); return e; };
const sleep = (e: EstateState) => endDay(e, party).estate;

describe("sea and airship passages", () => {
  it("charges the fare once and arrives at dawn after the passage length", () => {
    const boarded = ok(boardPassage(fresh(), "pearl-cutter", calm));
    expect(boarded.gold).toBe(460);
    expect(boardPassage(boarded, "cloud-lark", calm)).toBe("A passage is already underway.");
    const day2 = sleep(boarded);
    expect(travelFor(day2).voyage?.to).toBe("tideglass");
    const day3 = sleep(day2);
    expect(travelFor(day3).regionId).toBe("tideglass");
    expect(travelFor(day3).voyage).toBeUndefined();
    expect(travelFor(sleep(day3)).history).toHaveLength(1);
  });
  it("rejects unaffordable or wrong-port passages", () => {
    expect(boardPassage(fresh(10), "pearl-cutter", calm)).toBe("Not enough gold for this passage.");
    expect(boardPassage(fresh(), "pearl-return", calm)).toBe("That vessel departs from another region.");
  });
  it("only allows destinations in the current region and offers a free return", () => {
    expect(startAdventure(fresh(), party, "lantern-quay")).toBe("Take passage to Tideglass Isles first.");
    const away = sleep(sleep(ok(boardPassage(fresh(), "pearl-cutter", calm))));
    expect(typeof startAdventure(away, party, "lantern-quay")).toBe("object");
    expect(startAdventure(away, party, "sewers")).toBe("Take passage to The Hearthlands first.");
    expect(ok(boardPassage(away, "pearl-return", calm)).gold).toBe(away.gold);
  });
  it("uses travel conversations while at sea", () => {
    const e = ok(boardPassage(fresh(), "pearl-cutter", calm));
    expect(homeChatter(e, party).chatter?.conversations[0]?.topic).toBe("voyage");
    expect(homeChatter(fresh(), party, "crafting").chatter?.conversations[0]?.topic).toBe("crafting");
  });
});
