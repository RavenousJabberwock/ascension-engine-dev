import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { newEstate, type EstateState } from "./estate";
import { morningDesk } from "./morningDesk";
import { allQuests } from "./quests";
import { allTerritories } from "./governance";
import { allRivals, rivalRenown } from "./rivals";
import { renown } from "./renown";

bootstrapRegistries();
const c = createCharacter({ id: "head", name: "Arlen" });
const e = (): EstateState => newEstate([c.id]);
const ids = (estate: EstateState) => morningDesk(estate, [c]).map((i) => i.id);

describe("read-only Morning Desk", () => {
  it("does not mutate saves or expose hidden destinations", () => {
    const estate = e();
    const before = JSON.stringify(estate);
    const items = morningDesk(estate, [c]);
    expect(JSON.stringify(estate)).toBe(before);
    expect(JSON.stringify(items)).not.toMatch(/Stillwater|Sanctuary|refuge/i);
    expect(ids(estate)).not.toContain("visitor");
    expect(ids(estate)).not.toContain("harvest");
  });
  it("shows only current eligible visitors, respecting charter requirements", () => {
    const estate: EstateState = { ...e(), pendingEvent: { id: "greenmere-water-rights", day: 1 } };
    expect(ids(estate)).not.toContain("visitor");
    estate.governance = { totalIncome: 0, holdings: { "greenmere-fields": { level: 1, policyId: "stewardship", unrest: 30, acquiredDay: 1 } } };
    expect(ids(estate)).toContain("visitor");
    estate.day = 2;
    expect(ids(estate)).not.toContain("visitor");
  });
  it("shows raids, unresolved ambushes and collectors with real deadlines", () => {
    const estate: EstateState = { ...e(), defense: { pending: { who: "bandit gang", power: 10, day: 1, foes: ["bandit"] } }, tavern: { checkedDay: 1, heat: 80, profits: 0, net: 0, bannedUntil: 0, history: [], demand: { amount: 50, dueDay: 3 } }, caravans: { nextId: 2, supplyDay: 1, reserved: {}, history: [], orders: [{ id: 1, sourceId: "a", destinationId: "b", itemId: "bread-loaf", quantity: 3, sentDay: 1, arrivesDay: 2, cost: 30, fee: 5, expectedRevenue: 40, ambushPending: true }] } };
    const items = morningDesk(estate, [c]);
    expect(items.find((i) => i.id === "raid")?.urgent).toBe(true);
    expect(items.find((i) => i.id === "tavern-demand")?.detail).toContain("50g by Day 3");
    expect(items.find((i) => i.id === "caravan-ambush")?.view).toBe("caravans");
    estate.caravans!.orders[0]!.escortOutcome = "victory";
    expect(ids(estate)).not.toContain("caravan-ambush");
  });
  it("does not show expired or spent tavern invitations", () => {
    const estate: EstateState = { ...e(), tavern: { checkedDay: 1, heat: 0, profits: 0, net: 0, bannedUntil: 0, history: [], invitation: { expiresDay: 1, roundsLeft: 1 } } };
    expect(ids(estate)).toContain("tavern-invite");
    estate.tavern!.invitation!.roundsLeft = 0;
    expect(ids(estate)).not.toContain("tavern-invite");
    estate.tavern!.invitation = { expiresDay: 0, roundsLeft: 1 };
    expect(ids(estate)).not.toContain("tavern-invite");
  });
  it("highlights a loan in its last five days without changing interest", () => {
    const estate: EstateState = { ...e(), day: 20, lending: { history: [], loan: { principal: 100, owed: 110, takenDay: 1, lastDay: 20, dueDay: 26 } } };
    expect(ids(estate)).not.toContain("loan-due");
    estate.day = 21;
    const item = morningDesk(estate, [c]).find((i) => i.id === "loan-due");
    expect(item?.urgent).toBe(true);
    expect(item?.detail).toContain("110g is owed by Day 26");
    expect(estate.lending?.loan?.owed).toBe(110);
  });
  it("lists recent logs only, and never claims a fresh report was an NPC action", () => {
    const estate: EstateState = { ...e(), day: 4, log: [{ day: 4, text: "A caravan arrives." }, { day: 3, text: "Tribute comes in." }, { day: 2, text: "An old report." }] };
    const details = morningDesk(estate, [c]).filter((i) => i.id.startsWith("log-")).map((i) => i.detail);
    expect(details).toEqual(["A caravan arrives.", "Tribute comes in."]);
  });
  it("uses real rival renown and respects the first-month grace period", () => {
    const estate = e();
    const rival = allRivals()[0]!;
    const item = morningDesk(estate, [c]).find((i) => i.id === `rival-${rival.id}`);
    expect(item?.detail).toContain(`Renown ${rivalRenown(estate, rival)} against your ${renown(estate)}`);
    expect(item?.urgent).toBe(false);
    expect(item?.detail).toContain("ignore a young house");
    estate.day = 31;
    expect(morningDesk(estate, [c]).find((i) => i.id === item?.id)?.detail).toContain("raises your market prices");
  });
  it("flags restless owned lands, not unclaimed territory", () => {
    const estate = e();
    expect(ids(estate)).not.toContain("unrest");
    const territory = allTerritories()[0]!;
    estate.governance = { totalIncome: 0, holdings: { [territory.id]: { level: 1, policyId: "stewardship", unrest: 60, acquiredDay: 1 } } };
    const item = morningDesk(estate, [c]).find((i) => i.id === "unrest");
    expect(item?.detail).toContain(territory.name);
    expect(item?.urgent).toBe(true);
    expect(item?.view).toBe("politics");
  });
  it("shows completed unclaimed quests, not completed unaccepted or already claimed ones", () => {
    const estate = e();
    const q = allQuests().find((q) => q.objectives.every((o) => o.kind === "item"))!;
    expect(q).toBeDefined();
    for (const o of q.objectives) estate.inventory[o.target!] = o.count;
    expect(ids(estate)).not.toContain("quests-ready");
    estate.quests = { [q.id]: { acceptedDay: 1 } };
    expect(ids(estate)).toContain("quests-ready");
    estate.quests[q.id]!.claimedDay = 1;
    expect(ids(estate)).not.toContain("quests-ready");
  });
});
