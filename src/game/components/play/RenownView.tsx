import { Crown } from "lucide-react";
import type { EstateState } from "../../core/estate";
import { allTitles, currentTitle, nextTitle, renown, renownSources } from "../../core/renown";

export function RenownView({ estate }: { estate: EstateState }) {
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
