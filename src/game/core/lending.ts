/** Moneylender loans: one loan at a time, simple daily interest charged once per dawn. */
import type { EstateState } from "./estate";

export interface Loan { principal: number; owed: number; takenDay: number; dueDay: number; lastDay: number }
export interface LendingState { loan?: Loan; bannedUntil?: number; history: { day: number; text: string }[] }
export const LOAN_MAX = 2000, LOAN_MIN = 50, LOAN_TERM = 30, LOAN_DAILY_RATE = 0.01, LOAN_FEE_RATE = 0.05, DEFAULT_BAN = 30;
export const dailyInterest = (principal: number) => Math.max(1, Math.ceil(principal * LOAN_DAILY_RATE));
const lendingFor = (e: EstateState): LendingState => e.lending ?? { history: [] };
const log = (l: LendingState, day: number, text: string) => [{ day, text }, ...l.history].slice(0, 30);

export function takeLoan(e: EstateState, amount: number): EstateState | string {
  const l = lendingFor(e);
  if (l.loan) return "Repay your current loan first.";
  if (l.bannedUntil !== undefined && e.day < l.bannedUntil) return `The moneylender refuses you until day ${l.bannedUntil}.`;
  if (!Number.isSafeInteger(amount) || amount < LOAN_MIN || amount > LOAN_MAX) return `Borrow ${LOAN_MIN}–${LOAN_MAX} whole gold.`;
  const owed = amount + Math.ceil(amount * LOAN_FEE_RATE);
  const loan: Loan = { principal: amount, owed, takenDay: e.day, dueDay: e.day + LOAN_TERM, lastDay: e.day };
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
  const next: LendingState = left > 0 ? { ...rest, loan: { ...loan, owed: left } } : rest;
  return { ...e, gold: e.gold - pay, lending: { ...next, history: log(l, e.day, left > 0 ? `Repaid ${pay}g; ${left}g still owed.` : `Repaid ${pay}g; loan cleared.`) } };
}

/** Dawn: add interest for each new day, then collect on the due day. Idempotent per day. */
export function advanceLending(e: EstateState): EstateState {
  const l = e.lending, loan = l?.loan;
  if (!l || !loan || loan.lastDay >= e.day) return e;
  const days = Math.min(e.day, loan.dueDay) - loan.lastDay;
  const owed = loan.owed + Math.max(0, days) * dailyInterest(loan.principal);
  if (e.day < loan.dueDay) return { ...e, lending: { ...l, loan: { ...loan, owed, lastDay: e.day } } };
  const seized = Math.min(e.gold, owed);
  const { loan: _old, ...rest } = l;
  if (seized === owed) return { ...e, gold: e.gold - seized, lending: { ...rest, history: log(l, e.day, `Loan due: the moneylender collected ${seized}g.`) } };
  return { ...e, gold: e.gold - seized, lending: { ...rest, bannedUntil: e.day + DEFAULT_BAN, history: log(l, e.day, `Defaulted: ${seized}g seized of ${owed}g owed; no loans until day ${e.day + DEFAULT_BAN}.`) } };
}
