import { beforeAll, describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { advanceExchange, exchangeFor, recordExchangeAction, tradeShares } from "./exchange";
import { buy, endDay, newEstate, type EstateState } from "./estate";
import { setRegionalCondition } from "./livingWorld";
beforeAll(bootstrapRegistries);
const estate = () => ({ ...newEstate([]), gold: 1000 });
function result(value: EstateState | string): EstateState { if (typeof value === "string") throw new Error(value); return value; }
describe("stock exchange", () => {
  it("charges gold and brokerage, tracks holdings and prevents overselling", () => {
    const e = result(tradeShares(estate(), "caravan", "buy", 2));
    expect(e.gold).toBe(919);
    expect(e.exchange?.holdings["caravan"]).toEqual({ shares: 2, cost: 81 });
    const sold = result(tradeShares(e, "caravan", "sell", 1));
    expect(sold.gold).toBe(958);
    expect(sold.exchange?.holdings["caravan"]).toEqual({ shares: 1, cost: 40.5 });
    expect(typeof tradeShares(sold, "caravan", "sell", 2)).toBe("string");
    expect(typeof tradeShares({ ...e, gold: 40 }, "caravan", "buy", 1)).toBe("string");
    expect(typeof tradeShares(e, "caravan", "buy", 0.5)).toBe("string");
    expect(typeof tradeShares(e, "caravan", "buy", NaN)).toBe("string");
  });
  it("road raids hurt caravans compared to the same day with quiet roads", () => {
    const e = { ...estate(), exchange: exchangeFor(estate()), day: 2 };
    const raid = advanceExchange(setRegionalCondition(e, "road-raids"));
    const quiet = advanceExchange(setRegionalCondition(e, "quiet-roads"));
    expect(raid.exchange?.quotes["caravan"]?.price).toBeLessThan(quiet.exchange?.quotes["caravan"]?.price ?? 0);
  });
  it("commerce impacts quotes once, even after saving", () => {
    const base = { ...estate(), exchange: exchangeFor(estate()) };
    let active = base;
    for (let i = 0; i < 10; i++) active = result(buy(active, "bread-loaf")) as typeof base;
    const moved = advanceExchange({ ...active, day: 2 });
    const idle = advanceExchange({ ...base, day: 2 });
    expect(moved.exchange?.quotes["harvest"]?.price).toBeGreaterThan(idle.exchange?.quotes["harvest"]?.price ?? 0);
    expect(moved.exchange?.pending).toEqual({});
    expect(advanceExchange(JSON.parse(JSON.stringify(moved)))).toEqual(moved);
  });
  it("new dungeon clears and quest claims improve exposed companies, not old achievements", () => {
    const base = { ...estate(), exchange: exchangeFor(estate()), day: 2 };
    const progress = advanceExchange({ ...base, journeyProgress: { visited: [], cleared: ["bandit-camp", "sunken-crypt"] }, quests: { test: { acceptedDay: 1, claimedDay: 1 } } });
    expect(progress.exchange?.quotes["frontier"]?.price).toBeGreaterThan(advanceExchange(base).exchange?.quotes["frontier"]?.price ?? 0);
    const next = advanceExchange({ ...progress, day: 3 });
    expect(next.exchange?.quotes["frontier"]?.reasons).not.toContain("Household commerce, contracts or secured routes");
    const old = { ...estate(), journeyProgress: { visited: [], cleared: ["bandit-camp"] } };
    expect(exchangeFor(old).seenClears).toEqual(["bandit-camp"]);
  });
  it("pays seventh-day dividends only once and keeps positions through reload", () => {
    const held = result(tradeShares(estate(), "caravan", "buy", 2));
    const next = advanceExchange({ ...held, day: 7 });
    expect(next.gold).toBe(held.gold + 2);
    const restored: EstateState = JSON.parse(JSON.stringify(next));
    expect(advanceExchange(restored).gold).toBe(next.gold);
    expect(restored.exchange?.holdings).toEqual(held.exchange?.holdings);
  });
  it("initializes old saves and updates at estate dawn with deterministic bounded quotes", () => {
    const e = estate();
    const next = endDay(e, []).estate;
    expect(next.exchange?.lastDay).toBe(2);
    expect(next.exchange?.quotes["caravan"]?.history).toHaveLength(2);
    const action = recordExchangeAction(e, "job");
    expect(advanceExchange({ ...action, day: 2 })).toEqual(advanceExchange({ ...action, day: 2 }));
    let long = next;
    for (let day = 3; day <= 100; day++) long = advanceExchange({ ...long, day });
    expect(long.exchange?.quotes["caravan"]?.history).toHaveLength(30);
    expect(long.exchange?.quotes["caravan"]?.price).toBeGreaterThanOrEqual(5);
  });
});