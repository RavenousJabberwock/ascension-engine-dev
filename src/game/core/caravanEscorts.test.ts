import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { buildCharacter, defaultDraft } from "./creation";
import { newEstate, type EstateState } from "./estate";
import { advanceCaravans, CARAVAN_ESCORT_ENERGY, caravanBlocked, dispatchCaravan, settleEscortedCaravan } from "./caravans";
import { recallFromAdventure, resolveBattle, startCaravanBattle } from "./adventure";

bootstrapRegistries();
const c = buildCharacter({ ...defaultDraft("avatar"), name: "Roadwarden" }, "avatar");
const estate = (): EstateState => { const { weather: _, ...e } = newEstate([c.id]); return { ...e, gold: 2000 }; };
const sent = (insured = false) => {
  const result = dispatchCaravan(estate(), c, "ironvale", "greenmere", "clockwork-parts", 5, insured, () => 0, true);
  if (typeof result === "string") throw new Error(result);
  return result;
};
const arrived = (insured = false) => advanceCaravans({ ...sent(insured), day: 2 });
const value = (result: EstateState | string) => { if (typeof result === "string") throw new Error(result); return result; };

describe("personally escorted caravans", () => {
  it("charges 20 extra energy and saves the escort and predetermined ambush band", () => {
    const e = sent();
    expect(e.energy[c.id]).toBe(100 - 20 - CARAVAN_ESCORT_ENERGY);
    expect(e.caravans?.orders[0]).toMatchObject({ escortId: c.id, lostUnits: 3, foes: ["bandit", "cutpurse"] });
    expect(e.caravans?.orders[0]?.ambushPending).toBeUndefined();
    expect(caravanBlocked({ ...estate(), energy: { [c.id]: 39 } }, c, "ironvale", "greenmere", "clockwork-parts", 1, false, true)).toBe("Roadwarden needs 40 energy to prepare and escort cargo.");
  });

  it("holds an ambushed escorted order at arrival without selling or charging twice", () => {
    const e = arrived();
    expect(e.gold).toBe(1813);
    expect(e.caravans?.history).toHaveLength(0);
    expect(e.caravans?.orders[0]).toMatchObject({ id: 1, ambushPending: true, lostUnits: 3 });
    expect(advanceCaravans(e)).toBe(e);
    const loaded = JSON.parse(JSON.stringify(e)) as EstateState;
    expect(loaded.caravans?.orders[0]?.foes).toEqual(["bandit", "cutpurse"]);
  });

  it("settles every unit after a victory and records the successful defence", () => {
    const e = value(settleEscortedCaravan(arrived(), 1, "victory"));
    expect(e.gold).toBe(2178);
    expect(e.caravans?.orders).toHaveLength(0);
    expect(e.caravans?.history[0]).toMatchObject({ lostUnits: 0, escortOutcome: "victory", revenue: 365, reimbursement: 0, profit: 178 });
    expect(e.log[0]?.text).toContain("escort repelled the ambush");
  });

  it("keeps half-cargo losses and the ordinary insurance claim when yielding", () => {
    const e = value(settleEscortedCaravan(arrived(true), 1, "yield"));
    expect(e.gold).toBe(2046);
    expect(e.caravans?.history[0]).toMatchObject({ lostUnits: 3, escortOutcome: "yield", revenue: 146, reimbursement: 105, profit: 46 });
  });

  it("starts a saved turn battle with only the escort and their active pet", () => {
    const e = value(startCaravanBattle(arrived(), [c], 1));
    expect(e.adventure?.caravan).toEqual({ orderId: 1 });
    expect(e.adventure?.units.filter(u => u.characterId)).toHaveLength(1);
    expect(e.adventure?.battle?.units.filter(u => u.side === "enemy").map(u => u.enemyId)).toEqual(["bandit", "cutpurse"]);
    expect(e.adventure?.battle?.result).toBe("active");
  });

  it("uses the normal battle resolution to save all cargo after a combat victory", () => {
    const fighting = value(startCaravanBattle(arrived(), [c], 1));
    const battle = fighting.adventure?.battle;
    if (!battle || !fighting.adventure) throw new Error("Missing caravan battle");
    const ready: EstateState = { ...fighting, adventure: { ...fighting.adventure, battle: { ...battle, result: "victory", units: battle.units.map(u => u.side === "enemy" ? { ...u, hp: 0 } : u) } } };
    const result = resolveBattle(ready, [c], () => 0.99);
    if (typeof result === "string") throw new Error(result);
    expect(result.estate.adventure).toBeUndefined();
    expect(result.estate.caravans?.history[0]).toMatchObject({ escortOutcome: "victory", lostUnits: 0, revenue: 365 });
  });

  it("settles cargo losses after a battle defeat", () => {
    const fighting = value(startCaravanBattle(arrived(), [c], 1));
    const battle = fighting.adventure?.battle;
    if (!battle || !fighting.adventure) throw new Error("Missing caravan battle");
    const ready: EstateState = { ...fighting, adventure: { ...fighting.adventure, battle: { ...battle, result: "defeat" } } };
    const result = resolveBattle(ready, [c], () => 0.99);
    if (typeof result === "string") throw new Error(result);
    expect(result.estate.caravans?.history[0]).toMatchObject({ escortOutcome: "defeat", lostUnits: 3, revenue: 146 });
  });

  it("Recall Nexus retreat preserves recall freedom and yields the shipment once", () => {
    const fighting = value(startCaravanBattle({ ...arrived(), inventory: { "recall-nexus": 1 } }, [c], 1));
    const result = recallFromAdventure(fighting, [c], () => 0.99);
    if (typeof result === "string") throw new Error(result);
    expect(result.estate.inventory["recall-nexus"]).toBe(0);
    expect(result.estate.adventure).toBeUndefined();
    expect(result.estate.caravans?.history[0]).toMatchObject({ escortOutcome: "yield", lostUnits: 3 });
  });
});
