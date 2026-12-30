import { Crown } from "lucide-react";
import type { EstateState } from "../../core/estate";
import { Button } from "@/components/ui/button";
import { allRivals, rivalRenown, schemeAgainst, SCHEME_COST } from "../../core/rivals";
import { pactActive, rivalHostility, rivalStance } from "../../core/rivalCampaigns";
import { allTitles, currentTitle, nextTitle, renown, renownSources } from "../../core/renown";

export function RenownView({ estate, update }: { estate: EstateState; update: (next: EstateState | string) => void }) {
  const r = renown(estate);
  const cur = currentTitle(estate);
  const next = nextTitle(estate);
  const pct = next ? Math.min(100, Math.round(((r - cur.renown) / (next.renown - cur.renown)) * 100)) : 100;
  return (
    <div className="space-y-4">
      <section className="rounded-lg border border-border bg-card p-4">
        <div className="flex items-center gap-2 text-primary"><Crown size={20} /><h2 className="text-xl font-semibold">{cur.name}</h2></div>
        <p className="mt-1 text-sm text-muted-foreground">{cur.description}</p>
        <p className="mt-2 text-sm">Renown <strong>{r}</strong> · Market discount <strong>{Math.round(cur.discount * 100)}%</strong></p>
        {next && <>
          <div className="mt-3 h-2 rounded bg-muted"><div className="h-2 rounded bg-primary" style={{ width: `${pct}%` }} /></div>
          <p className="mt-1 text-xs text-muted-foreground">{next.renown - r} renown until {next.name}</p>
        </>}
      </section>
      <section className="rounded-lg border border-border bg-card p-4">
        <h3 className="font-semibold">Rival houses</h3>
        <p className="mt-1 text-xs text-muted-foreground">Each house with more renown than yours raises your market prices by 2% (after day 30). Spreading rumours costs {SCHEME_COST} gold, once per house per day, and adds 10 hostility. Against a pact partner it breaks the pact and adds 25 instead. Peace envoys and pacts are available in Politics.</p>
        <ul className="mt-2 space-y-3 text-sm">{allRivals().map((h) => { const rr = rivalRenown(estate, h); const done = estate.rivals?.[h.id]?.lastSchemeDay === estate.day; return (
          <li key={h.id} className="flex flex-wrap items-center justify-between gap-2">
            <div><p className="font-medium">{h.name} <span className={rr > r ? "text-destructive" : "text-muted-foreground"}>· {rr} renown{rr > r ? " · ahead of you" : ""}</span></p><p className="text-xs italic text-muted-foreground">"{h.motto}" {h.description}</p><p className="mt-1 text-xs text-muted-foreground">{rivalStance(estate, h.id).name} · Hostility {rivalHostility(estate, h.id)}/100{pactActive(estate, h.id) ? ` · Pact through Day ${estate.rivals?.[h.id]?.pactUntilDay}` : ""}</p></div>
            <Button size="sm" variant="secondary" disabled={done || estate.gold < SCHEME_COST} onClick={() => update(schemeAgainst(estate, h.id))}>{done ? "Done today" : `${pactActive(estate, h.id) ? "Break pact & spread rumours" : "Spread rumours"} · ${SCHEME_COST}g`}</Button>
          </li>); })}</ul>
      </section>
      <section className="rounded-lg border border-border bg-card p-4">
        <h3 className="font-semibold">Sources of renown</h3>
        <ul className="mt-2 space-y-1 text-sm">{renownSources(estate).map((s) => <li key={s.label} className="flex justify-between"><span>{s.label}</span><span>+{s.points}</span></li>)}</ul>
      </section>
      <section className="rounded-lg border border-border bg-card p-4">
        <h3 className="font-semibold">Titles of the realm</h3>
        <ul className="mt-2 space-y-1 text-sm">{allTitles().map((t) => <li key={t.id} className={`flex justify-between ${r >= t.renown ? "" : "text-muted-foreground"}`}><span>{t.name}</span><span>{t.renown} renown · {Math.round(t.discount * 100)}% off</span></li>)}</ul>
      </section>
    </div>
  );
}
