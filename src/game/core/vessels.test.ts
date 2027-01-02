import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, endDay, type EstateState } from "./estate";
import { boardPassage, travelFor } from "./travel";
import { buyVessel, fleetFor, passageTerms, renameVessel } from "./vessels";

bootstrapRegistries();
const party = [createCharacter({ name: "Mira" }), createCharacter({ name: "Rowan" })];
const fresh = (gold = 10000): EstateState => ({ ...newEstate(party.map((c) => c.id)), gold });
/** No peril is rolled, so dates and payments stay exact. */
const calm = () => 1;
const ok = (e: EstateState | string) => { if (typeof e === "string") throw Error(e); return e; };
const sleep = (e: EstateState) => endDay(e, party).estate;

describe("owned vessels", () => {
  it("charges the price once and refuses a second copy or an empty purse", () => {
    const owned = ok(buyVessel(fresh(), "harbour-sloop"));
    expect(owned.gold).toBe(8800);
    expect(buyVessel(owned, "harbour-sloop")).toBe("You already own this vessel.");
    expect(buyVessel(fresh(100), "harbour-sloop")).toBe("Not enough gold for this vessel.");
  });
  it("replaces the fare with crew wages and shortens the crossing", () => {
    const owned = ok(buyVessel(fresh(), "harbour-sloop"));
    const sailing = ok(boardPassage(owned, "sunreach-clipper", calm));
    expect(sailing.gold).toBe(8800 - 10);
    expect(travelFor(sailing).voyage?.arrivalDay).toBe(sailing.day + 3);
    expect(fleetFor(sailing).owned["harbour-sloop"]?.voyages).toBe(1);
  });
  it("never takes less than a day and never costs more than the public fare", () => {
    const owned = ok(buyVessel(fresh(), "deepwater-galleon"));
    expect(passageTerms(owned, { kind: "ship", fare: 40, days: 2 })).toMatchObject({ fare: 25, days: 1 });
    expect(passageTerms(owned, { kind: "ship", fare: 0, days: 4 })).toMatchObject({ fare: 0, days: 2 });
  });
  it("a ship does not help with airship routes", () => {
    const owned = ok(buyVessel(fresh(), "harbour-sloop"));
    expect(ok(boardPassage(owned, "cloud-lark", calm)).gold).toBe(8800 - 140);
  });
  it("can only be commissioned at the home shipyard", () => {
    let e = ok(boardPassage(fresh(), "pearl-cutter", calm));
    expect(buyVessel(e, "harbour-sloop")).toBe("Wait until your passage ends.");
    e = sleep(sleep(e));
    expect(travelFor(e).regionId).toBe("tideglass");
    expect(buyVessel(e, "harbour-sloop")).toBe("Vessels are built at the Silvercross shipyard in the Hearthlands.");
  });
  it("renames a vessel with a tidy, bounded name", () => {
    const owned = ok(buyVessel(fresh(), "sky-skiff"));
    expect(fleetFor(ok(renameVessel(owned, "sky-skiff", "  Mira's   Lark "))).owned["sky-skiff"]?.name).toBe("Mira's Lark");
    expect(renameVessel(owned, "sky-skiff", "   ")).toBe("A vessel needs a name.");
    expect(typeof renameVessel(owned, "sky-skiff", "x".repeat(31))).toBe("string");
  });
  it("keeps owned voyages intact through reload and settles arrival only once", () => {
    const sailing = ok(boardPassage(ok(buyVessel(fresh(), "harbour-sloop")), "pearl-cutter", calm));
    const restored = JSON.parse(JSON.stringify(sailing)) as EstateState;
    const arrived = sleep(restored);
    expect(travelFor(arrived).regionId).toBe("tideglass");
    expect(fleetFor(arrived).owned["harbour-sloop"]?.voyages).toBe(1);
    expect(travelFor(sleep(arrived)).history).toHaveLength(1);
    expect(fleetFor(sleep(arrived)).owned["harbour-sloop"]?.voyages).toBe(1);
  });
  it("keeps legacy public passages unchanged with an empty fleet", () => {
    const e = fresh();
    expect(fleetFor(e)).toEqual({ owned: {} });
    expect(passageTerms(e, { kind: "ship", fare: 40, days: 2 })).toEqual({ fare: 40, days: 2 });
  });
  it("uses the faster owned ship and makes airship travel cheaper", () => {
    const ships = ok(buyVessel(ok(buyVessel(fresh(), "harbour-sloop")), "deepwater-galleon"));
    expect(passageTerms(ships, { kind: "ship", fare: 90, days: 4 })).toMatchObject({ fare: 25, days: 2, vessel: { id: "deepwater-galleon" } });
    const airship = ok(buyVessel(fresh(), "sky-skiff"));
    expect(passageTerms(airship, { kind: "airship", fare: 140, days: 1 })).toMatchObject({ fare: 15, days: 1 });
  });
});
