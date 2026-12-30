import { Handshake, Send, Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { allRivals, RUMOUR_HOSTILITY, PACT_BREAK_HOSTILITY } from "../../core/rivals";
import { ENVOY_COST, ENVOY_RELIEF, ENVOY_INTERVAL, FEUD_PRIORITY, PACT_DAYS, PACT_INFLUENCE, PACT_MAX_HOSTILITY, envoyBlocked, pactActive, pactBlocked, rivalHostility, rivalStance, sendRivalEnvoy, signRivalPact } from "../../core/rivalCampaigns";

export function RivalCampaigns({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  return <section aria-label="Rival campaigns" className="space-y-4">
    <h2 className="flex items-center gap-2 text-xl text-primary"><Swords size={22} />Rival campaigns</h2>
    <p className="text-sm text-muted-foreground">Houses remember your answers. Exposing an ordinary challenge adds 15 hostility; mediation removes 10, refusal adds 5 and an unanswered challenge adds 10. At {FEUD_PRIORITY} hostility, feuding houses move first and inflict stronger consequences. A vendetta ends with a reckoning: expose it to humble the house.</p>
    <div className="grid gap-4 lg:grid-cols-3">{allRivals().map(r => {
      const rec = estate.rivals?.[r.id], hostility = rivalHostility(estate, r.id), stance = rivalStance(estate, r.id);
      const envoy = envoyBlocked(estate, r.id), pact = pactBlocked(estate, r.id);
      return <article key={r.id} aria-label={`${r.name} campaign`} className="min-w-0 rounded-lg border border-border bg-card p-4">
        <h3 className="text-lg text-primary">{r.name}</h3>
        <p className="mt-1 text-sm">{stance.name} · Hostility {hostility}/100</p>
        <meter aria-label={`${r.name} hostility`} min={0} max={100} value={hostility} className="mt-2 h-2 w-full" />
        <p className="mt-2 text-sm text-muted-foreground">{stance.description}</p>
        {pactActive(estate, r.id) && <p className="mt-2 text-sm text-primary">Pact holds through Day {rec?.pactUntilDay}. No challenges from this house while it holds.</p>}
        {estate.rivalMoves?.pending?.rivalId === r.id && <p className="mt-2 text-sm text-primary">Their challenge awaits an answer above. Its damage is already locked.</p>}
        {rec?.lastOutcome && <p className="mt-2 text-xs text-muted-foreground">Last encounter: {rec.lastOutcome}</p>}
        <div className="mt-4 space-y-3">
          <div><Button className="h-auto w-full whitespace-normal py-2" variant="secondary" disabled={Boolean(envoy)} onClick={() => update(sendRivalEnvoy(estate, r.id))}><Send size={16} />Peace envoy · {ENVOY_COST}g</Button><p className="mt-1 text-xs text-muted-foreground">{envoy ?? `−${ENVOY_RELIEF} hostility, once every ${ENVOY_INTERVAL} days.`}</p></div>
          <div><Button className="h-auto w-full whitespace-normal py-2" variant="outline" disabled={Boolean(pact)} onClick={() => update(signRivalPact(estate, r.id))}><Handshake size={16} />Non-aggression pact · {PACT_INFLUENCE} influence</Button><p className="mt-1 text-xs text-muted-foreground">{pact ?? `${PACT_DAYS} days of peace; requires hostility ${PACT_MAX_HOSTILITY} or lower.`}</p></div>
        </div>
      </article>;
    })}</div>
    <p className="text-xs text-muted-foreground">Spreading rumours in Titles &amp; Renown adds {RUMOUR_HOSTILITY} hostility. Against a pact partner it breaks the pact and adds {PACT_BREAK_HOSTILITY} instead. Pacts prevent challenges, not renown-based market pressure. Other houses, visitors and cadet appeals remain independent.</p>
  </section>;
}
