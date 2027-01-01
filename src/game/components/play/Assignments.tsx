import { useState } from "react";
import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { registries } from "../../registries/registry";
import { assignDuty, assignmentBlocked, assignmentYield } from "../../core/assignments";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { Portrait } from "../creation/Portrait";
import { Stewardship } from "./Stewardship";
import { assignMany, clearDuties, dutyForecast, fillIdleHands, rosterStatus, setExempt, standDownWeary, stewardManages, stewardPlan } from "../../core/stewardship";

export function Assignments({ estate, party, update }: { estate: EstateState; party: Character[]; update: (e: EstateState | string) => void }) {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkDuty, setBulkDuty] = useState("off");
  const visible = party.filter(c => c.name.toLowerCase().includes(query.toLowerCase()) && (filter === "all" || rosterStatus(estate, c) === filter || (filter === "weary" && c.psyche.stress >= 70)));
  const plan = stewardPlan(estate, party), forecast = dutyForecast({ ...estate, assignments: plan.assignments }, party);
  const manages = stewardManages(estate, party);
  const chosen = party.filter(c => selected.includes(c.id));
  return (
    <div className="mt-5">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border pb-3 text-primary">
        <h2 className="flex min-w-0 items-center gap-2 text-lg"><ClipboardList className="size-5 shrink-0" />Household duty roster</h2>
        <span className="text-xs text-muted-foreground">Day {estate.day}</span>
      </div>
      <Stewardship estate={estate} party={party} update={update} />
      <section aria-label="Tonight's duty forecast" className="mt-4 rounded-md border border-border p-4">
        <h3 className="text-base text-primary">Tonight's expected work</h3>
        <p className="mt-1 text-sm">{forecast.working} working · {forecast.skipped} skipped · {forecast.idle} idle · {forecast.gold}g in duty income</p>
        <p className="mt-1 text-sm text-muted-foreground">{[...Object.entries(forecast.items).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id}`), forecast.recovery ? `Household +${forecast.recovery} recovery, −${forecast.calm} stress` : ""].filter(Boolean).join(" · ") || "No items or extra recovery expected."}</p>
        <p className="mt-1 text-xs text-muted-foreground">Includes planned steward orders; excludes room income, upkeep and other dawn events. Not a payout.</p>
      </section>
      <section aria-label="Bulk duty orders" className="mt-4 space-y-3 rounded-md border border-border p-4">
        <h3 className="text-base text-primary">Orders for many hands</h3>
        <div className="flex flex-wrap gap-2"><Button variant="secondary" size="sm" onClick={() => update(fillIdleHands(estate, party))}>Fill idle hands</Button><Button variant="outline" size="sm" onClick={() => update(standDownWeary(estate, party))}>Rest weary workers</Button><Button variant="outline" size="sm" onClick={() => update(clearDuties(estate))}>Clear all duties</Button></div>
        <p className="text-xs text-muted-foreground">Fill idle hands places available adults without disturbing valid duties; it uses the chosen policy, or Even shares when manual. Rest weary workers stands down anyone at 70 stress or more. These are your direct orders and include people protected from the steward.</p>
        <div className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto]"><Select value={bulkDuty} onValueChange={setBulkDuty}><SelectTrigger aria-label="Duty for selected members"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="off">Off duty</SelectItem>{registries.all("assignments").map(r => <SelectItem key={r.id} value={r.id}>{r.name}</SelectItem>)}</SelectContent></Select><Button variant="secondary" disabled={!chosen.length} onClick={() => update(assignMany(estate, chosen, bulkDuty === "off" ? null : bulkDuty))}>Apply to {chosen.length} selected</Button></div>
      </section>
      <div className="mt-5 grid gap-2 sm:grid-cols-2"><Input aria-label="Find household member" placeholder="Find a household member…" value={query} onChange={e => setQuery(e.target.value)} /><Select value={filter} onValueChange={setFilter}><SelectTrigger aria-label="Filter duty roster"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">Everyone</SelectItem><SelectItem value="working">Ready for duty</SelectItem><SelectItem value="skipped">Skipped tonight</SelectItem><SelectItem value="idle">Off duty</SelectItem><SelectItem value="weary">Weary · 70+ stress</SelectItem><SelectItem value="steward">Steward</SelectItem><SelectItem value="child">Children</SelectItem></SelectContent></Select></div>
      <div className="mt-3 flex flex-wrap items-center gap-2"><span className="text-xs text-muted-foreground">{visible.length} of {party.length} shown · {chosen.length} selected</span><Button variant="ghost" size="sm" onClick={() => setSelected([...new Set([...selected, ...visible.map(c => c.id)])])}>Select shown</Button><Button variant="ghost" size="sm" onClick={() => setSelected([])}>Clear selection</Button></div>
      <div className="divide-y divide-border">
        {!visible.length && <p className="py-6 text-sm text-muted-foreground">No household members match.</p>}
        {visible.map((c) => {
          const id = estate.assignments?.[c.id];
          const role = id ? registries.get("assignments", id) : undefined;
          const blocked = role ? assignmentBlocked(estate, c, role) : null;
          const reward = role ? assignmentYield(c, role) : null;
          const isSteward = rosterStatus(estate, c) === "steward";
          const exempt = (estate.stewardship?.exempt ?? []).includes(c.id);
          const planned = plan.changes.find(x => x.id === c.id);
          return (
            <article aria-label={`${c.name}'s duty`} key={c.id} className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 gap-3">
                <Checkbox aria-label={`Select ${c.name}`} checked={selected.includes(c.id)} onCheckedChange={v => setSelected(v ? [...selected.filter(id => id !== c.id), c.id] : selected.filter(id => id !== c.id))} />
                <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-24 w-20 shrink-0 rounded border border-border" />
                <div className="min-w-0">
                  <h3 className="break-words text-lg text-foreground">{c.name}</h3>
                  <p className="text-sm text-muted-foreground">{estate.energy[c.id] ?? 0} energy · {c.psyche.stress} stress</p>
                  <p className={`mt-2 text-sm ${blocked ? "text-destructive" : "text-primary"}`}>{isSteward ? "Steward · keeps the household in order" : blocked ? `Skipped tonight: ${blocked}` : role ? "Ready for duty" : "Off duty"}</p>
                  {planned && <p className="mt-1 text-xs text-primary">At nightfall: {planned.text}</p>}
                </div>
              </div>
              <div className="min-w-0 space-y-2">
                <Select disabled={isSteward} value={role?.id ?? "off"} onValueChange={(v) => update(assignDuty(estate, c, v === "off" ? null : v))}>
                  <SelectTrigger aria-label={`Assignment for ${c.name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="off">Off duty</SelectItem>
                    {registries.all("assignments").map((r) => {
                      const locked = (estate.rooms[String(r["roomId"])] ?? 0) < Number(r["roomLevel"]);
                      return <SelectItem key={r.id} value={r.id} disabled={locked}>{r.name}{locked ? ` · needs ${registries.get("rooms", String(r["roomId"]))?.name}` : ""}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
                {!isSteward && <label className="flex items-center gap-2 text-xs text-muted-foreground"><Checkbox aria-label={`Personal orders for ${c.name}`} checked={exempt} onCheckedChange={v => update(setExempt(estate, c, Boolean(v)))} />Keep under my personal orders</label>}
                {!isSteward && <p className="text-xs text-muted-foreground">{exempt ? "The steward never changes this person's duty or rest orders." : manages(c) ? "The steward may fill an idle duty or rest this person." : "No automatic changes under the current policy."}</p>}
                {role && reward && <>
                  <p className="text-sm text-muted-foreground">{role.description}</p>
                  <p className="text-xs text-muted-foreground">{String(role["energy"])} energy · {String(role["ability"])} · {role["strenuous"] ? "Strenuous" : "Passive"} · 10 class XP</p>
                  <p className="text-sm text-primary">{[reward.gold ? `${reward.gold}g / night` : "", ...Object.entries(reward.items).map(([item, n]) => `${n}× ${registries.get("items", item)?.name}`), reward.recovery ? `Household: +${reward.recovery} recovery, −${reward.calm} stress` : ""].filter(Boolean).join(" · ")}</p>
                  <Button variant="ghost" size="sm" onClick={() => update(assignDuty(estate, c, null))}>Clear duty</Button>
                </>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
}
