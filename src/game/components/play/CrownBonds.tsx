import { useState } from "react";
import { ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { allBonds, bondPayout, buyBond, earlyRedemption, exchangeFor, redeemBond } from "../../core/exchange";

export function CrownBonds({ estate, update }: { estate: EstateState; update: (next: EstateState | string) => void }) {
  const bonds = allBonds();
  const [amounts, setAmounts] = useState<Record<string, number>>({});
  const held = exchangeFor(estate).bonds ?? [];
  return <section className="mt-7 border-t border-border pt-4">
    <h3 className="flex items-center gap-2 text-lg text-primary"><ScrollText size={18} />Bonds</h3>
    <p className="mt-1 text-sm text-muted-foreground">Lend gold for a fixed term and receive it back with interest at dawn on the maturity day. Cashing in early returns 90% and no interest.</p>
    <div className="mt-4 grid gap-4 md:grid-cols-3">{bonds.map(b => { const amt = amounts[b.id] ?? b.minimum; const ok = Number.isSafeInteger(amt) && amt >= b.minimum && amt <= estate.gold;
      return <div key={b.id} className="min-w-0 rounded-md border border-border p-3">
        <p className="text-primary">{b.name}</p><p className="mt-1 text-xs text-muted-foreground">{b.description}</p>
        <p className="mt-2 text-sm">{b.term} days · {Math.round(b.rate * 100)}% · min {b.minimum}g</p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <input aria-label={`${b.name} amount`} type="number" min={b.minimum} step={1} value={Number.isNaN(amt) ? "" : amt} onChange={e => setAmounts({ ...amounts, [b.id]: e.target.valueAsNumber })} className="w-24 rounded-md border border-border bg-background px-2 py-1 text-foreground" />
          <Button size="sm" disabled={!ok} onClick={() => update(buyBond(estate, b.id, amt))}>Buy · pays {ok ? bondPayout(b, amt) : "—"}g</Button>
        </div>
      </div>; })}</div>
    <h4 className="mt-5 text-sm text-muted-foreground">Bonds held</h4>
    {held.length === 0 ? <p className="mt-1 text-sm text-muted-foreground">None.</p> :
      <ul className="mt-2 space-y-2 text-sm">{held.map(h => { const b = bonds.find(o => o.id === h.bondId);
        return <li key={h.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-2">
          <span>{b?.name ?? h.bondId} · {h.principal}g → {h.payout}g on day {h.maturesDay} ({Math.max(0, h.maturesDay - estate.day)} days left)</span>
          <Button size="sm" variant="secondary" onClick={() => update(redeemBond(estate, h.id))}>Cash in early · {earlyRedemption(h)}g</Button>
        </li>; })}</ul>}
  </section>;
}
