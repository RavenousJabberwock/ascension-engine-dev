import { Shield, Award } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { allOrganizations, organizationFavor, organizationRank } from "../../core/organizations";

export function Organizations({ estate, openQuests }: { estate: EstateState; openQuests: () => void }) {
  return <section className="mt-5">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Shield size={22} />Guilds & Organizations</h2>
      <Button variant="secondary" onClick={openQuests}>Quest Journal</Button>
    </div>
    <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">{allOrganizations().map(o => {
      const favor = organizationFavor(estate, o.id), rank = organizationRank(estate, o);
      const next = o.ranks.find(r => r.favor > favor);
      return <article key={o.id} aria-label={o.name} className="min-w-0 rounded-md border border-border bg-card p-4">
        <h3 className="text-lg text-primary">{o.name}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{o.description}</p>
        <p className="mt-4 flex items-center gap-2"><Award size={16} />{rank?.name ?? "Unaffiliated"}</p>
        <p className="mt-1 text-sm text-primary">Favor: {favor}</p>
        {next && <><progress aria-label={`${o.name} favor`} value={favor} max={next.favor} className="mt-3 h-2 w-full accent-primary" /><p className="mt-1 text-xs text-muted-foreground">{next.favor - favor} favor until {next.name}</p></>}
        <ul className="mt-4 space-y-2 border-t border-border pt-3 text-sm">{o.ranks.map(r => <li key={r.name} className={`flex justify-between gap-3 ${favor >= r.favor ? "text-primary" : "text-muted-foreground"}`}><span>{r.name}</span><span className="shrink-0">{r.favor}</span></li>)}</ul>
      </article>;
    })}</div>
  </section>;
}