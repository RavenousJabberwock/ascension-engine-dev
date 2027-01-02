import { useState } from "react";
import { CalendarClock, Wallet, TrendingUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { exchangeFor, earlyRedemption, redeemBond, type BondHolding } from "../../core/exchange";
import { investmentDate, investmentSummary } from "../../core/investments";
import { registries } from "../../registries/registry";

const gold = (n: number) => `${Math.round(n).toLocaleString()}g`;
const signed = (n: number) => `${n >= 0 ? "+" : ""}${gold(n)}`;
const bondName = (id: string) => registries.get("bonds", id)?.name ?? id;

export function Investments({ estate, update, openExchange }: { estate: EstateState; update: (next: EstateState | string) => void; openExchange: () => void }) {
  const p = investmentSummary(estate), x = exchangeFor(estate);
  const [confirm, setConfirm] = useState<BondHolding | null>(null);
  const [history, setHistory] = useState<"bonds" | "shares">("bonds");
  return <section className="mt-5 min-w-0">
    <header className="flex flex-wrap items-center justify-between gap-3 border-y border-border py-4">
      <div><h2 className="flex items-center gap-2 text-xl text-primary"><Wallet size={22} />Investments</h2><p className="mt-1 text-sm text-muted-foreground">{investmentDate(estate.day)}</p></div>
      <Button variant="outline" onClick={openExchange}><TrendingUp size={16} />Stock Exchange</Button>
    </header>
    <dl className="grid grid-cols-2 gap-x-4 gap-y-5 border-b border-border py-5 lg:grid-cols-5">
      {[["Invested value", gold(p.investedValue)], ["Treasury", gold(estate.gold)], ["Unrealised share gain", signed(p.unrealized)], ["Recorded realised return", signed(p.realized)], ["Interest at maturity", gold(p.bondInterest)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-mono text-lg">{value}</dd></div>)}
    </dl>
    <h3 className="mt-6 text-lg text-primary">Debt & short exposure</h3>
    <dl className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3">
      {[["Loan owed now", gold(p.debt)], ["Short equity estimate", gold(p.shortEquity)], ["Net financial value", gold(p.financialNetValue)]].map(([label, value]) => <div key={label}><dt className="text-xs text-muted-foreground">{label}</dt><dd className="mt-1 break-words font-mono text-lg">{value}</dd></div>)}
    </dl>
    <p className="mt-2 text-xs text-muted-foreground">Net financial value includes treasury, shares, bond principal and remaining short equity, less current loan debt. It excludes property, farm stock, future interest and closing fees; it is not spendable gold. Short equity uses current quotes, with broker proceeds counted only after subtracting buy-back value.</p>
    {estate.lending?.loan ? <p className="mt-3 text-sm">Loan interest: +{gold(p.loanDailyInterest)} per dawn · estimated amount due {gold(p.loanDueEstimate)} if you make no repayments.</p> : <p className="mt-3 text-sm text-muted-foreground">No outstanding loan.</p>}
    {p.shorts.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No open short positions.</p> : <div className="mt-3 grid gap-3 md:grid-cols-2">{p.shorts.map(s => <article key={s.id} className="min-w-0 rounded-md border border-border p-3 text-sm">
      <h4 className="text-primary">{s.name} · {s.symbol}</h4>
      <p className="mt-2">{s.shares} borrowed shares · entry {gold(s.entry)} · quote {gold(s.price)}</p>
      <p>Broker-held funds {gold(s.locked)} · buy-back value {gold(s.coverValue)} · equity estimate {gold(s.equity)}</p>
      <p className="mt-1 text-muted-foreground">Borrow fee {gold(s.dailyFee)} per dawn · dividends owed {gold(s.dividendOwed)} on dividend days.</p>
      <p className="mt-1 text-muted-foreground">Forced buy-back if the next dawn's quote reaches {gold(s.trigger)}, counted after {gold(s.nextCharges)} of dawn charges. Equity above is before those charges and is an estimate, not a guaranteed exit value.</p>
      {s.marginRisk && <p className="mt-2 text-destructive">Margin-call risk: at today's quote the next dawn's charges would force a buy-back.</p>}
    </article>)}</div>}
    <h3 className="mt-6 text-lg text-primary">Upcoming obligations</h3>
    {p.obligations.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No scheduled obligations.</p> : <ol className="mt-3 divide-y divide-border">{p.obligations.map(s => <li key={s.label} className="flex flex-wrap justify-between gap-2 py-3 text-sm"><div><p>{s.label}</p><p className="mt-1 text-xs text-muted-foreground">{investmentDate(s.day)} · {Math.max(0, s.day - estate.day)} days remaining</p></div><strong className="font-mono">{gold(s.amount)}</strong></li>)}</ol>}
    <h3 className="mt-6 flex items-center gap-2 text-lg text-primary"><CalendarClock size={19} />Upcoming payouts</h3>
    {p.schedule.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No scheduled payouts.</p> : <ol className="mt-3 divide-y divide-border">{p.schedule.map((s, i) => <li key={`${s.day}-${i}`} className="flex flex-wrap justify-between gap-2 py-3 text-sm">
      <div><p>{s.kind === "bond" ? bondName(s.label) : s.label}</p><p className="mt-1 text-xs text-muted-foreground">{investmentDate(s.day)} · {Math.max(0, s.day - estate.day)} days remaining</p></div><strong className="font-mono text-primary">{gold(s.amount)}</strong>
    </li>)}</ol>}
    <h3 className="mt-6 border-t border-border pt-4 text-lg text-primary">Bond holdings</h3>
    {p.bonds.length === 0 && <p className="mt-3 text-sm text-muted-foreground">No bonds held.</p>}
    <div className="mt-3 grid gap-4 md:grid-cols-2">{p.bonds.map(h => <article key={h.id} className="min-w-0 rounded-md border border-border p-4">
      <h4 className="text-primary">{bondName(h.bondId)}</h4><dl className="mt-3 space-y-2 text-sm">
        <div><dt className="text-muted-foreground">Purchased</dt><dd>{investmentDate(h.boughtDay)}</dd></div>
        <div><dt className="text-muted-foreground">Maturity</dt><dd>{investmentDate(h.maturesDay)}</dd></div>
        <div className="flex flex-wrap justify-between gap-2"><dt>Principal → payout</dt><dd className="font-mono">{gold(h.principal)} → {gold(h.payout)}</dd></div>
        <div className="flex justify-between gap-2"><dt>Interest</dt><dd className="font-mono">{gold(h.payout - h.principal)}</dd></div>
      </dl><progress aria-label={`${bondName(h.bondId)} term elapsed`} max={h.maturesDay - h.boughtDay} value={Math.min(h.maturesDay - h.boughtDay, Math.max(0, estate.day - h.boughtDay))} className="mt-3 h-2 w-full accent-primary" />
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{Math.max(0, h.maturesDay - estate.day)} days remaining</span><Button size="sm" variant="secondary" disabled={Boolean(estate.adventure)} onClick={() => setConfirm(h)}>{estate.day >= h.maturesDay ? "Collect payout" : "Redeem early"}</Button></div>
    </article>)}</div>
    {confirm && <div role="dialog" aria-modal="true" aria-label="Confirm bond redemption" className="fixed inset-0 z-50 flex items-center justify-center bg-background/95 p-4"><div className="w-full max-w-md rounded-md border border-border bg-card p-5">
      <h3 className="text-lg text-primary">{bondName(confirm.bondId)}</h3><p className="mt-3 text-sm">{estate.day >= confirm.maturesDay ? `Collect the full ${gold(confirm.payout)} payout.` : `Receive ${gold(earlyRedemption(confirm))}. Lose ${gold(confirm.principal - earlyRedemption(confirm))} of principal and forfeit ${gold(confirm.payout - confirm.principal)} interest.`}</p>
      <div className="mt-5 flex flex-wrap gap-2"><Button onClick={() => { update(redeemBond(estate, confirm.id)); setConfirm(null); }}>Confirm redemption</Button><Button variant="outline" onClick={() => setConfirm(null)}>Cancel</Button></div>
    </div></div>}
    <h3 className="mt-6 border-t border-border pt-4 text-lg text-primary">Share holdings</h3>
    {p.stocks.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">No shares held.</p> : <div className="mt-3 overflow-x-auto"><table className="w-full text-left text-sm"><thead className="text-xs text-muted-foreground"><tr><th className="py-2 pr-4">Company</th><th className="pr-4">Shares</th><th className="pr-4">Cost basis</th><th className="pr-4">Value</th><th>Gain / loss</th></tr></thead><tbody>{p.stocks.map(s => <tr key={s.id} className="border-t border-border"><td className="py-3 pr-4">{s.name}<span className="block text-xs text-muted-foreground">{s.symbol}</span></td><td className="pr-4 font-mono">{s.shares}</td><td className="pr-4 whitespace-nowrap font-mono">{gold(s.cost)}</td><td className="pr-4 whitespace-nowrap font-mono">{gold(s.value)}</td><td className="whitespace-nowrap font-mono">{signed(s.unrealized)}</td></tr>)}</tbody></table></div>}
    <h3 className="mt-6 border-t border-border pt-4 text-lg text-primary">Investment history</h3>
    <div className="mt-3 flex gap-2" role="tablist" aria-label="Investment history"><Button role="tab" aria-selected={history === "bonds"} variant={history === "bonds" ? "default" : "outline"} onClick={() => setHistory("bonds")}>Bond settlements</Button><Button role="tab" aria-selected={history === "shares"} variant={history === "shares" ? "default" : "outline"} onClick={() => setHistory("shares")}>Shares & dividends</Button></div>
    <p className="mt-2 text-xs text-muted-foreground">Settlements and share accounting recorded from this update onward; existing active holdings are included above.</p>
    <ul className="mt-3 divide-y divide-border text-sm">{history === "bonds" ? (x.bondHistory ?? []).map(h => <li key={h.id} className="py-3"><p>{bondName(h.bondId)} · {h.status === "matured" ? "Matured" : "Redeemed early"} · {gold(h.received)} received · {signed(h.received - h.principal)} return</p><p className="mt-1 text-xs text-muted-foreground">{investmentDate(h.settledDay)}</p></li>) : (x.transactions ?? []).map((t, i) => <li key={i} className="py-3"><p>{t.kind === "dividend" ? "Dividends" : `${t.kind === "buy" ? "Bought" : "Sold"} ${t.quantity} ${registries.get("stocks", t.stockId ?? "")?.name ?? "shares"}`} · {signed(t.amount)}{t.kind === "sell" ? ` · ${signed(t.profit)} realised` : ""}</p><p className="mt-1 text-xs text-muted-foreground">{investmentDate(t.day)}</p></li>)}</ul>
    {(history === "bonds" ? !x.bondHistory?.length : !x.transactions?.length) && <p className="mt-3 text-sm text-muted-foreground">No recorded transactions.</p>}
  </section>;
}