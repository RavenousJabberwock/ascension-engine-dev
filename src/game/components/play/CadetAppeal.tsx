import { Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { cadetAppealEffect, cadetOfferCost, cadetResponseBlocked, respondToCadet, type CadetResponse } from "../../core/cadetAppeals";

export function CadetAppeal({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const appeal = estate.cadetAppeals?.pending;
  if (!appeal) return null;
  const responses: CadetResponse[] = ["grant", "compromise", "refuse"];
  return <section aria-label="Cadet-house letter" className="rounded-lg border border-primary/40 bg-card p-4 sm:p-5">
    <p className="flex items-center gap-2 text-sm text-primary"><Mail size={18} className="shrink-0" />A letter from {appeal.branchName}</p>
    <h2 className="mt-2 text-xl text-primary">{appeal.name}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{appeal.description}</p>
    <p className="mt-2 text-sm">Answer through Day {appeal.dueDay}. Silence means {cadetAppealEffect(appeal, "refuse")} at the following dawn.</p>
    <div className="mt-4 grid gap-3 lg:grid-cols-3">{responses.map((response) => {
      const o = response === "refuse" ? undefined : appeal[response];
      const label = o ? `${o.label} · ${cadetOfferCost(o)}` : "Decline the appeal · Free";
      const blocked = cadetResponseBlocked(estate, response);
      return <div key={response} className="min-w-0 rounded-md border border-border p-3">
        <Button className="h-auto w-full whitespace-normal py-2" variant="secondary" disabled={Boolean(blocked)} onClick={() => update(respondToCadet(estate, response))}>{label}</Button>
        <p className="mt-2 text-sm text-muted-foreground">{cadetAppealEffect(appeal, response)}.</p>
        {blocked && <p className="mt-1 text-xs text-muted-foreground">{blocked}</p>}
      </div>;
    })}</div>
    <p className="mt-3 text-xs text-muted-foreground">The letter and its outcome are saved. Family ties shape future tribute. Ordinary visitors and rival challenges remain separate.</p>
  </section>;
}
