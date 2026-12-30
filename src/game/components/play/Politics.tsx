import { Crown, Handshake, Send, Gift, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { registries } from "../../registries/registry";
import { activeDecree, allDecrees, allFactions, conductDiplomacy, councilSeats, factionStanding, petitionCouncil, politicsFor, standingLabel } from "../../core/politics";
import { Governance } from "./Governance";
import { RivalChallenge } from "./RivalChallenge";
import { RivalCampaigns } from "./RivalCampaigns";

export function Politics({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const p = politicsFor(estate), decree = activeDecree(estate), seats = councilSeats(estate);
  return <section className="mt-5 space-y-6">
    <RivalChallenge estate={estate} update={update} />
    <RivalCampaigns estate={estate} update={update} />
    <Governance estate={estate} update={update} />
    <p className="text-sm text-muted-foreground">Owned lands may send morning petitions to your manor. Rulings can change faction standing and local unrest; each offers a free neutral response. You can also leave a petition unanswered without penalty.</p>
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Crown size={22} />The Marches Council</h2>
      <p className="text-sm text-primary">Influence: {p.influence} · Allied seats: {seats}/8</p>
    </div>
    {decree && <div className="border-l-2 border-primary pl-4" aria-live="polite"><h3 className="text-lg text-primary">{decree.name}</h3><p className="text-sm text-muted-foreground">{decree.description} In force through day {p.decree?.untilDay}.</p></div>}
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{allDecrees().map(d => <article key={d.id} className="min-w-0 rounded-md border border-border bg-card p-4">
      <h3 className="flex items-center gap-2 text-primary"><ScrollText size={18} />{d.name}</h3>
      <p className="mt-2 text-sm text-muted-foreground">{d.description}</p>
      <p className="mt-3 text-xs text-muted-foreground">Requires 2 trusted alliances · 30 influence</p>
      <Button variant="secondary" className="mt-3" disabled={Boolean(decree) || seats < 2 || p.influence < 30} onClick={() => update(petitionCouncil(estate, d.id))} aria-label={`Petition for ${d.name}`}>Petition council</Button>
    </article>)}</div>
    <h2 className="flex items-center gap-2 border-b border-border pb-3 text-xl text-primary"><Handshake size={22} />Factions & Diplomacy</h2>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{allFactions().map(f => {
      const standing = factionStanding(estate, f.id), rec = p.factions[f.id], used = rec?.lastActionDay === estate.day;
      const offering = registries.get("items", f.offering)?.name ?? f.offering;
      return <article key={f.id} aria-label={`${f.name} diplomacy`} className="min-w-0 rounded-md border border-border bg-card p-4">
        <h3 className="text-lg text-primary">{f.name}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{f.description}</p>
        <p className="mt-3 text-sm text-primary">Standing: {standing} · {standingLabel(standing)}{rec?.allied ? " · Allied" : ""}</p>
        <meter aria-label={`${f.name} standing`} min={-100} max={100} value={standing} className="mt-2 h-2 w-full" />
        <p className="mt-2 text-xs text-muted-foreground">Alliance: 60 standing · 20 influence{f.opponent ? ` · Opposes ${registries.get("factions", f.opponent)?.name}` : ""}</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant="secondary" disabled={used || estate.gold < 15} onClick={() => update(conductDiplomacy(estate, f.id, "envoy"))}><Send size={14} />Envoy · 15g</Button>
          <Button size="sm" variant="secondary" disabled={used || (estate.inventory[f.offering] ?? 0) < 3} onClick={() => update(conductDiplomacy(estate, f.id, "offering"))}><Gift size={14} />Offer 3 {offering}</Button>
          <Button size="sm" variant="outline" disabled={used || (!rec?.allied && (standing < 60 || p.influence < 20))} onClick={() => update(conductDiplomacy(estate, f.id, rec?.allied ? "withdraw" : "alliance"))}><Handshake size={14} />{rec?.allied ? "Withdraw alliance" : "Sign alliance"}</Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">{used ? "Delegation complete for today." : "Envoy: +10 standing, +5 influence. Offering: +15 standing, +8 influence."}</p>
        <p className="mt-1 text-xs text-muted-foreground">Alliances anger opposing factions by 15 standing. Withdrawal costs 20 standing. Trusted alliances hold council seats.</p>
      </article>;
    })}</div>
  </section>;
}