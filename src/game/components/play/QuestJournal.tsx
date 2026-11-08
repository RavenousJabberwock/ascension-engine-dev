import { useState } from "react";
import { BookOpen, Check, Coins, Compass, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { acceptQuest, allQuests, claimQuest, objectiveLabel, objectiveProgress, questLocked, questReady } from "../../core/quests";
import { registries } from "../../registries/registry";

type Filter = "active" | "available" | "completed";
export function QuestJournal({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const [filter, setFilter] = useState<Filter>("available");
  const quests = allQuests();
  const status = (id: string): Filter => estate.quests?.[id]?.claimedDay !== undefined ? "completed" : estate.quests?.[id] ? "active" : "available";
  return <section className="mt-6 space-y-5">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
      <h2 className="flex items-center gap-2 text-xl text-primary"><BookOpen size={22} />Quest journal</h2>
      <div className="flex flex-wrap gap-2" role="tablist" aria-label="Quest status">
        {(["available", "active", "completed"] as const).map((tab) => <Button key={tab} role="tab" aria-selected={filter === tab} variant={filter === tab ? "default" : "secondary"} onClick={() => setFilter(tab)}>
          {tab === "available" ? <ScrollText size={16} /> : tab === "active" ? <Compass size={16} /> : <Check size={16} />}
          {tab[0]?.toUpperCase()}{tab.slice(1)} · {quests.filter((q) => status(q.id) === tab).length}
        </Button>)}
      </div>
    </div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
      {quests.filter((q) => status(q.id) === filter).map((q) => {
        const locked = questLocked(estate, q), ready = questReady(estate, q), entry = estate.quests?.[q.id];
        return <article key={q.id} aria-label={q.name} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4">
          <p className="text-xs text-muted-foreground">{q.giver}</p>
          <h3 className="mt-1 break-words text-lg text-primary">{q.name}</h3>
          <p className="mt-2 text-sm text-muted-foreground">{q.description}</p>
          <ul className="my-4 space-y-3">
            {q.objectives.map((o, i) => {
              const progress = Math.min(o.count, objectiveProgress(estate, o));
              return <li key={i}><div className="flex items-start justify-between gap-3 text-sm"><span>{objectiveLabel(o)}</span><span className="shrink-0 tabular-nums text-primary">{filter === "completed" ? o.count : progress}/{o.count}</span></div>
                <progress aria-label={objectiveLabel(o)} max={o.count} value={filter === "completed" ? o.count : progress} className="mt-1 h-1.5 w-full accent-primary" />
              </li>;
            })}
          </ul>
          <div className="mt-auto border-t border-border pt-3">
            <p className="flex items-center gap-1 text-sm text-primary"><Coins size={15} />{q.reward.gold} gold</p>
            {Object.entries(q.reward.favor ?? {}).map(([id, n]) => <p key={id} className="mt-1 text-xs text-primary">+{n} favor · {registries.get("organizations", id)?.name ?? id}</p>)}
            {q.reward.renown && <p className="mt-1 text-xs text-primary">+{q.reward.renown} renown · Royal honor</p>}
            {Object.entries(q.reward.items ?? {}).map(([id, n]) => <p key={id} className="mt-1 text-xs text-muted-foreground">{n} × {registries.get("items", id)?.name ?? id}</p>)}
            {filter === "available" && <Button variant="secondary" className="mt-3" disabled={Boolean(locked)} title={locked} onClick={() => update(acceptQuest(estate, q.id))}><ScrollText size={16} />Accept quest</Button>}
            {filter === "active" && <Button className="mt-3" disabled={!ready} onClick={() => update(claimQuest(estate, q.id))}><Check size={16} />Claim reward</Button>}
            {locked && filter === "available" && <p className="mt-2 text-xs text-muted-foreground">{locked}</p>}
            {filter === "completed" && <p className="mt-3 text-xs text-muted-foreground">Completed on day {entry?.claimedDay}</p>}
          </div>
        </article>;
      })}
    </div>
    {!quests.some((q) => status(q.id) === filter) && <p className="py-6 text-sm text-muted-foreground">{filter === "active" ? "No active quests." : filter === "completed" ? "No completed quests yet." : "All contracts have been accepted."}</p>}
  </section>;
}