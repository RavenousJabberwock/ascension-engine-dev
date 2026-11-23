import { Landmark, Hammer, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { registries } from "../../registries/registry";
import { allLandPolicies, allTerritories, claimBlocked, claimTerritory, governTerritory, governanceFor, landIncome, landUpgradeCost, UNREST_STRIKE } from "../../core/governance";

export function Governance({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const g = governanceFor(estate), held = Object.keys(g.holdings).length;
  return <section className="space-y-4" aria-label="Territorial governance">
    <div className="flex flex-wrap justify-between gap-3 border-b border-border pb-3">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Landmark size={22} />Landholdings</h2>
      <p className="text-sm text-muted-foreground">{held} hereditary charters · Last dawn: {g.lastIncome ?? 0}g · Lifetime net: {g.totalIncome}g</p>
    </div>
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{allTerritories().map(t => {
      const h = g.holdings[t.id], blocked = claimBlocked(estate, t), used = h?.lastActionDay === estate.day;
      return <article key={t.id} aria-label={t.name} className="min-w-0 rounded-md border border-border bg-card p-4">
        <h3 className="text-lg text-primary">{t.name}</h3>
        <p className="mt-2 text-sm text-muted-foreground">{t.description}</p>
        <p className="mt-2 text-xs text-muted-foreground">Patron: {registries.get("factions", t.faction)?.name}</p>
        {h ? <>
          <p className="mt-3 text-sm text-primary">Level {h.level}/{t.maxLevel} · Next dawn net: {landIncome(t, h)}g</p>
          <p className="mt-2 text-sm text-muted-foreground">Unrest: {h.unrest}/100 · {h.unrest >= UNREST_STRIKE ? "On strike" : "Working"}</p>
          <meter aria-label={`${t.name} unrest`} min={0} max={100} value={h.unrest} className="mt-1 h-2 w-full" />
          <p className="mt-2 text-xs text-muted-foreground">Upkeep: {t.upkeep * h.level}g/day · Weekly goods: {h.level} {registries.get("items", t.resource)?.name}</p>
          <p className="mt-1 text-xs text-muted-foreground">Next goods: day {h.acquiredDay + (Math.floor((estate.day - h.acquiredDay) / 7) + 1) * 7} · Strike threshold: {UNREST_STRIKE}</p>
          <label className="mt-4 block text-xs text-muted-foreground" htmlFor={`policy-${t.id}`}>Local policy</label>
          <select id={`policy-${t.id}`} className="mt-1 w-full rounded-md border border-border bg-background px-2 py-2 text-sm text-foreground" value={h.policyId} disabled={used || Boolean(estate.adventure)} onChange={event => update(governTerritory(estate, t.id, "policy", event.target.value))}>
            {allLandPolicies().map(p => <option key={p.id} value={p.id}>{p.name} · {p.incomeMultiplier * 100}% dues · {p.unrestChange > 0 ? "+" : ""}{p.unrestChange} unrest/day</option>)}
          </select>
          <Button variant="secondary" size="sm" className="mt-3" disabled={used || Boolean(estate.adventure) || h.level >= t.maxLevel || estate.gold < landUpgradeCost(t, h)} onClick={() => update(governTerritory(estate, t.id, "develop"))}><Hammer size={14} />{h.level >= t.maxLevel ? "Fully developed" : `Develop · ${landUpgradeCost(t, h)}g`}</Button>
          {used && <p className="mt-2 text-xs text-muted-foreground">Orders issued for today.</p>}
        </> : <>
          <p className="mt-3 text-sm text-primary">Charter: {t.gold}g · {t.influence} influence</p>
          <p className="mt-2 text-xs text-muted-foreground">Requires {t.standing} patron standing · Starting net: {t.income - t.upkeep}g/day</p>
          <Button className="mt-3" variant="secondary" size="sm" disabled={Boolean(blocked)} onClick={() => update(claimTerritory(estate, t.id))}><ScrollText size={14} />Claim charter</Button>
          {blocked && <p className="mt-2 text-xs text-muted-foreground">{blocked}</p>}
        </>}
      </article>;
    })}</div>
  </section>;
}