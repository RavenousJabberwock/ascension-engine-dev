import { useState } from "react";
import { Heart, MessagesSquare, Swords, Utensils, GraduationCap } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { bondBetween, bondLabel, mentorClasses, socialMissing, spendTime } from "../../core/social";
import { registries } from "../../registries/registry";
import { Portrait } from "../creation/Portrait";

const icons = { conversation: MessagesSquare, meal: Utensils, spar: Swords, mentor: GraduationCap };

export function HouseholdBonds({ estate, party, active, apply, flash }: {
  estate: EstateState; party: Character[]; active: Character;
  apply: (result: { estate: EstateState; a: Character; b: Character }) => void;
  flash: (message: string) => void;
}) {
  const others = party.filter((c) => c.id !== active.id);
  const [partnerId, setPartnerId] = useState("");
  const [classId, setClassId] = useState("");
  const partner = others.find((c) => c.id === partnerId) ?? others[0];
  const classes = partner ? mentorClasses(active, partner) : [];
  const selectedClass = classes.find((c) => c.id === classId)?.id ?? classes[0]?.id;
  const spend = (id: string) => {
    if (!partner) return;
    const result = spendTime(estate, active, partner, id, selectedClass);
    if (typeof result === "string") return flash(result);
    apply(result); flash(result.message);
  };

  return <div className="mt-6 space-y-6">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Heart size={20} />Household bonds</h2>
      {partner && <select aria-label="Activity partner" value={partner.id} onChange={(e) => setPartnerId(e.target.value)} className="max-w-full rounded border border-border bg-background px-3 py-2 text-sm">
        {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>}
    </div>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {others.map((c) => {
        const bond = bondBetween(estate, active.id, c.id);
        return <div key={c.id} className="flex items-center gap-3 rounded-md border border-border bg-card p-3">
          <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-20 w-16 shrink-0 rounded border border-border" />
          <div className="min-w-0 flex-1">
            <p className="break-words text-sm font-semibold">{c.name}</p>
            <p className="text-xs text-primary">{bondLabel(bond?.affinity ?? 0)} · {bond?.affinity ?? 0}/100</p>
            <progress aria-label={`Bond with ${c.name}`} max={100} value={bond?.affinity ?? 0} className="mt-2 h-2 w-full accent-primary" />
            <p className="mt-1 text-xs text-muted-foreground">Loyalty {c.psyche.loyalty} · Morale {c.psyche.morale}</p>
            {bond && <p className="mt-1 text-xs text-muted-foreground">Last shared time: day {bond.lastDay}</p>}
          </div>
        </div>;
      })}
    </div>
    {!partner ? <p className="text-sm text-muted-foreground">No other household members.</p> : <div className="grid gap-4 sm:grid-cols-2">
      {registries.all("socialActivities").map((activity) => {
        const Icon = icons[activity.id as keyof typeof icons] ?? Heart;
        const missing = socialMissing(estate, active, partner, activity.id, selectedClass);
        return <div key={activity.id} className="border-t border-border pt-4">
          <h3 className="flex items-center gap-2 font-semibold"><Icon size={18} className="text-primary" />{activity.name}</h3>
          <p className="mt-2 text-xs text-muted-foreground">{Number(activity["energy"])} energy each · {Number(activity["gold"])}g · Bond +{Number(activity["bond"])}</p>
          <p className="mt-1 text-xs text-muted-foreground">Stress {Number(activity["stress"])} · Morale +{Number(activity["morale"])}{activity["xp"] ? ` · +${Number(activity["xp"])} XP` : ""}</p>
          {Boolean(activity["mentorship"]) && <select aria-label="Mentorship class" value={selectedClass ?? ""} onChange={(e) => setClassId(e.target.value)} disabled={!classes.length} className="mt-3 w-full rounded border border-border bg-background p-2 text-sm">
            {!classes.length && <option value="">No mastered base classes</option>}
            {classes.map((c) => <option key={c.id} value={c.id}>{c.name} · {partner.classes[c.id] ? "Continue studies" : "Begin studies"}</option>)}
          </select>}
          <Button variant="secondary" className="mt-3" disabled={Boolean(missing)} title={missing ?? activity.name} onClick={() => spend(activity.id)}><Icon size={16} />{activity.name}</Button>
          {missing && <p className="mt-2 text-xs text-muted-foreground">{missing}</p>}
        </div>;
      })}
    </div>}
  </div>;
}