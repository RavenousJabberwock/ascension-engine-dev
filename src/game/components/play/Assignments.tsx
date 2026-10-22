import { ClipboardList } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { registries } from "../../registries/registry";
import { assignDuty, assignmentBlocked, assignmentYield } from "../../core/assignments";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { Portrait } from "../creation/Portrait";

export function Assignments({ estate, party, update }: { estate: EstateState; party: Character[]; update: (e: EstateState | string) => void }) {
  return (
    <div className="mt-5">
      <div className="flex items-center gap-2 border-b border-border pb-3 text-primary">
        <ClipboardList className="size-5" /><h2 className="text-lg">Household duty roster</h2>
        <span className="ml-auto text-xs text-muted-foreground">Day {estate.day} · Evening orders</span>
      </div>
      <div className="divide-y divide-border">
        {party.map((c) => {
          const id = estate.assignments?.[c.id];
          const role = id ? registries.get("assignments", id) : undefined;
          const blocked = role ? assignmentBlocked(estate, c, role) : null;
          const reward = role ? assignmentYield(c, role) : null;
          return (
            <div key={c.id} className="grid gap-4 py-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
              <div className="flex min-w-0 gap-3">
                <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-24 w-20 shrink-0 rounded border border-border" />
                <div className="min-w-0">
                  <h3 className="break-words text-lg text-foreground">{c.name}</h3>
                  <p className="text-sm text-muted-foreground">{estate.energy[c.id] ?? 0} energy · {c.psyche.stress} stress</p>
                  <p className={`mt-2 text-sm ${blocked ? "text-destructive" : "text-primary"}`}>{blocked ? `Skipped tonight: ${blocked}` : role ? "Ready for duty" : "Off duty"}</p>
                </div>
              </div>
              <div className="min-w-0 space-y-2">
                <Select value={role?.id ?? "off"} onValueChange={(v) => update(assignDuty(estate, c, v === "off" ? null : v))}>
                  <SelectTrigger aria-label={`Assignment for ${c.name}`}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="off">Off duty</SelectItem>
                    {registries.all("assignments").map((r) => {
                      const locked = (estate.rooms[String(r["roomId"])] ?? 0) < Number(r["roomLevel"]);
                      return <SelectItem key={r.id} value={r.id} disabled={locked}>{r.name}{locked ? ` · needs ${registries.get("rooms", String(r["roomId"]))?.name}` : ""}</SelectItem>;
                    })}
                  </SelectContent>
                </Select>
                {role && reward && <>
                  <p className="text-sm text-muted-foreground">{role.description}</p>
                  <p className="text-xs text-muted-foreground">{String(role["energy"])} energy · {String(role["ability"])} · {role["strenuous"] ? "Strenuous" : "Passive"} · 10 class XP</p>
                  <p className="text-sm text-primary">{[reward.gold ? `${reward.gold}g / night` : "", ...Object.entries(reward.items).map(([item, n]) => `${n}× ${registries.get("items", item)?.name}`), reward.recovery ? `Household: +${reward.recovery} recovery, −${reward.calm} stress` : ""].filter(Boolean).join(" · ")}</p>
                  <Button variant="ghost" size="sm" onClick={() => update(assignDuty(estate, c, null))}>Clear duty</Button>
                </>}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}