import { useState } from "react";
import { gameStore, type AscensionState } from "../../state/store";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { HEIR_COST, MARRIAGE_COST, heirMissing, marriageMissing, closeKinWarning, kinBloodDepth, marry, raiseHeir, linkHeirSiblings } from "../../core/family";
import { Portrait } from "../creation/Portrait";
import { Button } from "@/components/ui/button";
import { emptyKinship } from "../../core/lineage";

export function FamilyView({ state, estate, party, active, flash }: {
  state: AscensionState; estate: EstateState; party: Character[]; active: Character; flash: (m: string) => void;
}) {
  const others = party.filter((c) => c.id !== active.id);
  const [partnerId, setPartnerId] = useState(others[0]?.id ?? "");
  const partner = others.find((c) => c.id === partnerId) ?? others[0];
  const name = (id: string) => state.characters[id]?.name ?? "Departed";
  const k = active.kinship ?? emptyKinship();

  const wed = () => {
    if (!partner) return;
    const r = marry(estate, active, partner);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.a.id]: r.a, [r.b.id]: r.b } });
    flash(`${active.name} and ${partner.name} are wed.`);
  };
  const heir = () => {
    if (!partner) return;
    const r = raiseHeir(estate, active, partner, party.length);
    if (typeof r === "string") return flash(r);
    gameStore.setState({
      estate: r.estate,
      characters: linkHeirSiblings({ ...state.characters, [r.a.id]: r.a, [r.b.id]: r.b }, r.child),
      partyIds: [...state.partyIds, r.child.id],
    });
    flash(`${r.child.name} joins the bloodline.`);
  };

  const row = (label: string, ids: string[]) => (
    <p className="text-sm"><span className="text-muted-foreground">{label}:</span> {ids.length ? ids.map(name).join(", ") : "—"}</p>
  );

  return (
    <div className="space-y-6 md:col-span-2">
      <div className="border-b border-border pb-4">
        <h3 className="text-primary">Bloodline of {active.name}</h3>
        <div className="mt-3 flex gap-4">
          <Portrait portrait={active.portrait} appearance={active.appearance} species={active.species} className="h-24 w-20 shrink-0 rounded border border-primary/40" />
          <div className="min-w-0 space-y-1 break-words">
            {row("Parents", k.parentIds)}
            {row("Spouses", k.spouseIds)}
            {row("Siblings", k.siblingIds)}
            {row("Children", k.childIds)}
            {kinBloodDepth(active) > 0 && <p className="text-sm text-muted-foreground">Pure line — close-kin blood depth {kinBloodDepth(active)}</p>}
          </div>
        </div>
      </div>
      <div>
        <h3 className="text-primary">Unions & heirs</h3>
        {partner ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select aria-label="Partner" className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" value={partner.id} onChange={(ev) => setPartnerId(ev.target.value)}>
              {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <Button variant="secondary" onClick={wed} disabled={Boolean(marriageMissing(estate, active, partner))} title={marriageMissing(estate, active, partner) ?? ""}>Wed ({MARRIAGE_COST}g)</Button>
            <Button variant="secondary" onClick={heir} disabled={Boolean(heirMissing(estate, active, partner, party.length))} title={heirMissing(estate, active, partner, party.length) ?? ""}>Raise an heir ({HEIR_COST}g)</Button>
            {closeKinWarning(active, partner) && <p className="w-full text-xs text-destructive">{closeKinWarning(active, partner)}</p>}
            <span className="text-xs text-muted-foreground">{marriageMissing(estate, active, partner) ?? ""} {k.spouseIds.includes(partner.id) ? heirMissing(estate, active, partner, party.length) ?? "" : ""}</span>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground">No one else in the household yet.</p>}
      </div>
    </div>
  );
}
