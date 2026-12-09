import { useState } from "react";
import { HandCoins } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { DEFAULT_BAN, LOAN_FEE_RATE, creditFactors, creditScore, loanRate, LOAN_MAX, LOAN_MIN, LOAN_TERM, dailyInterest, repayLoan, takeLoan } from "../../core/lending";

export function Moneylender({ estate, update }: { estate: EstateState; update: (next: EstateState | string) => void }) {
  const [amount, setAmount] = useState(500);
  const l = estate.lending, loan = l?.loan;
  const banned = l?.bannedUntil !== undefined && estate.day < l.bannedUntil;
  const ok = Number.isSafeInteger(amount) && amount >= LOAN_MIN && amount <= LOAN_MAX;
  return <section className="mt-7 border-t border-border pt-4">
    <h3 className="flex items-center gap-2 text-lg text-primary"><HandCoins size={18} />Moneylender</h3>
    <p className="mt-1 text-sm text-muted-foreground">Borrow {LOAN_MIN}–{LOAN_MAX}g for {LOAN_TERM} days: a {Math.round(LOAN_FEE_RATE * 100)}% fee up front plus daily interest set by your credit score and locked when you borrow. Whatever is owed is collected on the due day; if your purse falls short, it is emptied and you are refused credit for {DEFAULT_BAN} days.</p>
    <div className="mt-3 rounded-md border border-border p-3 text-sm">
      <p className="text-primary">Credit score {creditScore(estate)}/100 · today's rate {(loanRate(estate) * 100).toFixed(2)}% per dawn</p>
      <ul className="mt-1 text-xs text-muted-foreground">{creditFactors(estate).map(f => <li key={f.label}>{f.label}: {f.points >= 0 ? "+" : ""}{f.points}</li>)}</ul>
    </div>
    {loan ? <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
      <span>Owed {loan.owed}g · due day {loan.dueDay} ({Math.max(0, loan.dueDay - estate.day)} days left) · +{dailyInterest(loan.principal, loan.rate)}g per dawn</span>
      <Button size="sm" disabled={estate.gold < loan.owed} onClick={() => update(repayLoan(estate, loan.owed))}>Repay all · {loan.owed}g</Button>
      <Button size="sm" variant="secondary" disabled={estate.gold < 1} onClick={() => update(repayLoan(estate, Math.min(estate.gold, loan.owed)))}>Repay what I can</Button>
    </div> : banned ? <p className="mt-3 text-sm text-destructive">The moneylender refuses you until day {l?.bannedUntil}.</p> :
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <input aria-label="Loan amount" type="number" min={LOAN_MIN} max={LOAN_MAX} step={1} value={Number.isNaN(amount) ? "" : amount} onChange={e => setAmount(e.target.valueAsNumber)} className="w-24 rounded-md border border-border bg-background px-2 py-1 text-foreground" />
        <Button size="sm" disabled={!ok} onClick={() => update(takeLoan(estate, amount))}>Borrow · owe {ok ? amount + Math.ceil(amount * LOAN_FEE_RATE) : "—"}g</Button>
      </div>}
    {(l?.history.length ?? 0) > 0 && <ul className="mt-3 space-y-1 text-xs text-muted-foreground">{l?.history.slice(0, 5).map((h, i) => <li key={i}>Day {h.day}: {h.text}</li>)}</ul>}
  </section>;
}
