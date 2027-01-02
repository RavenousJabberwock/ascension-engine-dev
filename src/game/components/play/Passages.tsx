import { Ship, Wind, MapPin, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { availablePassages, boardPassage, passageBlocked, travelFor } from "../../core/travel";
import type { EstateState } from "../../core/estate";
import { registries } from "../../registries/registry";
import { fleetFor, passageTerms } from "../../core/vessels";
import { PortCargo } from "./PortCargo";
import { activePeril } from "../../core/voyageHazards";
import { Fleet } from "./Fleet";

export function Passages({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const travel = travelFor(estate), voyage = travel.voyage;
  const region = registries.get("travelRegions", travel.regionId);
  return <section className="my-5 border-y border-border py-5" aria-label="Sea and sky passages">
    <h3 className="flex items-center gap-2 text-xl text-primary"><MapPin className="h-5 w-5" />{region?.name ?? "The Hearthlands"}</h3>
    <p className="mt-1 text-sm text-muted-foreground">{region?.description}</p>
    {voyage ? <div className="mt-4 space-y-2" aria-live="polite"><h4 className="flex items-center gap-2 text-primary">{registries.get("passages", voyage.passageId)?.["kind"] === "airship" ? <Wind /> : <Ship />}{voyage.vesselId ? fleetFor(estate).owned[voyage.vesselId]?.name ?? registries.get("vessels", voyage.vesselId)?.name : registries.get("passages", voyage.passageId)?.name}</h4><p>Bound for {registries.get("travelRegions", voyage.to)?.name} · {Math.max(0, voyage.arrivalDay - estate.day)} days remaining</p><p className="text-sm text-muted-foreground">Arrival: day {voyage.arrivalDay} · {voyage.vesselId ? "Crew wages paid" : "Fare paid"}: {voyage.fare}g</p>{activePeril(estate) && <p className="text-sm text-destructive">{activePeril(estate)?.name}: your vessel awaits orders in the card at the top of the screen.</p>}{voyage.hazard?.resolved && <p className="text-sm text-muted-foreground">Peril met on Day {voyage.hazard.resolved.day}: {voyage.hazard.name} — {voyage.hazard.resolved.label}{voyage.hazard.resolved.unanswered ? " (no orders given)" : ""}.</p>}</div>
      : <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{availablePassages(estate).map((p) => {
        const blocked = passageBlocked(estate, p.id), Icon = p.kind === "airship" ? Wind : Ship, terms = passageTerms(estate, p);
        return <article key={p.id} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4"><h4 className="flex items-start gap-2 text-primary"><Icon className="h-5 w-5 shrink-0" />{p.name}</h4><p className="mt-2 text-sm">{registries.get("travelRegions", p.to)?.name} · {terms.days} {terms.days === 1 ? "day" : "days"} · {terms.fare}g</p>{terms.vessel && <p className="mt-1 text-xs text-primary">Your {fleetFor(estate).owned[terms.vessel.id]?.name ?? terms.vessel.name} · crew wages instead of a fare</p>}<p className="mt-2 flex-1 text-sm text-muted-foreground">{p.description}</p><Button className="mt-3 h-auto min-h-9 whitespace-normal" disabled={Boolean(blocked)} title={blocked ?? p.name} onClick={() => update(boardPassage(estate, p.id))}><Icon />Board {p.name}<ArrowRight className="shrink-0" /></Button>{blocked && <p className="mt-2 text-xs text-muted-foreground">{blocked}</p>}</article>;
      })}</div>}
    {!voyage && <p className="mt-3 text-xs text-muted-foreground">Crossings are not always quiet: storms, calms and raiders may ask for your orders on the way. There is always an order that costs no gold.</p>}
    {travel.history.length > 0 && <details className="mt-4 text-sm"><summary className="cursor-pointer text-muted-foreground">Passage history ({travel.history.length})</summary><ul className="mt-2 space-y-1">{travel.history.slice(0, 5).map((v, i) => <li key={`${v.departedDay}:${i}`}>Day {v.departedDay}–{v.arrivalDay} · {registries.get("travelRegions", v.to)?.name} · {v.fare}g{v.cargo && ` · ${v.cargo.quantity} crates of ${v.cargo.name} · payment ${v.cargo.revenue}g`}{v.hazard?.resolved && ` · ${v.hazard.name}: ${v.hazard.resolved.label}`}</li>)}</ul></details>}
    <PortCargo estate={estate} update={update} />
    <Fleet estate={estate} update={update} />
  </section>;
}