import { Waves } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { activePeril, hazardBlocked, hazardEffect } from "../../core/voyageHazards";

/** Orders for a peril met on the current crossing. Shown on every screen until answered or the day ends. */
export function VoyageHazard({ estate, onChoose }: { estate: EstateState; onChoose: (optionId: string) => void }) {
  const peril = activePeril(estate);
  if (!peril) return null;
  const fallback = peril.options.find((o) => o.id === peril.defaultId);
  return (
    <section aria-label="Peril of the crossing" className="mt-6 rounded-lg border border-destructive/50 bg-card p-4 sm:p-5">
      <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground"><Waves className="h-4 w-4 shrink-0" />Peril of the crossing · Day {estate.day}</p>
      <h2 className="mt-2 text-xl text-primary">{peril.name}</h2>
      <p className="mt-2 max-w-2xl text-sm text-foreground">{peril.description}</p>
      <div className="mt-4 grid gap-3 lg:grid-cols-3">
        {peril.options.map((o) => {
          const blocked = hazardBlocked(estate, o);
          return <div key={o.id} className="min-w-0 rounded-md border border-border p-3">
            <Button variant="secondary" className="h-auto w-full whitespace-normal py-2" disabled={Boolean(blocked)} onClick={() => onChoose(o.id)}>{o.label}</Button>
            <p className="mt-2 text-sm text-muted-foreground">{hazardEffect(estate, o)}</p>
            {blocked && <p className="mt-1 text-xs text-destructive">{blocked}</p>}
          </div>;
        })}
      </div>
      {fallback && <p className="mt-3 text-xs text-muted-foreground">Give your orders today. If the day ends without them, the crew will choose “{fallback.label}”. The peril and its outcome are saved with the voyage.</p>}
    </section>
  );
}
