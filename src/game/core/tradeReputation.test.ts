import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { advanceCaravans, dispatchCaravan, tradeQuote, tradeRank, tradeRankName, tradeReputation } from "./caravans";
import { buildCharacter, defaultDraft } from "./creation";
import { newEstate, type EstateState } from "./estate";

bootstrapRegistries();
const c = buildCharacter({ ...defaultDraft("avatar"), name: "Trader" }, "avatar");
const base = (): EstateState => { const { weather: _, ...e } = newEstate([c.id]); return { ...e, gold: 5000, defense: { perfect: true } }; };
function delivered(e: EstateState): EstateState {
  const sent = dispatchCaravan(e, c, "ironvale", "greenmere", "clockwork-parts", 1, false, () => 0.99);
  if (typeof sent === "string") throw new Error(sent);
  return advanceCaravans({ ...sent, day: sent.day + 1 });
}

describe("trading-post reputation", () => {
  it("awards both endpoints once when a delivery settles", () => {
    const e = delivered(base());
    expect(tradeReputation(e, "ironvale")).toBe(1);
    expect(tradeReputation(e, "greenmere")).toBe(1);
    expect(tradeReputation(e, "moonfen")).toBe(0);
    expect(advanceCaravans(e)).toBe(e);
  });
  it("unlocks Known at three deliveries and improves destination bids and source supply", () => {
    let e = base();
    const originalAsk = tradeQuote(e, "greenmere", "clockwork-parts")?.ask;
    const originalSupply = tradeQuote(e, "ironvale", "clockwork-parts")?.supply;
    for (let i = 0; i < 3; i++) e = delivered({ ...e, energy: { [c.id]: 100 } });
    expect(tradeRank(e, "greenmere")).toBe(1);
    expect(tradeRankName(e, "greenmere")).toBe("Known");
    expect(tradeQuote(e, "greenmere", "clockwork-parts")?.bid).toBe(Math.floor((originalAsk ?? 0) * 0.85 * 1.01));
    expect(tradeQuote(e, "ironvale", "clockwork-parts")?.supply).toBe((originalSupply ?? 0) + 2);
  });
  it("keeps rank and benefits through a JSON reload", () => {
    let e = base();
    for (let i = 0; i < 3; i++) e = delivered({ ...e, energy: { [c.id]: 100 } });
    const loaded = JSON.parse(JSON.stringify(e)) as EstateState;
    expect(tradeRank(loaded, "ironvale")).toBe(1);
    expect(tradeQuote(loaded, "ironvale", "clockwork-parts")?.supply).toBe(22);
  });
});
