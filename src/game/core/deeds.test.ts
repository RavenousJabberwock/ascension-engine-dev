import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { allDeeds, deedMetrics, deedProgress, deedsEarned } from "./deeds";
import { buyVessel } from "./vessels";

bootstrapRegistries();
const party = [createCharacter({ name: "Mira" }), createCharacter({ name: "Rowan" })];
const fresh = (): EstateState => newEstate(party.map((c) => c.id));

describe("deeds", () => {
  it("a new household has earned nothing", () => {
    expect(deedsEarned({ ...fresh(), gold: 0 }, party)).toEqual([]);
  });
  it("earns a deed exactly when its goal is reached", () => {
    expect(deedsEarned({ ...fresh(), gold: 999 }, party)).not.toContain("comfortable");
    expect(deedsEarned({ ...fresh(), gold: 1000 }, party)).toContain("comfortable");
    expect(deedsEarned({ ...fresh(), day: 7 }, party)).toContain("first-week");
  });
  it("counts progress from existing save records", () => {
    const e = buyVessel({ ...fresh(), gold: 5000, journeyProgress: { visited: ["a", "b", "a"], cleared: [] } }, "harbour-sloop");
    if (typeof e === "string") throw Error(e);
    const by = Object.fromEntries(deedProgress(e, party).map((p) => [p.deed.id, p]));
    expect(by["captain"]?.done).toBe(true);
    expect(by["wayfarer"]?.value).toBe(2);
    expect(by["wayfarer"]?.done).toBe(false);
  });
  it("every authored deed uses a known metric and a positive goal", () => {
    const zero = deedProgress(fresh(), party);
    expect(allDeeds().length).toBeGreaterThan(20);
    const metrics = deedMetrics(fresh(), party);
    for (const p of zero) { expect(p.deed.goal).toBeGreaterThan(0); expect(Object.hasOwn(metrics, p.deed.metric)).toBe(true); expect(Number.isFinite(p.value)).toBe(true); }
  });
  it("counts overseas lands without counting the mainland or repeated visits", () => {
    const e = { ...fresh(), travel: { regionId: "tideglass", visited: ["mainland", "tideglass", "tideglass"], history: [] } };
    expect(deedMetrics(e, party)["overseas"]).toBe(1);
    expect(deedsEarned(e, party)).toContain("far-shores");
    expect(deedsEarned(e, party)).not.toContain("world-traveller");
  });
  it("current-state goals become unfinished when a value falls, without paying any reward", () => {
    const e = { ...fresh(), gold: 1000 };
    expect(deedsEarned(e, party)).toContain("comfortable");
    expect(e.gold).toBe(1000);
    expect(deedsEarned({ ...e, gold: 999 }, party)).not.toContain("comfortable");
  });
});
