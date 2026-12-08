import { useState } from "react";
import { Compass, MapPin, Search, Store, Swords } from "lucide-react";
import { journeyCost } from "../../core/adventure";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import biomeArt from "@/assets/world-biomes.jpg";
import { registries, type RegistryEntry } from "../../registries/registry";
import { atlasDestinations } from "../../core/atlas";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { canPerformStrenuous } from "../../core/combat";
import { Passages } from "./Passages";
import { destinationBlocked, HOME_REGION } from "../../core/travel";

export function BiomeArt({ biomeId, className = "aspect-[3/2]" }: { biomeId: string; className?: string }) {
  const biome = registries.get("biomes", biomeId), panel = Number(biome?.["portrait"] ?? 6);
  return <div className={`relative overflow-hidden ${className}`}><img src={biomeArt} alt={biome?.name ?? "Manor Marches"} width={1536} height={1024} loading="lazy" className="absolute max-w-none" style={{ width: "400%", height: "200%", left: `${-(panel % 4) * 100}%`, top: `${-Math.floor(panel / 4) * 100}%` }} /></div>;
}

export function WorldAtlas({ estate, party, start, update }: { estate: EstateState; party: Character[]; start: (site: RegistryEntry) => void; update?: (e: EstateState | string) => void }) {
  const [biomeId, setBiomeId] = useState("all");
  const [kind, setKind] = useState("all");
  const [search, setSearch] = useState("");
  const [continent, setContinent] = useState("all");
  const biomes = registries.all("biomes"), sites = atlasDestinations(biomeId, kind, search, estate).filter((site) => continent === "all" || (site["continent"] ?? HOME_REGION) === continent);
  const selected = registries.get("biomes", biomeId);
  return <section className="mt-5 min-w-0">
    <header className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4"><div><h2 className="flex items-center gap-2 text-2xl text-primary"><Compass />World Atlas</h2><p className="mt-1 text-sm text-muted-foreground">{biomes.length} regions · {atlasDestinations("all", "all", "", estate).length} destinations</p></div><label className="relative w-full sm:w-72"><Search className="absolute left-3 top-2.5 h-4 w-4 text-muted-foreground" /><Input aria-label="Search destinations" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search destinations…" className="pl-9" /></label></header>
    {update && <Passages estate={estate} update={update} />}
    <label className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">Continent or island<select aria-label="Continent or island" value={continent} onChange={(e) => setContinent(e.target.value)} className="max-w-full rounded-md border border-input bg-background p-2 text-foreground"><option value="all">All lands</option>{registries.all("travelRegions").map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</select></label>
    <div className="my-4 flex flex-wrap gap-2" aria-label="Biome regions"><Button size="sm" variant={biomeId === "all" ? "default" : "outline"} aria-pressed={biomeId === "all"} onClick={() => setBiomeId("all")}>All regions</Button>{biomes.map((b) => <Button key={b.id} size="sm" className="h-auto min-h-8 whitespace-normal" variant={biomeId === b.id ? "default" : "outline"} aria-pressed={biomeId === b.id} onClick={() => setBiomeId(b.id)}>{b.name}</Button>)}</div>
    {selected && <div className="mb-5 grid items-center gap-4 border-y border-border py-4 sm:grid-cols-[240px_1fr]"><BiomeArt biomeId={selected.id} className="aspect-[3/2] w-full" /><div><h3 className="text-xl text-primary">{selected.name}</h3><p className="mt-2 text-muted-foreground">{selected.description}</p></div></div>}
    <div className="mb-4 flex flex-wrap items-center gap-2"><label htmlFor="destination-kind" className="text-sm text-muted-foreground">Destination</label><select id="destination-kind" value={kind} onChange={(e) => setKind(e.target.value)} className="max-w-full rounded-md border border-input bg-background p-2 text-sm"><option value="all">All destinations</option><option value="settlement">Towns & villages</option><option value="wilderness">Wilderness</option><option value="camp">Camps</option><option value="dungeon">Dungeons</option></select><span className="text-sm text-muted-foreground">{sites.length} places</span></div>
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{sites.map((site) => {
      const { cost, flyer, mounted } = journeyCost(estate, party, site), biome = registries.get("biomes", String(site["biome"] ?? "marches"));
      const travelBlock = destinationBlocked(estate, site);
      const ready = !travelBlock && party.some((c) => canPerformStrenuous(c) && (estate.energy[c.id] ?? 0) >= cost);
      return <article key={site.id} className="flex min-w-0 flex-col overflow-hidden rounded-md border border-border bg-card"><BiomeArt biomeId={biome?.id ?? "marches"} /><div className="flex flex-1 flex-col p-4"><p className="text-xs text-muted-foreground">{registries.get("travelRegions", String(site["continent"] ?? HOME_REGION))?.name} · {biome?.name} · {String(site["kind"])}</p><h3 className="mt-1 flex items-start gap-2 text-lg text-primary">{site["kind"] === "settlement" ? <Store className="mt-1 h-4 w-4 shrink-0" /> : <Swords className="mt-1 h-4 w-4 shrink-0" />}{site.name}</h3><p className="mt-2 flex-1 text-sm text-muted-foreground">{site.description}</p><p className="mt-3 text-sm">{cost} energy per traveller{flyer ? ` (${flyer.name} flies you)` : mounted ? " (on horseback)" : ""}{site["kind"] !== "settlement" ? ` · ${String(site["gold"])}g per encounter` : ""}</p><Button className="mt-3 h-auto min-h-9 whitespace-normal" disabled={!ready || Boolean(estate.adventure)} title={travelBlock ?? (ready ? site.name : "Nobody is rested and healthy enough")} onClick={() => start(site)}><MapPin className="shrink-0" />Explore {site.name}</Button>{travelBlock && <p className="mt-2 text-xs text-muted-foreground">{travelBlock}</p>}</div></article>;
    })}</div>{!sites.length && <p className="py-8 text-muted-foreground">No destinations match.</p>}
  </section>;
}