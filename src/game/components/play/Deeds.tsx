import { useEffect, useRef, useState } from "react";
import { Award, Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { allDeeds, deedProgress, deedsEarned } from "../../core/deeds";

export function Deeds({ estate, party }: { estate: EstateState; party: Character[] }) {
  const [onlyUnfinished, setOnlyUnfinished] = useState(false);
  const progress = deedProgress(estate, party), completed = progress.filter((p) => p.done).length;
  const categories = [...new Set(progress.map((p) => p.deed.category))];
  return <section className="mt-5 space-y-5" aria-label="Household deeds">
    <header><h2 className="flex items-center gap-2 text-2xl text-primary"><Award />Book of Deeds</h2><p className="mt-2 text-sm">{completed} of {progress.length} goals fulfilled</p><p className="mt-1 text-sm text-muted-foreground">Optional goals to inspire your next adventure. Deeds have no rewards or progression gates. They reflect your current save: goals such as wealth or household size may become unfinished if those values fall. Hidden locations are never revealed here.</p><label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" checked={onlyUnfinished} onChange={(event) => setOnlyUnfinished(event.target.checked)} />Show unfinished deeds only</label></header>
    {categories.map((category) => {
      const entries = progress.filter((p) => p.deed.category === category && (!onlyUnfinished || !p.done));
      return entries.length > 0 && <section key={category} aria-label={`${category} deeds`}><h3 className="mb-2 text-lg text-primary">{category}</h3><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{entries.map(({ deed, value, done }) => <article key={deed.id} aria-label={deed.name} className="min-w-0 rounded-md border border-border bg-card p-4"><h4 className="flex items-start gap-2 font-semibold">{done ? <Check className="h-5 w-5 shrink-0 text-primary" /> : <Award className="h-5 w-5 shrink-0 text-muted-foreground" />}{deed.name}</h4><p className="mt-2 text-sm text-muted-foreground">{deed.description}</p><p className="mt-3 text-xs">{done ? "Fulfilled" : "In progress"} · {Math.min(value, deed.goal)} / {deed.goal}</p><progress aria-label={`${deed.name} progress`} value={Math.min(value, deed.goal)} max={deed.goal} className="mt-1 h-2 w-full accent-primary" /></article>)}</div></section>;
    })}
    {onlyUnfinished && completed === progress.length && <p>Every deed is fulfilled. A storied house indeed!</p>}
  </section>;
}

/** Only announces new session achievements, never replays old ones on loading a save. No timer. */
export function DeedNotice({ estate, party, open }: { estate: EstateState; party: Character[]; open: () => void }) {
  const seen = useRef<Set<string> | null>(null);
  const [names, setNames] = useState<string[]>([]);
  useEffect(() => {
    const earned = deedsEarned(estate, party);
    if (!seen.current) { seen.current = new Set(earned); return; }
    const added = earned.filter((id) => !seen.current?.has(id));
    for (const id of earned) seen.current.add(id);
    if (added.length) setNames((previous) => [...previous, ...added.map((id) => allDeeds().find((d) => d.id === id)?.name ?? id)]);
  }, [estate, party]);
  if (!names.length) return null;
  return <aside className="mt-4 rounded-md border border-primary bg-card p-3" aria-label="New deeds"><p role="status" className="text-sm text-primary">Deed fulfilled: {names.join(" · ")}</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" variant="secondary" onClick={open}>View deeds</Button><Button size="sm" variant="ghost" onClick={() => setNames([])}>Dismiss deeds notice</Button></div></aside>;
}