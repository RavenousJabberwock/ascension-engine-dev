import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { EstateState } from '../../core/estate';
import { availablePassages, travelFor } from '../../core/travel';
import { boardPortCargo, portCargoBlocked, portCargoQuote } from '../../core/portTrade';
import { OptionalChallenge } from './OptionalChallenge';

export function PortCargo({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const voyage = travelFor(estate).voyage;
  return <section className="mt-5 space-y-3" aria-label="Port freight contracts">
    <h3 className="text-xl text-primary">Port freight contracts</h3>
    <p className="text-sm text-muted-foreground">Buy sealed cargo for your own vessel and sell it under contract on arrival. Cargo uses the hold, not your pack. Prices are locked when you board; no cargo hazards yet. Ordinary passenger travel remains available above.</p>
    {voyage ? <p className="text-sm">{voyage.cargo ? `${voyage.cargo.quantity} crates of ${voyage.cargo.name} aboard · ${voyage.cargo.revenue}g payable on arrival` : 'No contracted cargo aboard this passage.'}</p> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{availablePassages(estate).filter(p => p.cargo).map(p => {
      const quantity = quantities[p.id] ?? 1, q = portCargoQuote(estate, p.id, quantity);
      if (!q) return null;
      const blocked = portCargoBlocked(estate, p.id, quantity);
      return <article key={p.id} aria-label={`Freight: ${p.name}`} className="min-w-0 space-y-3 rounded-md border border-border bg-card p-4">
        <h4 className="text-primary">{q.name}</h4><p className="text-sm text-muted-foreground">{p.name} · hold capacity {q.capacity} crates</p>
        <label className="block text-sm" htmlFor={`cargo-${p.id}`}>Crates for {p.name}</label>
        <Input id={`cargo-${p.id}`} type="number" min={1} max={Math.max(1, q.capacity)} value={quantity} onChange={e => setQuantities({ ...quantities, [p.id]: Number(e.target.value) })} />
        <p className="text-sm">Cargo {q.cost}g + crossing {q.fare}g · arrival payment {q.revenue}g · net {q.profit}g</p>
        <Button className="h-auto min-h-9 w-full whitespace-normal" disabled={Boolean(blocked)} onClick={() => update(boardPortCargo(estate, p.id, quantity))}>Load and board {p.name}</Button>
        <OptionalChallenge title={`Stow cargo: ${p.name}`} ability="might" reward="Up to 5% extra arrival payment; same cargo and crossing cost" disabled={Boolean(blocked)} onDone={bonus => update(boardPortCargo(estate, p.id, quantity, bonus))} />
        {blocked && <p className="text-xs text-muted-foreground">{blocked}</p>}
      </article>;
    })}</div>}
  </section>;
}
