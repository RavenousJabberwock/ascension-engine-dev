import { ArrowRight, Crown, ScrollText, Swords } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { deskSection, morningDesk, type DeskItem } from "../../core/morningDesk";
import { currentTitle } from "../../core/renown";
import { dailyIncome, dailyUpkeep } from "../../core/estate";

function Section({ icon, title, empty, items, open }: { icon: ReactNode; title: string; empty: string; items: DeskItem[]; open: (view: string) => void }) {
  return (
    <section aria-label={title} className="rounded-lg border border-border bg-card/70 p-4">
      <h2 className="flex items-center gap-2 text-lg text-primary">{icon}{title}<span className="ml-auto text-xs text-muted-foreground">{items.length}</span></h2>
      {items.length === 0 ? <p className="mt-3 text-sm text-muted-foreground">{empty}</p> : (
        <ul className="mt-3 divide-y divide-border">
          {items.map((item) => (
            <li key={item.id} className="grid grid-cols-[minmax(0,1fr)] gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0">
                <p className={`text-sm ${item.urgent ? "text-destructive" : "text-foreground"}`}>{item.urgent && <span className="sr-only">Urgent: </span>}{item.title}</p>
                <p className="mt-0.5 break-words text-sm text-muted-foreground">{item.detail}</p>
              </div>
              {item.view && <Button variant="secondary" size="sm" className="justify-self-start sm:justify-self-end" onClick={() => open(item.view ?? "")}>{item.action ?? "Open"}<ArrowRight size={14} /></Button>}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function MorningDesk({ estate, party, open, children }: { estate: EstateState; party: Character[]; open: (view: string) => void; children?: ReactNode }) {
  const items = morningDesk(estate, party);
  const head = party[0];
  return (
    <div className="mt-6 space-y-4">
      <p className="text-sm text-muted-foreground">
        {head ? `${head.name}, ${currentTitle(estate).name}` : "The household"} · {party.length} in the household · {estate.gold}g in the coffers, +{dailyIncome(estate)}g / −{dailyUpkeep(estate)}g a day.
      </p>
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="xl:col-span-2"><Section icon={<Crown size={18} />} title="Awaiting your decision" empty="Nothing presses today. The day is yours." items={deskSection(items, "decision")} open={open} /></div>
        <Section icon={<ScrollText size={18} />} title="Reports" empty="No reports have come in." items={deskSection(items, "report")} open={open} />
        <Section icon={<Swords size={18} />} title="Rival houses" empty="No rival houses are known." items={deskSection(items, "rival")} open={open} />
      </div>
      {children}
    </div>
  );
}
