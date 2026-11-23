import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { endDay, newEstate, type EstateState } from "./estate";
import { advanceGovernance, allTerritories, claimTerritory, governTerritory, landIncome } from "./governance";
import { createCharacter } from "./entities";
import { settleDynasty } from "./dynasty";

beforeAll(bootstrapRegistries);
const ok = (e: EstateState | string): EstateState => { if (typeof e === "string") throw new Error(e); return e; };
const ready = (): EstateState => ({ ...newEstate([]), gold: 2000, defense: { perfect: true }, politics: { influence: 100, factions: { commons: { standing: 30 }, crown: { standing: 60 }, merchants: { standing: 60 } } } });
const claimed = () => ok(claimTerritory(ready(), "greenmere-fields"));
const next = (e: EstateState) => advanceGovernance({ ...e, day: e.day + 1 });
describe("territorial governance", () => {
  it("charges each charter's exact gold and influence together", () => {
    for (const [id, gold, influence] of [["greenmere-fields", 300, 20], ["ironvale-quarry", 600, 35], ["silvercross-wharf", 900, 50]] as const) {
      const e = ok(claimTerritory(ready(), id));
      expect(e.gold).toBe(2000 - gold); expect(e.politics?.influence).toBe(100 - influence);
      expect(e.governance?.holdings[id]?.level).toBe(1);
    }
  });
  it("requires standing, influence and enough gold without changing the input", () => {
    const e = ready();
    expect(typeof claimTerritory({ ...e, gold: 299 }, "greenmere-fields")).toBe("string");
    expect(typeof claimTerritory({ ...e, politics: { influence: 19, factions: e.politics?.factions ?? {} } }, "greenmere-fields")).toBe("string");
    expect(typeof claimTerritory({ ...e, politics: { influence: 100, factions: { commons: { standing: 29 } } } }, "greenmere-fields")).toBe("string");
    expect(e.gold).toBe(2000); expect(e.governance).toBeUndefined();
  });
  it("rejects repeat claims after reload", () => {
    const e = JSON.parse(JSON.stringify(claimed())) as EstateState;
    expect(typeof claimTerritory(e, "greenmere-fields")).toBe("string"); expect(e.gold).toBe(1700);
  });
  it("never pays on acquisition day and collects eight gold at the following dawn", () => {
    const e = claimed(); expect(advanceGovernance(e).gold).toBe(1700);
    const paid = next(e); expect(paid.gold).toBe(1708); expect(paid.governance?.lastIncome).toBe(8);
  });
  it("prevents duplicate income and weekly goods after a reload", () => {
    let e = claimed(); const initial = e.inventory["bread-loaf"] ?? 0;
    for (let i = 0; i < 7; i++) e = next(e);
    expect(e.gold).toBe(1756); expect(e.inventory["bread-loaf"]).toBe(initial + 1);
    const restored = JSON.parse(JSON.stringify(e)) as EstateState;
    expect(advanceGovernance(restored)).toEqual(restored);
  });
  it("charges 200 then 400 gold for development and stops at level three", () => {
    let e = next(claimed()); e = ok(governTerritory(e, "greenmere-fields", "develop"));
    expect(e.gold).toBe(1508); expect(e.governance?.holdings["greenmere-fields"]?.level).toBe(2);
    e = next(e); e = ok(governTerritory(e, "greenmere-fields", "develop"));
    expect(e.gold).toBe(1124); expect(e.governance?.holdings["greenmere-fields"]?.level).toBe(3);
    expect(typeof governTerritory(next(e), "greenmere-fields", "develop")).toBe("string");
  });
  it("permits only one development or policy order per holding per day", () => {
    expect(typeof governTerritory(claimed(), "greenmere-fields", "policy", "levy")).toBe("string");
    const e = ok(governTerritory(next(claimed()), "greenmere-fields", "policy", "levy"));
    expect(typeof governTerritory(e, "greenmere-fields", "develop")).toBe("string");
    expect(typeof governTerritory(e, "greenmere-fields", "policy", "relief")).toBe("string");
  });
  it("heavy levies earn thirteen gold but add six unrest each dawn", () => {
    const e = ok(governTerritory(next(claimed()), "greenmere-fields", "policy", "levy"));
    const result = next(e); expect(result.gold - e.gold).toBe(13); expect(result.governance?.holdings["greenmere-fields"]?.unrest).toBe(6);
  });
  it("strikes at sixty unrest stop income and weekly goods but retain upkeep", () => {
    let e = ok(governTerritory(next(claimed()), "greenmere-fields", "policy", "levy"));
    for (let i = 0; i < 10; i++) e = next(e);
    expect(e.governance?.holdings["greenmere-fields"]?.unrest).toBe(60);
    const initial = e.gold, goods = e.inventory["bread-loaf"];
    while (e.day < 15) e = next(e);
    expect(e.gold).toBe(initial - 6); expect(e.inventory["bread-loaf"]).toBe(goods);
  });
  it("tax relief removes five unrest daily and resumes output the dawn after recovery", () => {
    let e = ok(governTerritory(next(claimed()), "greenmere-fields", "policy", "levy"));
    for (let i = 0; i < 10; i++) e = next(e);
    e = ok(governTerritory(e, "greenmere-fields", "policy", "relief"));
    const recovered = next(e); expect(recovered.gold - e.gold).toBe(-2); expect(recovered.governance?.holdings["greenmere-fields"]?.unrest).toBe(55);
    expect(next(recovered).gold - recovered.gold).toBe(3);
  });
  it("rejects invalid land policies and unaffordable development", () => {
    const e = next(claimed());
    expect(typeof governTerritory(e, "greenmere-fields", "policy", "missing")).toBe("string");
    expect(typeof governTerritory({ ...e, gold: 199 }, "greenmere-fields", "develop")).toBe("string");
    expect(typeof claimTerritory(e, "missing")).toBe("string");
  });
  it("keeps old saves land-free and applies land income through normal sleeping", () => {
    const old = ready(); expect(advanceGovernance(old)).toEqual(old);
    const result = endDay(claimed(), []); expect(result.estate.day).toBe(2); expect(result.estate.governance?.lastIncome).toBe(8);
  });
  it("preserves hereditary holdings and their policies when an heir succeeds", () => {
    const founder = createCharacter({ name: "Founder", age: 83, maxLifespan: 80, isPlayer: true });
    const heir = createCharacter({ name: "Heir", age: 25 }); founder.kinship.childIds = [heir.id];
    const e = claimed(); const result = settleDynasty(e, [founder, heir]);
    expect(result.party[0]?.id).toBe(heir.id); expect(result.estate.governance).toEqual(e.governance);
    expect(next(result.estate).governance?.totalIncome).toBe(8);
  });
  it("computes each charter's base net income from registry properties", () => {
    expect(allTerritories().map(t => landIncome(t, { level: 1, policyId: "stewardship", unrest: 0, acquiredDay: 1 }))).toEqual([8, 13, 18]);
  });
});