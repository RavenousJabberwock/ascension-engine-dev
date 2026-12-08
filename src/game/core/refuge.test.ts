import { describe, it, expect } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, endDay, type EstateState } from "./estate";
import { createCharacter } from "./entities";
import { startAdventure, moveAdventure, makeCamp, leaveAdventure } from "./adventure";
import { atlasDestinations } from "./atlas";
import { claimRefuge, restAtRefuge } from "./refuge";
bootstrapRegistries();
const hero = createCharacter({ name: "Explorer" });
const base = (): EstateState => ({ ...newEstate([hero.id]), travel: { regionId: "cloudspire", visited: ["cloudspire"], history: [] } });
const valid = (e: EstateState | string): EstateState => { if (typeof e === "string") throw Error(e); return e; };
const discovered = () => {
  const e = valid(startAdventure(base(), [hero], "stormglass-aerie"));
  if (!e.adventure) throw Error("No journey");
  return valid(moveAdventure({ ...e, adventure: { ...e.adventure, x: 6, y: 3 } }, 1, 0));
};
const reached = () => valid(startAdventure({ ...valid(leaveAdventure(discovered())), energy: { [hero.id]: 100 } }, [hero], "stillwater-refuge"));
describe("hidden safe sanctuary", () => {
  it("is absent from all atlas searches and cannot be entered before discovery", () => {
    expect(atlasDestinations("all", "all", "Stillwater", base())).toHaveLength(0);
    expect(startAdventure(base(), [hero], "stillwater-refuge")).toMatch(/not been discovered/);
  });
  it("exploration discovers it once and reveals the distant destination", () => {
    const e = discovered(); expect(e.refuge?.discovered).toEqual(["stillwater-refuge"]);
    expect(atlasDestinations("all", "all", "Stillwater", e)).toHaveLength(1);
    const repeat = valid(moveAdventure(valid(moveAdventure(e, -1, 0)), 1, 0));
    expect(repeat.refuge?.discovered).toEqual(["stillwater-refuge"]);
  });
  it("claiming requires arrival, is permanent, and cannot repeat", () => {
    expect(claimRefuge(discovered())).toMatch(/reach/);
    const e = valid(claimRefuge(reached())); expect(e.refuge?.claimed).toEqual(["stillwater-refuge"]);
    expect(claimRefuge(e)).toMatch(/already/);
  });
  it("claimed haven restores even fallen travellers free and never ambushes", () => {
    const e = valid(claimRefuge(reached())); if (!e.adventure) throw Error("No journey");
    const hurt = { ...e, adventure: { ...e.adventure, units: e.adventure.units.map((u) => ({ ...u, hp: 0, mp: 0 })) } };
    const rest = valid(restAtRefuge(hurt));
    expect(rest.adventure?.units[0]?.hp).toBe(rest.adventure?.units[0]?.maxHp);
    expect(rest.energy[hero.id]).toBe(100); expect(rest.gold).toBe(e.gold);
    expect(valid(makeCamp(rest, () => 0)).adventure?.battle).toBeUndefined();
    expect(endDay(rest, [hero]).estate.day).toBe(e.day);
  });
  it("claim and recovery survive reload, but safety is local and not a teleport", () => {
    const e = JSON.parse(JSON.stringify(valid(claimRefuge(reached())))) as EstateState;
    expect(typeof restAtRefuge(e)).not.toBe("string");
    const away = valid(leaveAdventure(e)); expect(restAtRefuge(away)).toMatch(/Reach/);
    expect(startAdventure({ ...away, travel: { regionId: "mainland", visited: [], history: [] } }, [hero], "stillwater-refuge")).toMatch(/Take passage/);
  });
});