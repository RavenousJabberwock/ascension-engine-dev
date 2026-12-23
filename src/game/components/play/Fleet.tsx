import { useState } from "react";
import { Ship, Wind } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { EstateState } from "../../core/estate";
import { allVessels, buyVessel, fleetFor, renameVessel, vesselBlocked, VESSEL_NAME_MAX } from "../../core/vessels";

export function Fleet({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const [names, setNames] = useState<Record<string, string>>({});
  const owned = fleetFor(estate).owned;
  return <section className="mt-5 space-y-4" aria-label="Your fleet and shipyard">
    <div><h3 className="text-xl text-primary">Silvercross Shipyard</h3><p className="mt-1 text-sm text-muted-foreground">Commission ships and airships in the Hearthlands. Your best vessel of the right kind automatically serves each passage, replacing the fare with crew wages and reducing crossing time. Free homebound berths stay free.</p><p className="mt-2 text-xs text-muted-foreground">No idle upkeep. Owned holds carry optional port freight contracts. Vessels sail the existing routes; there is no free-roaming sailing yet.</p></div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{allVessels().map((v) => {
      const own = owned[v.id], blocked = vesselBlocked(estate, v.id), Icon = v.kind === "airship" ? Wind : Ship;
      return <article key={v.id} aria-label={v.name} className="min-w-0 rounded-md border border-border bg-card p-4">
        <h4 className="flex items-start gap-2 text-primary"><Icon className="h-5 w-5 shrink-0" /><span className="min-w-0 break-words">{own?.name ?? v.name}</span></h4>
        <p className="mt-2 text-sm text-muted-foreground">{v.description}</p>
        <p className="mt-3 text-sm">{v.price}g to commission · {v.crew}g crew per crossing</p>
        <p className="text-sm">Hold capacity: {v.cargoCapacity ?? 0} crates</p>
        <p className="text-sm">{v.daysSaved > 0 ? `${v.daysSaved} ${v.daysSaved === 1 ? "day" : "days"} faster at sea (minimum one day)` : "Same crossing time as public airships"}</p>
        {own ? <div className="mt-3 space-y-2"><p className="text-sm text-primary">Owned · {own.voyages} voyages begun · commissioned day {own.boughtDay}</p><label className="block text-xs text-muted-foreground" htmlFor={`vessel-name-${v.id}`}>Rename {v.name}</label><Input id={`vessel-name-${v.id}`} maxLength={VESSEL_NAME_MAX} value={names[v.id] ?? own.name} onChange={(event) => setNames({ ...names, [v.id]: event.target.value })} /><Button variant="secondary" className="w-full" onClick={() => update(renameVessel(estate, v.id, names[v.id] ?? own.name))}>Rechristen {v.name}</Button></div>
          : <><Button className="mt-3 h-auto min-h-9 w-full whitespace-normal" disabled={Boolean(blocked)} onClick={() => update(buyVessel(estate, v.id))}>Commission {v.name} · {v.price}g</Button>{blocked && <p className="mt-2 text-xs text-muted-foreground">{blocked}</p>}</>}
      </article>;
    })}</div>
  </section>;
}