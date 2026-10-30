import { useState } from "react";
import { gameStore, type AscensionState } from "../../state/store";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { HEIR_COST, MARRIAGE_COST, heirMissing, marriageMissing, marry, raiseHeir } from "../../core/family";
import { Portrait } from "../creation/Portrait";

const btn = "rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-secondary-foreground hover:border-primary disabled:opacity-40 disabled:hover:border-border";

export function FamilyView({ state, estate, party, active, flash }: {
  state: AscensionState; estate: EstateState; party: Character[]; active: Character; flash: (m: string) => void;
}) {
  const others = party.filter((c) => c.id !== active.id);
  const [partnerId, setPartnerId] = useState(others[0]?.id ?? "");
  const partner = others.find((c) => c.id === partnerId) ?? others[0];
  const name = (id: string) => state.characters[id]?.name ?? "Departed";
  const k = active.kinship;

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
      characters: { ...state.characters, [r.a.id]: r.a, [r.b.id]: r.b, [r.child.id]: r.child },
      partyIds: [...state.partyIds, r.child.id],
    });
    flash(`${r.child.name} joins the bloodline.`);
  };

  const row = (label: string, ids: string[]) => (
    <p className="text-sm"><span className="text-muted-foreground">{label}:</span> {ids.length ? ids.map(name).join(", ") : "—"}</p>
  );

  return (
    <div className="space-y-4">
      <div className="rounded-lg border border-border bg-card/70 p-4">
        <h3 className="text-primary">Bloodline of {active.name}</h3>
        <div className="mt-3 flex gap-4">
          <Portrait portrait={active.portrait} appearance={active.appearance} species={active.species} className="h-24 w-20 shrink-0 rounded border border-primary/40" />
          <div className="space-y-1">
            {row("Parents", k.parentIds)}
            {row("Spouses", k.spouseIds)}
            {row("Siblings", k.siblingIds)}
            {row("Children", k.childIds)}
          </div>
        </div>
      </div>
      <div className="rounded-lg border border-border bg-card/70 p-4">
        <h3 className="text-primary">Unions & heirs</h3>
        <p className="mt-1 text-sm text-muted-foreground">Heirs blend both parents' gifts and may inherit grafts and skills. They arrive grown and loyal, and need a spare bed.</p>
        {partner ? (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <select aria-label="Partner" className="rounded-md border border-border bg-background px-2 py-1.5 text-sm" value={partner.id} onChange={(ev) => setPartnerId(ev.target.value)}>
              {others.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <button className={btn} onClick={wed} disabled={!!marriageMissing(estate, active, partner)} title={marriageMissing(estate, active, partner) ?? ""}>Wed ({MARRIAGE_COST}g)</button>
            <button className={btn} onClick={heir} disabled={!!heirMissing(estate, active, partner, party.length)} title={heirMissing(estate, active, partner, party.length) ?? ""}>Raise an heir ({HEIR_COST}g)</button>
            <span className="text-xs text-muted-foreground">{marriageMissing(estate, active, partner) ?? ""} {k.spouseIds.includes(partner.id) ? heirMissing(estate, active, partner, party.length) ?? "" : ""}</span>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground">No one else in the household yet.</p>}
      </div>
    </div>
  );
}
