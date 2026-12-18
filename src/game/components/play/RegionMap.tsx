import { useState } from "react";
import { Castle, Home, MapPin, Swords, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import regionImage from "@/assets/region-map.jpg";
import { registries, type RegistryEntry } from "../../registries/registry";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import type { WorldMap } from "../../core/world";
import { riskLabel, setRecallAnchor } from "../../core/expedition";
import { WorldAtlas } from "./WorldAtlas";

export type TownView = "tavern" | "manor" | "town" | "recruit" | "jobs" | "market" | "training" | "guild";
const serviceNames: Record<string, string> = { jobs: "Town Jobs", market: "Market", training: "Training Hall", guild: "Guild Hall" };

export function RegionMap({ party, estate, world, venture, openView, updateCharacter, update }: {
  party: Character[]; estate: EstateState; world: WorldMap | null;
  venture: (location: RegistryEntry) => void; openView: (view: TownView) => void; updateCharacter: (c: Character) => void;
  update: (e: EstateState | string) => void;
}) {
  const sites = registries.all("mapSites");
  const [selectedId, setSelectedId] = useState("manor");
  const [atlas, setAtlas] = useState(false);
  const site = sites.find((s) => s.id === selectedId) ?? sites[0];
  const location = typeof site?.["locationId"] === "string" ? registries.get("locations", site["locationId"]) : undefined;
  const cost = Number(location?.["energy"] ?? 0);
  const settlement = typeof site?.["adventureId"] === "string" ? registries.get("adventures", site["adventureId"]) : undefined;
  const ready = party.filter((c) => (estate.energy[c.id] ?? 0) >= cost && !c.statusEffects.some((s) => s.blocksStrenuous));
  const visits = location ? world?.expeditionVisits?.[location.id] : undefined;

  return (
    <div className="mt-5">
      <div className="mb-4 flex gap-2"><Button variant={atlas ? "outline" : "default"} aria-pressed={!atlas} onClick={() => setAtlas(false)}>Home region</Button><Button variant={atlas ? "default" : "outline"} aria-pressed={atlas} onClick={() => setAtlas(true)}>World Atlas</Button></div>
      {atlas ? <WorldAtlas party={party} estate={estate} start={venture} update={update} /> : <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg text-primary">The Manor Marches</h2>
        <span className="text-sm text-muted-foreground">Home: Your Manor · Day {estate.day}</span>
      </div>
      <div className="relative isolate aspect-[3/2] w-full overflow-hidden border border-border">
        <img src={regionImage} alt="The manor and walled town beside a river, with roads to forest, goblin caves, and a ruined keep." width={1536} height={1024} className="absolute inset-0 h-full w-full object-cover" />
        {sites.map((s) => {
          const Icon = s.id === "manor" ? Home : s.id === "town" ? Castle : Swords;
          return (
            <Button key={s.id} size="icon" variant={s.id === selectedId ? "default" : "secondary"}
              className="absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 border border-primary shadow-md sm:h-9 sm:w-9"
              style={{ left: `${Number(s["x"])}%`, top: `${Number(s["y"])}%` }}
              aria-label={`Select ${s.name}`} aria-pressed={s.id === selectedId} title={s.name} onClick={() => setSelectedId(s.id)}>
              <Icon />
            </Button>
          );
        })}
      </div>
      <div className="mt-3 flex flex-wrap gap-1.5" aria-label="Map destinations">
        {sites.map((s) => <Button key={s.id} variant={s.id === selectedId ? "default" : "outline"} size="sm" className="h-auto min-h-8 whitespace-normal text-left" onClick={() => setSelectedId(s.id)} aria-pressed={s.id === selectedId}>{s.name}</Button>)}
      </div>
      {site && (
        <div className="mt-5 border-t border-border pt-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 text-xl text-primary"><MapPin className="h-5 w-5 shrink-0" />{site.name}</h3>
              <p className="mt-2 text-muted-foreground">{location?.description ?? site.description}</p>
            </div>
            {location && <span className="text-sm text-primary">{riskLabel(ready, location)}</span>}
          </div>
          {location ? (
            <>
              <dl className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div><dt className="text-muted-foreground">Energy per traveller</dt><dd>{cost}</dd></div>
                <div><dt className="text-muted-foreground">Gold recovered</dt><dd>{String(location["goldMin"])}–{String(location["goldMax"])}g</dd></div>
                <div><dt className="text-muted-foreground">Outings / victories</dt><dd>{visits?.outings ?? 0} / {visits?.victories ?? 0}</dd></div>
                <div><dt className="text-muted-foreground">Last expedition</dt><dd>{visits ? `Day ${visits.lastDay}` : "Not yet visited"}</dd></div>
              </dl>
              <p className="mt-4 text-sm text-muted-foreground">Foes: {(location["enemies"] as string[]).map((id) => registries.get("enemies", id)?.name ?? id).join(", ")}</p>
              <p className="mt-2 text-sm">Travellers: {ready.length ? ready.map((c) => c.name).join(", ") : "Nobody is rested and healthy enough."}</p>
              {ready.length < party.length && <p className="mt-1 text-sm text-muted-foreground">Remaining household members stay at the manor.</p>}
              <Button className="mt-4" disabled={ready.length === 0} onClick={() => venture(location)}><Swords />Set out for {location.name}</Button>
            </>
          ) : settlement ? (
            <Button className="mt-4" onClick={() => venture(settlement)}><Castle />Travel to {settlement.name}</Button>
          ) : site.id === "manor" ? (
            <Button className="mt-4" onClick={() => openView("manor")}><Home />Enter the manor</Button>
          ) : (
            <div className="mt-4 flex flex-wrap gap-2">
              <Button onClick={() => openView("town")}><Castle />Enter the town<ArrowRight /></Button>
              {(site["services"] as TownView[] ?? []).map((view) => <Button key={view} variant="secondary" onClick={() => openView(view)}>{serviceNames[view]}<ArrowRight /></Button>)}
            </div>
          )}
          <div className="mt-5 border-t border-border pt-4">
            <p className="text-sm text-primary">Recall anchors</p>
            <p className="mt-1 text-xs text-muted-foreground">A carried Recall Nexus pulls a falling hero back to their own anchor ({estate.inventory["recall-nexus"] ?? 0} in your packs).</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {party.map((c) => (
                <Button key={c.id} size="sm" variant="outline" disabled={c.recallAnchorId === site.id} onClick={() => updateCharacter(setRecallAnchor(c, site.id))}>
                  {c.recallAnchorId === site.id ? `${c.name} anchored here` : `Bind ${c.name}'s anchor here`}
                  <span className="text-xs text-muted-foreground">({c.recallAnchorId ? registries.get("mapSites", c.recallAnchorId)?.name ?? c.recallAnchorId : "none"})</span>
                </Button>
              ))}
            </div>
          </div>
        </div>
      )}
      </>}
    </div>
  );
}