import { useState } from "react";
import { Landmark, TrendingUp, TrendingDown } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { allStocks, exchangeFor, brokerageFee, tradeShares, nextDividendDay, DIVIDEND_INTERVAL } from "../../core/exchange";
import { MarketCondition } from "./RegionalNews";
import { MarketExports } from "./MarketExports";
import { CrownBonds } from "./CrownBonds";
import { Moneylender } from "./Moneylender";
import { openShort, coverShort, shortsOf, assessShort, SHORT_MARGIN, MARGIN_CALL } from "../../core/shorts";

export function StockExchange({ estate, update }: { estate: EstateState; update: (next: EstateState | string) => void }) {
  const stocks = allStocks();
  const [selected, setSelected] = useState(stocks[0]?.id ?? "");
  const [quantity, setQuantity] = useState(1);
  const x = exchangeFor(estate);
  const stock = stocks.find(s => s.id === selected), quote = x.quotes[selected], held = x.holdings[selected];
  const total = stocks.reduce((sum, s) => sum + (x.holdings[s.id]?.shares ?? 0) * (x.quotes[s.id]?.price ?? s.basePrice), 0);
  const cost = Object.values(x.holdings).reduce((sum, h) => sum + h.cost, 0);
  const valid = Number.isSafeInteger(quantity) && quantity >= 1 && quantity <= 10000;
  const value = (quote?.price ?? 0) * (valid ? quantity : 0);
  const history = quote?.history ?? [];
  const low = Math.min(...history.map(p => p.price)) - 2;
  const high = Math.max(...history.map(p => p.price)) + 2;
  const points = history.map((p, i) => `${history.length === 1 ? 150 : i * 300 / (history.length - 1)},${85 - (p.price - low) / (high - low) * 70}`).join(" ");
  return <section className="mt-5">
    <div className="flex flex-wrap items-center justify-between gap-4 border-y border-border py-4">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Landmark size={22} />Marches Stock Exchange</h2>
      <dl className="flex flex-wrap gap-6 text-sm">
        <div><dt className="text-muted-foreground">Treasury</dt><dd className="font-mono">{estate.gold}g</dd></div>
        <div><dt className="text-muted-foreground">Portfolio</dt><dd className="font-mono">{total}g</dd></div>
        <div><dt className="text-muted-foreground">Unrealised gain / loss</dt><dd className="font-mono">{total >= cost ? "+" : ""}{Math.round(total - cost)}g</dd></div>
        <div><dt className="text-muted-foreground">Next dividend</dt><dd>Day {nextDividendDay(estate.day)}</dd></div>
      </dl>
    </div>
    <MarketCondition estate={estate} />
    <MarketExports estate={estate} exchange />
    <div className="mt-5 grid gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      <div className="min-w-0 overflow-x-auto"><table className="w-full text-left text-sm">
        <thead className="text-xs text-muted-foreground"><tr className="border-b border-border"><th className="py-3">Company</th><th>Quote</th><th>Daily</th><th>Owned</th></tr></thead>
        <tbody>{stocks.map(s => { const q = x.quotes[s.id]; if (!q) return null; const change = q.price - q.previous;
          return <tr key={s.id} className={`border-b border-border ${selected === s.id ? "bg-secondary/60" : ""}`}>
            <td className="py-3 pr-2"><Button variant="ghost" className="h-auto max-w-full flex-col items-start whitespace-normal px-2 text-left" onClick={() => setSelected(s.id)}><span className="font-mono text-primary">{s.symbol}</span><span>{s.name}</span></Button></td>
            <td className="pr-3 font-mono">{q.price}g</td><td className="pr-3"><span className="flex items-center gap-1 whitespace-nowrap">{change >= 0 ? <TrendingUp size={14} /> : <TrendingDown size={14} />}{change >= 0 ? "+" : ""}{change}g</span></td><td className="font-mono">{x.holdings[s.id]?.shares ?? 0}</td>
          </tr>;
        })}</tbody></table></div>
      {stock && quote && <div className="min-w-0 border-l border-border pl-4">
        <h3 className="text-xl text-primary">{stock.name}</h3><p className="mt-1 text-sm text-muted-foreground">{stock.description}</p>
        <div className="mt-4 flex items-end gap-3"><span className="font-mono text-3xl">{quote.price}g</span><span className="text-sm text-muted-foreground">per share</span></div>
        <svg viewBox="0 0 300 100" role="img" aria-label={`${stock.name} closing price history`} className="mt-4 h-28 w-full border-b border-border text-primary"><polyline points={points} fill="none" stroke="currentColor" strokeWidth="2" />{history.length === 1 && <circle cx="150" cy="50" r="3" fill="currentColor" />}</svg>
        <p className="mt-2 text-xs text-muted-foreground">Day {history[0]?.day}–{x.lastDay} · {history.length} closing quote(s)</p>
        <ul className="mt-3 space-y-1 text-sm text-muted-foreground">{quote.reasons.map(r => <li key={r}>{r}</li>)}</ul>
        <div className="mt-5 border-t border-border pt-4">
          <label htmlFor="share-quantity" className="text-sm">Shares</label>
          <input id="share-quantity" type="number" min={1} max={10000} step={1} value={Number.isNaN(quantity) ? "" : quantity} onChange={e => setQuantity(e.target.valueAsNumber)} className="ml-3 w-24 rounded-md border border-border bg-background px-2 py-1 text-foreground" />
          <p className="mt-2 text-xs text-muted-foreground">Brokerage: 1%, minimum 1g · {valid ? `${brokerageFee(value)}g on this order` : "Enter whole shares"}</p>
          <div className="mt-3 flex flex-wrap gap-2"><Button disabled={!valid || estate.gold < value + brokerageFee(value)} onClick={() => update(tradeShares(estate, selected, "buy", quantity))}>Buy · {value + brokerageFee(value)}g</Button><Button variant="secondary" disabled={!valid || (held?.shares ?? 0) < quantity} onClick={() => update(tradeShares(estate, selected, "sell", quantity))}>Sell · {Math.max(0, value - brokerageFee(value))}g</Button></div>
          <p className="mt-3 text-sm">Owned: {held?.shares ?? 0} · Cost basis: {Math.round(held?.cost ?? 0)}g</p>
          <div className="mt-4 border-t border-border pt-3">
            <h4 className="text-sm text-primary">Short selling</h4>
            <p className="mt-1 text-xs text-muted-foreground">Sell borrowed shares now and buy them back later. Posts {SHORT_MARGIN * 100}% collateral; small daily borrowing fee and any dividends are owed; the broker buys back automatically at dawn if the price reaches {MARGIN_CALL}× your entry, or sooner once fees and dividends have worn the held funds down to the cost of buying back.</p>
            <div className="mt-2 flex flex-wrap gap-2"><Button variant="outline" disabled={!valid || estate.gold < Math.ceil(value * SHORT_MARGIN) + brokerageFee(value)} onClick={() => update(openShort(estate, selected, quantity))}>Short · {Math.ceil(value * SHORT_MARGIN) + brokerageFee(value)}g collateral</Button><Button variant="outline" disabled={!valid || (shortsOf(estate)[selected]?.shares ?? 0) < quantity} onClick={() => update(coverShort(estate, selected, quantity))}>Buy back</Button></div>
            {(() => { const p = shortsOf(estate)[selected], a = assessShort(estate, selected); return p && a ? <p className="mt-2 text-sm">Shorted: {p.shares} at {Math.round(p.entry)}g · {(p.entry - quote.price) >= 0 ? "+" : ""}{Math.round((p.entry - quote.price) * p.shares)}g · forced buy-back if the next dawn's quote reaches {a.trigger}g (after {a.nextCharges}g of dawn charges)</p> : null; })()}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">{stock.dividend ? `${stock.dividend}g per share every ${DIVIDEND_INTERVAL} days` : "Growth company · no dividend"}</p>
        </div>
      </div>}
    </div>
    <CrownBonds estate={estate} update={update} />
    <Moneylender estate={estate} update={update} />
    <h3 className="mt-7 border-t border-border pt-4 text-lg text-primary">Broker’s ledger</h3>
    {x.ledger.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No orders recorded.</p>}
    <ul className="mt-2 space-y-2 text-sm">{x.ledger.slice(0, 12).map((entry, i) => <li key={`${entry.day}-${i}`}><span className="mr-2 text-muted-foreground">Day {entry.day}</span>{entry.text}</li>)}</ul>
  </section>;
}