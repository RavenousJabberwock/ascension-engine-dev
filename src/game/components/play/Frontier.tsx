import { useState } from "react";
import { Compass, MapPin, ScrollText, UserPlus, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { discoverFrontier, generateCharter } from "../../core/frontier";
import { acceptQuest, claimQuest, objectiveLabel, objectiveProgress, questReady } from "../../core/quests";
import { partyCapacity, recruitCost } from "../../core/recruitment";
import { canPerformStrenuous } from "../../core/combat";
import { registries, type RegistryEntry } from "../../registries/registry";
import { BiomeArt } from "./WorldAtlas";
import { Portrait } from "../creation/Portrait";

export function Frontier({ estate, party, update, start, hire }: {
  estate: EstateState; party: Character[]; update: (e: EstateState | string) => void;
  start: (site: RegistryEntry) => void; hire: (npc: Character) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const count = estate.frontier?.charters ?? 0, index = Math.min(selected ?? count - 1, count - 1);
  const charter = estate.frontier && index >= 0 ? generateCharter(estate.frontier.seed, index) : null;
  return <section className="mt-6 min-w-0 space-y-6">
    <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <div><h2 className="flex items-center gap-2 text-2xl text-primary"><Compass />Uncharted frontiers</h2><p className="mt-1 text-sm text-muted-foreground">{count} charters · {count * 4} destinations · {count * 3} residents</p></div>
      <Button disabled={Boolean(estate.adventure) || count >= 500} onClick={() => { setSelected(null); update(discoverFrontier(estate)); }}><Compass size={16} />Chart new frontier</Button>
    </header>
    {!charter && <div className="border-y border-border py-8"><BiomeArt biomeId="verdant" className="aspect-[3/1] max-h-64 w-full" /><h3 className="mt-4 text-xl text-primary">Beyond the known roads</h3><p className="mt-2 text-muted-foreground">No frontier charters recorded.</p></div>}
    {charter && <>
      <div className="flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl text-primary">{charter.name}</h3><label className="flex items-center gap-2 text-sm text-muted-foreground">Charter<select aria-label="Frontier charter" className="rounded-md border border-input bg-background p-2 text-foreground" value={index} onChange={(e) => setSelected(Number(e.target.value))}>{Array.from({ length: count }, (_, i) => <option key={i} value={i}>Charter {i + 1}</option>)}</select></label></div>
      <div className="grid gap-4 sm:grid-cols-2">{charter.sites.map((site) => {
        const cost = Number(site["energy"]), ready = party.some((c) => canPerformStrenuous(c) && (estate.energy[c.id] ?? 0) >= cost);
        return <article key={site.id} aria-label={site.name} className="min-w-0 overflow-hidden rounded-md border border-border bg-card"><BiomeArt biomeId={String(site["biome"])} className="aspect-[3/1]" /><div className="p-4"><p className="text-xs text-muted-foreground">{registries.get("biomes", String(site["biome"]))?.name} · {String(site["kind"])}</p><h4 className="mt-1 text-lg text-primary">{site.name}</h4><p className="mt-2 text-sm text-muted-foreground">{site.description}</p><p className="mt-2 text-sm">{cost} energy per traveller</p><Button className="mt-3 h-auto min-h-9 whitespace-normal" disabled={!ready || Boolean(estate.adventure)} onClick={() => start(site)}><MapPin size={16} />Explore {site.name}</Button></div></article>;
      })}</div>
      <h3 className="flex items-center gap-2 border-b border-border pb-3 text-xl text-primary"><UserPlus size={20} />People of the frontier</h3>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{charter.npcs.map((npc) => {
        const c = npc.character, hired = estate.frontier?.hiredIds.includes(c.id), cost = recruitCost(c);
        return <article key={c.id} aria-label={c.name} className="min-w-0 rounded-md border border-border bg-card p-4"><div className="flex gap-3"><Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-24 w-20 shrink-0 rounded border border-border" /><div className="min-w-0"><h4 className="break-words text-lg text-primary">{c.name}</h4><p className="text-xs text-muted-foreground">{npc.role} · {registries.get("races", c.species)?.name}</p><p className="mt-1 text-xs text-muted-foreground">{Object.keys(c.classes).map((id) => registries.get("classes", id)?.name).join(", ")} · {registries.get("traits", c.traitIds[0] ?? "")?.name}</p></div></div><p className="mt-3 text-sm italic text-muted-foreground">“{npc.greeting}”</p><p className="mt-2 text-xs text-muted-foreground">{c.biography}</p><Button variant="secondary" className="mt-3 h-auto min-h-9 whitespace-normal" disabled={hired || estate.gold < cost || party.length >= partyCapacity(estate)} onClick={() => hire(c)}><UserPlus size={16} />{hired ? "Joined household" : `Hire ${c.name} · ${cost}g`}</Button></article>;
      })}</div>
      <h3 className="flex items-center gap-2 border-b border-border pb-3 text-xl text-primary"><ScrollText size={20} />Local contracts</h3>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{charter.quests.map((q) => {
        const entry = estate.quests?.[q.id], done = entry?.claimedDay !== undefined;
        return <article key={q.id} aria-label={q.name} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{q.giver}</p><h4 className="mt-1 text-lg text-primary">{q.name}</h4><p className="mt-2 text-sm text-muted-foreground">{q.description}</p>{q.objectives.map((o, i) => <p key={i} className="mt-3 text-sm">{objectiveLabel(o)} · {done ? o.count : Math.min(o.count, objectiveProgress(estate, o))}/{o.count}</p>)}<p className="mt-3 text-sm text-primary">{q.reward.gold} gold</p>{Object.entries(q.reward.items ?? {}).map(([id, n]) => <p key={id} className="mt-1 text-xs text-muted-foreground">{n} × {registries.get("items", id)?.name}</p>)}<Button className="mt-4" variant={entry ? "default" : "secondary"} disabled={done || Boolean(entry && !questReady(estate, q))} onClick={() => update(entry ? claimQuest(estate, q.id) : acceptQuest(estate, q.id))}><ScrollText size={16} />{done ? "Reward claimed" : entry ? "Claim reward" : "Accept quest"}</Button></article>;
      })}</div>
      <h3 className="flex items-center gap-2 border-b border-border pb-3 text-xl text-primary"><Swords size={20} />Frontier relics</h3>
      <div className="grid gap-3 sm:grid-cols-2">{charter.items.map((item) => {
        const stats = item["equip"] as { attack: number; defense: number; hp: number };
        return <article key={item.id} className="rounded-md border border-border bg-card p-4"><p className="text-xs text-muted-foreground">{String(item["grade"])} · {estate.inventory[item.id] ?? 0} in packs</p><h4 className="mt-1 text-primary">{item.name}</h4><p className="mt-2 text-xs text-muted-foreground">Attack +{stats.attack} · Defense +{stats.defense} · Health +{stats.hp}</p></article>;
      })}</div>
    </>}
  </section>;
}