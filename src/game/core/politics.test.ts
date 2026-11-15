import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { newEstate, type EstateState } from "./estate";
import { activeDecree, advancePolitics, allFactions, conductDiplomacy, councilSeats, factionStanding, petitionCouncil } from "./politics";
import { buyPrice } from "./livingWorld";
beforeAll(bootstrapRegistries);
const ok = (e: EstateState | string): EstateState => { if (typeof e === "string") throw new Error(e); return e; };
const estate = (): EstateState => { const e = newEstate([]); delete e.weather; return { ...e, gold: 500 }; };
const council = (): EstateState => ({ ...estate(), politics: { influence: 60, factions: { cartographers: { standing: 60, allied: true }, arcanists: { standing: 60, allied: true } } } });
describe("political factions", () => {
  it("includes the five guilds and three additional political factions", () => {
    expect(allFactions().map(f => f.id)).toEqual(["merchants", "watch", "cartographers", "sanctuary", "arcanists", "crown", "commons", "shadow"]);
  });
  it("keeps old saves neutral and derives standing from claimed guild quests", () => {
    expect(factionStanding(estate(), "watch")).toBe(0);
    expect(factionStanding({ ...estate(), quests: { "sewer-contract": { acceptedDay: 1, claimedDay: 2 } } }, "watch")).toBe(10);
  });
  it("charges 15 gold for an envoy and grants 10 standing and 5 influence", () => {
    const result = ok(conductDiplomacy(estate(), "watch", "envoy"));
    expect(result.gold).toBe(485); expect(factionStanding(result, "watch")).toBe(10); expect(result.politics?.influence).toBe(5);
    expect(conductDiplomacy({ ...estate(), gold: 14 }, "watch", "envoy")).toBe("An envoy needs 15 gold.");
  });
  it("consumes three offering items for 15 standing and 8 influence", () => {
    const result = ok(conductDiplomacy({ ...estate(), inventory: { "bread-loaf": 4 } }, "watch", "offering"));
    expect(result.inventory["bread-loaf"]).toBe(1); expect(factionStanding(result, "watch")).toBe(15); expect(result.politics?.influence).toBe(8);
    expect(typeof conductDiplomacy({ ...estate(), inventory: { "bread-loaf": 2 } }, "watch", "offering")).toBe("string");
  });
  it("allows only one delegation per faction each day, including after reload", () => {
    const result = JSON.parse(JSON.stringify(ok(conductDiplomacy(estate(), "watch", "envoy"))));
    expect(typeof conductDiplomacy(result, "watch", "envoy")).toBe("string");
    expect(factionStanding(ok(conductDiplomacy({ ...result, day: 2 }, "watch", "envoy")), "watch")).toBe(20);
  });
  it("requires 60 standing and 20 influence for alliances and angers opponents", () => {
    const e = { ...estate(), politics: { influence: 20, factions: { watch: { standing: 60 } } } };
    expect(typeof conductDiplomacy({ ...e, politics: { ...e.politics, influence: 19 } }, "watch", "alliance")).toBe("string");
    expect(typeof conductDiplomacy({ ...e, politics: { ...e.politics, factions: { watch: { standing: 59 } } } }, "watch", "alliance")).toBe("string");
    const result = ok(conductDiplomacy(e, "watch", "alliance"));
    expect(result.politics?.influence).toBe(0); expect(councilSeats(result)).toBe(1); expect(factionStanding(result, "shadow")).toBe(-15);
  });
  it("rejects opposing alliances in both directions", () => {
    for (const [a, b] of [["watch", "shadow"], ["shadow", "crown"]] as const) {
      const e = { ...estate(), politics: { influence: 100, factions: { [a]: { standing: 60, allied: true }, [b]: { standing: 60 } } } };
      expect(conductDiplomacy(e, b, "alliance")).toBe("Withdraw from the opposing alliance first.");
    }
  });
  it("withdraws alliances with 20 standing lost and removes the council seat", () => {
    const result = ok(conductDiplomacy(council(), "arcanists", "withdraw"));
    expect(factionStanding(result, "arcanists")).toBe(40); expect(councilSeats(result)).toBe(1);
  });
  it("requires two seats and 30 influence; decrees cannot overlap", () => {
    expect(typeof petitionCouncil(estate(), "estate-grant")).toBe("string");
    expect(typeof petitionCouncil({ ...council(), politics: { influence: 29, factions: council().politics?.factions ?? {} } }, "estate-grant")).toBe("string");
    const result = ok(petitionCouncil(council(), "estate-grant"));
    expect(result.politics?.influence).toBe(30); expect(typeof petitionCouncil(result, "open-markets")).toBe("string");
  });
  it("applies the 5% market charter on exactly ten inclusive days", () => {
    const e = ok(petitionCouncil(council(), "open-markets"));
    expect(buyPrice(e, "recall-nexus")).toBe(Math.round(buyPrice(council(), "recall-nexus") * 0.95));
    expect(activeDecree({ ...e, day: 10 })?.id).toBe("open-markets"); expect(activeDecree({ ...e, day: 11 })).toBeUndefined();
  });
  it("pays eight gold on ten following dawns exactly once after reload", () => {
    let e = ok(petitionCouncil(council(), "estate-grant"));
    const initial = e.gold;
    for (let day = 2; day <= 12; day++) {
      e = advancePolitics({ ...e, day });
      const restored = JSON.parse(JSON.stringify(e));
      expect(advancePolitics(restored).gold).toBe(e.gold);
    }
    expect(e.gold - initial).toBe(80);
  });
  it("halves only rival price pressure under court protection", () => {
    const base = { ...council(), day: 40 };
    const protectedEstate = ok(petitionCouncil(base, "court-protection"));
    const unpressured = buyPrice({ ...base, day: 1 }, "recall-nexus");
    expect(buyPrice(protectedEstate, "recall-nexus")).toBe(Math.round(unpressured * 1.03));
    expect(buyPrice(base, "recall-nexus")).toBe(Math.round(unpressured * 1.06));
  });
});