import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { buildCharacter, defaultDraft } from "./creation";
import { endDay, newEstate, type EstateState } from "./estate";
import { advanceCaravans, allTradeMarkets, caravanBlocked, caravanRoute, caravanRisk, caravanPremium, dispatchCaravan, tradeQuote } from "./caravans";

bootstrapRegistries();
const c = buildCharacter({ ...defaultDraft("avatar"), name: "Trader" }, "avatar");
// No weather or regional condition; day 1 retains the existing spring material discount.
const estate = (): EstateState => { const { weather: _, ...e } = newEstate([c.id]); return { ...e, gold: 2000 }; };
const dispatch = (e: EstateState, quantity = 5) => {
  const result = dispatchCaravan(e, c, "ironvale", "greenmere", "clockwork-parts", quantity, false, () => 0.99);
  if (typeof result === "string") throw new Error(result);
  return result;
};

describe("regional caravans", () => {
  const protectedDispatch = (insured: boolean, roll: number) => {
    const result = dispatchCaravan(estate(), c, "ironvale", "greenmere", "clockwork-parts", 5, insured, () => roll);
    if (typeof result === "string") throw new Error(result);
    return result;
  };
  it("uses the greater endpoint risk from registered trading posts", () => {
    expect(caravanRisk("manor-crossroads", "greenmere")).toBe(0.12);
    expect(caravanRisk("ironvale", "greenmere")).toBe(0.18);
    expect(caravanRisk("ironvale", "moonfen")).toBe(0.25);
  });
  it("charges a rounded-up 10 percent premium only when insured", () => {
    expect(caravanPremium(175, true)).toBe(18);
    expect(caravanPremium(175, false)).toBe(0);
    const sent = protectedDispatch(true, 0.99);
    expect(sent.gold).toBe(1795);
    expect(sent.caravans?.orders[0]?.insurancePremium).toBe(18);
  });
  it("requires enough gold for premium as well as freight", () => {
    expect(caravanBlocked({ ...estate(), gold: 204 }, c, "ironvale", "greenmere", "clockwork-parts", 5, true)).toBe("Not enough gold including insurance.");
  });
  it("loses half the cargo rounded up on an uninsured ambush", () => {
    const sent = protectedDispatch(false, 0);
    expect(sent.caravans?.orders[0]?.lostUnits).toBe(3);
    const result = advanceCaravans({ ...sent, day: 2 });
    expect(result.caravans?.history[0]).toMatchObject({ revenue: 146, reimbursement: 0, profit: -41 });
    expect(result.gold).toBe(1959);
  });
  it("reimburses lost purchase cost, not freight or foregone sale profit", () => {
    const sent = protectedDispatch(true, 0);
    const result = advanceCaravans({ ...sent, day: 2 });
    expect(result.caravans?.history[0]).toMatchObject({ revenue: 146, reimbursement: 105, profit: 46 });
    expect(result.gold).toBe(2046);
  });
  it("retains ambush and insurance through reload and ordinary dawn without duplicate claims", () => {
    const sent = protectedDispatch(true, 0);
    const loaded = JSON.parse(JSON.stringify(sent)) as EstateState;
    const dawn = endDay({ ...loaded, defense: { perfect: true } }, [c]).estate;
    expect(dawn.caravans?.history[0]).toMatchObject({ lostUnits: 3, reimbursement: 105, insurancePremium: 18 });
    const reloaded = JSON.parse(JSON.stringify(dawn)) as EstateState;
    expect(advanceCaravans(reloaded)).toBe(reloaded);
  });
  it("keeps already dispatched legacy cargo safe without insurance charges", () => {
    const sent = dispatch(estate());
    const o = sent.caravans?.orders[0];
    if (!o || !sent.caravans) throw new Error("Missing caravan");
    const { risk: _, lostUnits: __, insurancePremium: ___, ...legacy } = o;
    const result = advanceCaravans({ ...sent, day: 2, caravans: { ...sent.caravans, orders: [legacy] } });
    expect(result.gold).toBe(2178);
    expect(result.caravans?.history[0]).toMatchObject({ revenue: 365, reimbursement: 0, profit: 178 });
  });
  it("does not ambush a roll at the risk boundary", () => {
    expect(protectedDispatch(false, 0.18).caravans?.orders[0]?.lostUnits).toBe(0);
  });
  it("offers four markets with distinct bid/ask prices", () => {
    expect(allTradeMarkets()).toHaveLength(4);
    expect(tradeQuote(estate(), "ironvale", "clockwork-parts")).toEqual({ ask: 35, bid: 29, supply: 20 });
    expect(tradeQuote(estate(), "greenmere", "clockwork-parts")).toEqual({ ask: 86, bid: 73, supply: 20 });
  });
  it("charges exactly cargo, freight and 20 energy without changing the household pack", () => {
    const e = estate(), result = dispatch(e);
    expect(result.gold).toBe(1813);
    expect(result.energy[c.id]).toBe(80);
    expect(result.inventory).toEqual(e.inventory);
    expect(e.gold).toBe(2000);
    expect(result.caravans?.orders[0]).toMatchObject({ cost: 175, fee: 12, arrivesDay: 2, expectedRevenue: 365 });
    expect(tradeQuote(result, "ironvale", "clockwork-parts")?.supply).toBe(15);
  });
  it("settles only at arrival and pays profit once", () => {
    const sent = dispatch(estate());
    expect(advanceCaravans(sent)).toBe(sent);
    const settled = advanceCaravans({ ...sent, day: 2 });
    expect(settled.gold).toBe(2178);
    expect(settled.caravans?.orders).toHaveLength(0);
    expect(settled.caravans?.history[0]?.profit).toBe(178);
    expect(advanceCaravans(settled).gold).toBe(2178);
  });
  it("uses destination prices on arrival rather than promising the estimated revenue", () => {
    const sent = dispatch(estate());
    const settled = advanceCaravans({ ...sent, day: 91 });
    expect(sent.caravans?.orders[0]?.expectedRevenue).toBe(365);
    // Summer ends the material discount, and existing rival-house pressure adds 6%.
    expect(settled.caravans?.history[0]?.revenue).toBe(430);
  });
  it("enforces a total source supply of 20 units each day", () => {
    const sent = dispatch(estate(), 20);
    expect(tradeQuote(sent, "ironvale", "clockwork-parts")?.supply).toBe(0);
    expect(caravanBlocked(sent, c, "ironvale", "greenmere", "clockwork-parts", 1)).toMatch(/cargo at this source/);
    expect(tradeQuote({ ...sent, day: 2 }, "ironvale", "clockwork-parts")?.supply).toBe(20);
  });
  it("limits simultaneous caravans to three", () => {
    const sent = dispatch(dispatch(dispatch(estate(), 1), 1), 1);
    expect(caravanBlocked(sent, c, "ironvale", "greenmere", "clockwork-parts", 1)).toMatch(/three caravans/);
  });
  it("rejects insufficient gold including freight", () => {
    expect(dispatchCaravan({ ...estate(), gold: 186 }, c, "ironvale", "greenmere", "clockwork-parts", 5)).toBe("Not enough gold including freight.");
  });
  it("rejects preparation below 20 energy", () => {
    expect(dispatchCaravan({ ...estate(), energy: { [c.id]: 19 } }, c, "ironvale", "greenmere", "clockwork-parts", 1)).toBe("Trader is too tired to prepare cargo.");
  });
  it("rejects non-whole and out-of-range cargo amounts", () => {
    for (const n of [0, -1, 1.5, NaN, Infinity, 21]) expect(dispatchCaravan(estate(), c, "ironvale", "greenmere", "clockwork-parts", n)).toBe("Choose 1–20 whole cargo units.");
  });
  it("rejects identical markets and unknown commodities", () => {
    expect(caravanRoute("ironvale", "ironvale")).toBeUndefined();
    expect(dispatchCaravan(estate(), c, "ironvale", "greenmere", "fake", 1)).toMatch(/different trading posts/);
  });
  it("survives a JSON reload before and after arrival without duplicate payouts", () => {
    const loaded = JSON.parse(JSON.stringify(dispatch(estate()))) as EstateState;
    const settled = advanceCaravans({ ...loaded, day: 2 });
    const reloaded = JSON.parse(JSON.stringify(settled)) as EstateState;
    expect(advanceCaravans(reloaded).gold).toBe(2178);
    expect(reloaded.caravans?.history).toHaveLength(1);
    expect(dispatch(reloaded).caravans?.orders[0]?.id).toBe(2);
  });
  it("longer routes require the authored travel time and freight", () => {
    expect(caravanRoute("manor-crossroads", "moonfen")).toEqual({ days: 3, fee: 20 });
  });
  it("settles through the ordinary sleep flow after updated dawn quotes", () => {
    const sent = dispatch(estate());
    const dawn = endDay({ ...sent, defense: { perfect: true } }, [c]);
    const bid = tradeQuote(dawn.estate, "greenmere", "clockwork-parts")?.bid;
    if (bid === undefined) throw new Error("Missing arrival quotation");
    expect(dawn.estate.caravans?.orders).toHaveLength(0);
    expect(dawn.estate.caravans?.history[0]?.revenue).toBe(bid * 5);
    expect(dawn.estate.exchange?.pending["trade"]).toBeUndefined();
  });
  it("blocks commissions while the household is on an adventure", () => {
    const e = { ...estate(), adventure: {} as NonNullable<EstateState["adventure"]> };
    expect(dispatchCaravan(e, c, "ironvale", "greenmere", "clockwork-parts", 1)).toMatch(/Return to the manor/);
  });
});