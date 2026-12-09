import { describe, expect, it } from "vitest";
import { advanceLending, creditScore, dailyInterest, loanRate, repayLoan, takeLoan } from "./lending";
import { newEstate, type EstateState } from "./estate";
const r = (v: EstateState | string) => { if (typeof v === "string") throw new Error(v); return v; };
const base = () => ({ ...newEstate([]), gold: 0 });
describe("lending", () => {
  it("borrowing 1000g owes 1050g and adds the locked daily interest once per dawn", () => {
    let e = r(takeLoan(base(), 1000));
    expect(e.gold).toBe(1000);
    expect(e.lending?.loan?.owed).toBe(1050);
    const daily = dailyInterest(1000, e.lending?.loan?.rate);
    e = advanceLending({ ...e, day: e.day + 1 });
    expect(e.lending?.loan?.owed).toBe(1050 + daily);
    expect(advanceLending(e).lending?.loan?.owed).toBe(1050 + daily);
  });
  it("allows one loan and enforces limits", () => {
    const e = r(takeLoan(base(), 100));
    expect(typeof takeLoan(e, 100)).toBe("string");
    expect(typeof takeLoan(base(), 49)).toBe("string");
    expect(typeof takeLoan(base(), 2001)).toBe("string");
  });
  it("full repayment clears the loan", () => {
    const t = r(takeLoan({ ...base(), gold: 500 }, 100));
    const e = r(repayLoan(t, 999));
    expect(e.gold).toBe(600 - 105);
    expect(e.lending?.loan).toBeUndefined();
  });
  it("collects at the due day, and default seizes the purse and bans borrowing", () => {
    const t = r(takeLoan(base(), 100));
    const paid = advanceLending({ ...t, day: t.day + 30, gold: 1000 });
    expect(paid.gold).toBe(1000 - 105 - 30 * dailyInterest(100, t.lending?.loan?.rate));
    const d = advanceLending({ ...t, day: t.day + 30, gold: 20 });
    expect(d.gold).toBe(0);
    expect(typeof takeLoan(d, 100)).toBe("string");
  });
  it("repaying raises the credit score and lowers the rate; a default lowers it", () => {
    const e = base(), start = creditScore(e);
    const good = { ...e, lending: { history: [], repaid: 2 } };
    expect(creditScore(good)).toBe(start + 20);
    expect(loanRate(good)).toBeLessThan(loanRate(e));
    const bad = { ...e, lending: { history: [], defaults: 1 } };
    expect(creditScore(bad)).toBe(Math.max(0, start - 25));
    expect(loanRate(bad)).toBeGreaterThan(loanRate(e));
    const t = r(takeLoan({ ...base(), gold: 500 }, 100));
    expect(r(repayLoan(t, 105)).lending?.repaid).toBe(1);
    expect(advanceLending({ ...t, day: t.day + 30, gold: 0 }).lending?.defaults).toBe(1);
  });
});
