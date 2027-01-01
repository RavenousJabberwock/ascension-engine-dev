import { KeyRound } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { isChild } from "../../core/upbringing";
import { activeSteward, appointSteward, householdSpan, householdStrain, setStewardPolicy, stewardPlan, stewardPolicies, stewardPolicy, STEWARD_SPAN, stewardTalent, STEWARD_XP, UNSUPERVISED_SPAN } from "../../core/stewardship";

export function Stewardship({ estate, party, update }: { estate: EstateState; party: Character[]; update: (e: EstateState | string) => void }) {
  const steward = activeSteward(estate, party), strain = householdStrain(estate, party), policy = stewardPolicy(estate);
  const plan = stewardPlan(estate, party);
  return <section aria-label="Household stewardship" className="mt-4 space-y-4 rounded-lg border border-border bg-card p-4">
    <h3 className="flex items-center gap-2 text-lg text-primary"><KeyRound size={20} />The steward's keys</h3>
    <p className="text-sm text-muted-foreground">A growing household needs someone to keep its evenings in order. A steward gives up ordinary duties to manage the others, earning {STEWARD_XP} class XP each night. Appointment is free and may be changed at any time.</p>
    <p className={strain ? "text-sm text-destructive" : "text-sm text-primary"}>{party.length} residents · Management span {householdSpan(estate, party)} · {strain ? `+${strain} stress per person each night, after nightly recovery.` : "No size-related strain."}</p>
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-2"><p className="text-sm">Who holds the keys?</p><Select value={steward?.id ?? "none"} onValueChange={(v) => update(appointSteward(estate, party, v === "none" ? null : v))}>
        <SelectTrigger aria-label="Household steward"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Run the household yourself</SelectItem>{party.filter(c => !isChild(c)).map(c => <SelectItem key={c.id} value={c.id}>{c.name} · span {STEWARD_SPAN + stewardTalent(c)}</SelectItem>)}</SelectContent>
      </Select><p className="text-xs text-muted-foreground">Alone you manage {UNSUPERVISED_SPAN} residents; a steward manages {STEWARD_SPAN}, plus one for every two points above 10 in their better score of intellect or charisma. Each excess resident adds 2 nightly stress to everyone.</p></div>
      <div className="space-y-2"><p className="text-sm">Standing policy</p><Select value={policy?.id ?? "manual"} onValueChange={(v) => update(setStewardPolicy(estate, v))}>
        <SelectTrigger aria-label="Steward's standing policy"><SelectValue /></SelectTrigger><SelectContent>{stewardPolicies().map(p => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}</SelectContent>
      </Select><p className="text-xs text-muted-foreground">{policy?.description} {!steward ? "Appoint a steward to carry out this policy." : policy?.manual ? "" : `Rest at ${policy?.restStress} stress. Valid existing duties are preserved. Personal orders are never changed.`}</p></div>
    </div>
    <div className="rounded-md border border-border bg-background p-3">
      <h4 className="text-sm text-primary">Orders at nightfall</h4>
      {plan.changes.length ? <ul className="mt-2 space-y-1 text-sm text-muted-foreground">{plan.changes.map(c => <li key={c.id}>{c.text}</li>)}</ul> : <p className="mt-1 text-sm text-muted-foreground">{!steward ? "No steward appointed. Your own duties will stand." : "No duty changes planned."}</p>}
      <p className="mt-2 text-xs text-muted-foreground">A preview only: nothing is earned or spent here. Orders are applied before tonight's work, using the energy and stress people have at nightfall. Clearing an unprotected duty may let the steward fill it again.</p>
    </div>
  </section>;
}
