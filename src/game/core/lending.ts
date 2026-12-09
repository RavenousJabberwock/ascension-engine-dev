/** Moneylender loans: one loan at a time, simple daily interest charged once per dawn. */
import type { EstateState } from "./estate";
import { renown } from "./renown";

export interface Loan { principal: number; owed: number; takenDay: number; dueDay: number; lastDay: number; /** Daily rate locked at borrowing; older loans use 1%. */ rate?: number }
export interface LendingState { loan?: Loan; bannedUntil?: number; repaid?: number; defaults?: number; history: { day: number; text: string }[] }
export const LOAN_MAX = 2000, LOAN_MIN = 50, LOAN_TERM = 30, LOAN_DAILY_RATE = 0.01, LOAN_FEE_RATE = 0.05, DEFAULT_BAN = 30;
export const dailyInterest = (principal: number, rate = LOAN_DAILY_RATE) => Math.max(1, Math.ceil(principal * rate));
export interface CreditFactor { label: string; points: number }
/** Credit score 0–100 from standing (renown/titles) and repayment history. */
export function creditFactors(e: EstateState): CreditFactor[] {
  const l = e.lending;
  return [
    { label: "Base standing", points: 40 },
    { label: "Social status and reputation", points: Math.min(30, Math.floor(renown(e) / 10)) },
    { label: "Loans repaid in full", points: Math.min(30, (l?.repaid ?? 0) * 10) },
    { label: "Defaults", points: -(l?.defaults ?? 0) * 25 },
  ];
}
export const creditScore = (e: EstateState) => Math.max(0, Math.min(100, creditFactors(e).reduce((s, f) => s + f.points, 0)));
/** 2% per day at score 0 down to 0.5% at score 100. */
export const loanRate = (e: EstateState) => Math.round((0.02 - 0.015 * creditScore(e) / 100) * 10000) / 10000;
const lendingFor = (e: EstateState): LendingState => e.lending ?? { history: [] };
const log = (l: LendingState, day: number, text: string) => [{ day, text }, ...l.history].slice(0, 30);

export function takeLoan(e: EstateState, amount: number): EstateState | string {
  const l = lendingFor(e);
  if (l.loan) return "Repay your current loan first.";
  if (l.bannedUntil !== undefined && e.day < l.bannedUntil) return `The moneylender refuses you until day ${l.bannedUntil}.`;
  if (!Number.isSafeInteger(amount) || amount < LOAN_MIN || amount > LOAN_MAX) return `Borrow ${LOAN_MIN}–${LOAN_MAX} whole gold.`;
  const owed = amount + Math.ceil(amount * LOAN_FEE_RATE);
  const loan: Loan = { principal: amount, owed, takenDay: e.day, dueDay: e.day + LOAN_TERM, lastDay: e.day, rate: loanRate(e) };
  return { ...e, gold: e.gold + amount, lending: { ...l, loan, history: log(l, e.day, `Borrowed ${amount}g; ${owed}g owed including fee, due day ${loan.dueDay}.`) } };
}

export function repayLoan(e: EstateState, amount: number): EstateState | string {
  const l = lendingFor(e), loan = l.loan;
  if (!loan) return "You owe nothing.";
  if (!Number.isSafeInteger(amount) || amount < 1) return "Repay a whole amount of gold.";
  const pay = Math.min(amount, loan.owed);
  if (e.gold < pay) return "Not enough gold.";
  const left = loan.owed - pay;
  const { loan: _old, ...rest } = l;
  const next: LendingState = left > 0 ? { ...rest, loan: { ...loan, owed: left } } : { ...rest, repaid: (l.repaid ?? 0) + 1 };
  return { ...e, gold: e.gold - pay, lending: { ...next, history: log(l, e.day, left > 0 ? `Repaid ${pay}g; ${left}g still owed.` : `Repaid ${pay}g; loan cleared.`) } };
}

/** Dawn: add interest for each new day, then collect on the due day. Idempotent per day. */
export function advanceLending(e: EstateState): EstateState {
  const l = e.lending, loan = l?.loan;
  if (!l || !loan || loan.lastDay >= e.day) return e;
  const days = Math.min(e.day, loan.dueDay) - loan.lastDay;
  const owed = loan.owed + Math.max(0, days) * dailyInterest(loan.principal, loan.rate);
  if (e.day < loan.dueDay) return { ...e, lending: { ...l, loan: { ...loan, owed, lastDay: e.day } } };
  const seized = Math.min(e.gold, owed);
  const { loan: _old, ...rest } = l;
  if (seized === owed) return { ...e, gold: e.gold - seized, lending: { ...rest, repaid: (l.repaid ?? 0) + 1, history: log(l, e.day, `Loan due: the moneylender collected ${seized}g.`) } };
  return { ...e, gold: e.gold - seized, lending: { ...rest, defaults: (l.defaults ?? 0) + 1, bannedUntil: e.day + DEFAULT_BAN, history: log(l, e.day, `Defaulted: ${seized}g seized of ${owed}g owed; no loans until day ${e.day + DEFAULT_BAN}.`) } };
}
