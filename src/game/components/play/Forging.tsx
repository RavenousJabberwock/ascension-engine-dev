import { useState } from "react";
import { Hammer } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { forgeBlocked, forgeRecipes } from "../../core/forging";
import { registries } from "../../registries/registry";
import { ItemDetails } from "./ItemDetails";
import { OptionalChallenge } from "./OptionalChallenge";

export function Forging({ estate, active, onForge }: { estate: EstateState; active: Character; onForge: (id: string, bonus?: number) => void }) {
  const [availableOnly, setAvailableOnly] = useState(false);
  const recipes = forgeRecipes();
  const available = recipes.filter((r) => !forgeBlocked(estate, active, r));
  return (
    <section className="mt-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg text-primary"><Hammer className="size-5" />Equipment forge</h2>
          <p className="mt-1 text-sm text-muted-foreground">{active.name} · Laboratory level {estate.rooms["laboratory"] ?? 0} · {available.length} ready to forge</p>
        </div>
        <label className="flex items-center gap-2 text-sm text-muted-foreground">
          <input type="checkbox" checked={availableOnly} onChange={(e) => setAvailableOnly(e.target.checked)} className="accent-primary" />Ready only
        </label>
      </div>
      <div className="grid gap-3 py-4 md:grid-cols-2 xl:grid-cols-3">
        {(availableOnly ? available : recipes).map((r) => {
          const blocked = forgeBlocked(estate, active, r);
          return (
            <article key={r.id} className="flex flex-col rounded-lg border border-border bg-card/70 p-4">
              <ItemDetails id={r.output} estate={estate} />
              <ul className="mt-3 space-y-1 text-xs">
                {Object.entries(r.ingredients).map(([id, n]) => <li key={id} className={(estate.inventory[id] ?? 0) < n ? "text-destructive" : "text-muted-foreground"}>{registries.get("items", id)?.name ?? id} · {estate.inventory[id] ?? 0}/{n}</li>)}
              </ul>
              <p className="mt-2 text-xs text-muted-foreground">Lab {r.labLevel} · {r.gold}g · {r.energy} energy · +{r.xp} class XP</p>
              <div className="mt-3 flex flex-1 items-end justify-between gap-3">
                <p className="text-xs text-muted-foreground">{blocked ?? "Materials ready"}</p>
                <Button variant="secondary" size="sm" className="shrink-0" disabled={Boolean(blocked)} aria-label={`Forge ${registries.get("items", r.output)?.name ?? r.name}`} onClick={() => onForge(r.id)}><Hammer className="size-4" />Forge</Button>
              </div>
              <div className="mt-3"><OptionalChallenge title="Hammer rhythm" ability="might" reward="Up to +5 class XP; same materials and cost" disabled={Boolean(blocked)} onDone={(bonus) => onForge(r.id, bonus)} /></div>
            </article>
          );
        })}
      </div>
      {availableOnly && !available.length && <p className="py-4 text-sm text-muted-foreground">No recipes ready with the current materials, gold, and energy.</p>}
    </section>
  );
}