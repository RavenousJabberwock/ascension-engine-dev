import { Sunrise } from "lucide-react";
import { Button } from "@/components/ui/button";
import { eventChoiceMissing, eventEligible, householdEvents, type EventChoice } from "../../core/dailyEvents";
import type { EstateState } from "../../core/estate";
import { registries } from "../../registries/registry";

function consequence(choice: EventChoice) {
  return [
    choice.gold ? `${choice.gold > 0 ? "+" : ""}${choice.gold}g` : null,
    ...Object.entries(choice.items ?? {}).map(([id, n]) => `${n > 0 ? "+" : ""}${n} ${registries.get("items", id)?.name ?? id}`),
    choice.stress ? `${choice.stress > 0 ? "+" : ""}${choice.stress} stress` : null,
    choice.morale ? `${choice.morale > 0 ? "+" : ""}${choice.morale} morale` : null,
    ...Object.entries(choice.standing ?? {}).map(([id, n]) => `${n > 0 ? "+" : ""}${n} ${registries.get("factions", id)?.name ?? id} standing`),
    choice.influence ? `${choice.influence > 0 ? "+" : ""}${choice.influence} influence` : null,
    choice.unrest ? `${choice.unrest > 0 ? "+" : ""}${choice.unrest} land unrest` : null,
  ].filter(Boolean).join(" · ");
}

export function DailyEvent({ estate, onChoose }: { estate: EstateState; onChoose: (id: string) => void }) {
  const event = householdEvents().find((e) => e.id === estate.pendingEvent?.id);
  if (!event || estate.pendingEvent?.day !== estate.day || !eventEligible(estate, event)) return null;
  return (
    <section aria-label="Morning visitor" className="mt-6 border-y border-primary/40 py-5">
      <p className="flex items-center gap-2 text-xs uppercase tracking-widest text-muted-foreground"><Sunrise className="h-4 w-4" />{event.calendar ? "Seasonal festival" : event.requiresTerritory ? "Landowner petition" : "At the manor gate"} · Day {estate.day}</p>
      <h2 className="mt-2 text-xl text-primary">{event.name}</h2>
      <p className="mt-2 max-w-2xl text-sm text-foreground">{event.description}</p>
      {event.requiresTerritory && <p className="mt-2 text-xs text-muted-foreground">{registries.get("territories", event.requiresTerritory)?.name} · Current unrest: {estate.governance?.holdings[event.requiresTerritory]?.unrest}/100. Answer today or let the petition pass without penalty. Standing changes do not consume your daily delegation.</p>}
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-4">
        {event.choices.map((choice) => {
          const missing = eventChoiceMissing(estate, choice);
          return <div key={choice.id} className="max-w-full">
            <Button variant="outline" className="h-auto min-h-9 whitespace-normal text-left" disabled={missing.length > 0} onClick={() => onChoose(choice.id)}>{choice.name}</Button>
            <p className="mt-1 max-w-xs text-xs text-muted-foreground">{consequence(choice)}</p>
            {missing.length > 0 && <p className="mt-1 text-xs text-destructive">{missing.join(" · ")}</p>}
          </div>;
        })}
      </div>
    </section>
  );
}