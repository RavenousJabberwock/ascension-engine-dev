import { useState } from "react";
import { ArrowLeft, ArrowRight, Beer, ClipboardList, GraduationCap, Landmark, MapPin, ShoppingBasket, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import townImage from "@/assets/town-map.jpg";
import { registries, type RegistryEntry } from "../../registries/registry";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { riskLabel } from "../../core/expedition";
import type { TownView } from "./RegionMap";

const icons = { market: ShoppingBasket, tavern: Beer, guild: Landmark, training: GraduationCap, jobs: ClipboardList, sewers: Swords };

export function TownMap({ party, estate, openView, venture }: {
  party: Character[]; estate: EstateState; openView: (view: TownView | "map") => void;
  venture: (location: RegistryEntry) => void;
}) {
  const sites = registries.all("townSites");
  const [selectedId, setSelectedId] = useState("market-square");
  const site = sites.find((s) => s.id === selectedId) ?? sites[0];
  const location = typeof site?.["locationId"] === "string" ? registries.get("locations", site["locationId"]) : undefined;
  const cost = Number(location?.["energy"] ?? 0);
  const ready = party.filter((c) => (estate.energy[c.id] ?? 0) >= cost && !c.statusEffects.some((s) => s.blocksStrenuous));

  return (
    <div className="mt-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg text-primary">Within the Town Walls</h2>
        <Button variant="outline" size="sm" onClick={() => openView("map")}><ArrowLeft />Manor Marches</Button>
      </div>
      <div className="relative isolate aspect-[3/2] w-full overflow-hidden border border-border" aria-label="Town landmarks">
        <img src={townImage} alt="A walled town with a central market fountain, guild hall, training yard, tavern courtyard, noticeboard, and canal-side sewer arch." loading="lazy" width={1536} height={1024} className="absolute inset-0 h-full w-full object-cover" />
        {sites.map((s) => {
          const Icon = icons[s["icon"] as keyof typeof icons] ?? MapPin;
          return <Button key={s.id} size="icon" variant={s.id === selectedId ? "default" : "secondary"}
            className="absolute h-9 w-9 -translate-x-1/2 -translate-y-1/2 border border-primary sm:h-10 sm:w-10"
            style={{ left: `${Number(s["x"])}%`, top: `${Number(s["y"])}%` }}
            aria-label={`Select ${s.name}`} aria-pressed={s.id === selectedId} title={s.name} onClick={() => setSelectedId(s.id)}><Icon /></Button>;
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Town destinations">
        {sites.map((s) => <Button key={s.id} variant={s.id === selectedId ? "default" : "outline"} size="sm" className="h-auto min-h-8 whitespace-normal text-left" aria-pressed={s.id === selectedId} onClick={() => setSelectedId(s.id)}>{s.name}</Button>)}
      </div>
      {site && <div className="mt-5 border-t border-border pt-4">
        <h3 className="flex items-center gap-2 text-xl text-primary"><MapPin className="h-5 w-5 shrink-0" />{site.name}</h3>
        <p className="mt-2 text-muted-foreground">{site.description}</p>
        {location ? <>
          <p className="mt-3 text-sm">{riskLabel(ready, location)} · {cost} energy per traveller · {String(location["goldMin"])}–{String(location["goldMax"])}g recovered</p>
          <p className="mt-2 text-sm text-muted-foreground">Travellers: {ready.length ? ready.map((c) => c.name).join(", ") : "Nobody is rested and healthy enough."}</p>
          <Button className="mt-4" disabled={ready.length === 0} onClick={() => venture(location)}><Swords />{String(site["action"])}</Button>
        </> : <div className="mt-4 flex flex-wrap gap-2"><Button onClick={() => openView(site["view"] as TownView)}>{String(site["action"])}<ArrowRight /></Button>{site.id === "hiring-tavern" && <Button variant="outline" onClick={() => openView("tavern")}><Beer />Visit the back room</Button>}</div>}
      </div>}
    </div>
  );
}