import { useState } from "react";
import { gameStore, type AscensionState } from "../../state/store";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { HEIR_COST, NEWBORN_COST, MARRIAGE_COST, heirMissing, marriageMissing, closeKinWarning, kinBloodDepth, marry, raiseHeir, linkHeirSiblings } from "../../core/family";
import { Portrait } from "../creation/Portrait";
import { Button } from "@/components/ui/button";
import { emptyKinship } from "../../core/lineage";
import { designateHeir, nextHeir, setSuccessionLaw } from "../../core/dynasty";
import { successionLaw, successionLaws } from "../../core/succession";
import { ADULT_AGE } from "../../core/family";
import { investmentDate } from "../../core/investments";
import { DynastyDepth } from "./DynastyDepth";
import { CadetAppeal } from "./CadetAppeal";

export function FamilyView({ state, estate, party, active, flash }: {
  state: AscensionState; estate: EstateState; party: Character[]; active: Character; flash: (m: string) => void;
}) {
  const others = party.filter((c) => c.id !== active.id);
  const [partnerId, setPartnerId] = useState(others[0]?.id ?? "");
  const partner = others.find((c) => c.id === partnerId) ?? others[0];
  const name = (id: string) => state.characters[id]?.name ?? "Departed";
  const k = active.kinship ?? emptyKinship();
  const head = party[0];
  const successor = nextHeir(estate, party);
  const law = successionLaw(estate.dynasty?.lawId);
  const setHeir = (id?: string) => {
    const next = designateHeir(estate, party, id);
    if (typeof next === "string") return flash(next);
    gameStore.setState({ estate: next });
  };

  const wed = () => {
    if (!partner) return;
    const r = marry(estate, active, partner);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.a.id]: r.a, [r.b.id]: r.b } });
    flash(`${active.name} and ${partner.name} are wed.`);
  };
  const heir = (newborn = false) => {
    if (!partner) return;
    const r = raiseHeir(estate, active, partner, party.length, Math.random, newborn);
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
      <CadetAppeal estate={estate} update={(next) => {
        if (typeof next === "string") return flash(next);
        gameStore.setState({ estate: next });
        flash("Your answer has been sent to the branch.");
      }} />
      <section className="border-b border-border pb-4 space-y-3">
        <h3 className="text-primary">House succession</h3>
        <p className="text-sm break-words">Head of house: {head?.name ?? "—"}</p>
        <p className="text-sm break-words">Next in line: {successor?.name ?? "No successor"} · {estate.dynasty?.designatedHeirId === successor?.id && successor ? "Chosen heir" : law?.name}</p>
        <label className="block text-sm space-y-1">
          <span>Succession law</span>
          <select aria-label="Succession law" className="block w-full max-w-sm rounded-md border border-border bg-background px-2 py-1.5 text-sm" value={law?.id ?? "eldest-child"} onChange={(ev) => {
            const next = setSuccessionLaw(estate, ev.target.value);
            if (typeof next === "string") return flash(next);
            gameStore.setState({ estate: next });
          }}>
            {successionLaws().map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
          </select>
        </label>
        <p className="text-xs text-muted-foreground">{law?.description}</p>
        <select aria-label="Designated heir" className="w-full max-w-sm rounded-md border border-border bg-background px-2 py-1.5 text-sm" value={estate.dynasty?.designatedHeirId ?? ""} onChange={(ev) => setHeir(ev.target.value || undefined)}>
          <option value="">Follow succession law</option>
          {party.filter((c) => c.id !== head?.id && c.age >= ADULT_AGE).map((c) => <option key={c.id} value={c.id}>{c.name} · age {c.age}</option>)}
        </select>
        {estate.dynasty?.designatedHeirId && <Button variant="secondary" onClick={() => setHeir()}>Follow succession law</Button>}
      </section>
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
            <Button variant="secondary" onClick={() => heir()} disabled={Boolean(heirMissing(estate, active, partner, party.length))} title={heirMissing(estate, active, partner, party.length) ?? ""}>Raise a grown heir ({HEIR_COST}g)</Button>
            <Button variant="secondary" onClick={() => heir(true)} disabled={Boolean(heirMissing(estate, active, partner, party.length, true))} title={heirMissing(estate, active, partner, party.length, true) ?? "A baby who grows up yearly and can work from age 16"}>Welcome a newborn ({NEWBORN_COST}g)</Button>
            {closeKinWarning(active, partner) && <p className="w-full text-xs text-destructive">{closeKinWarning(active, partner)}</p>}
            <span className="text-xs text-muted-foreground">{marriageMissing(estate, active, partner) ?? ""} {k.spouseIds.includes(partner.id) ? heirMissing(estate, active, partner, party.length) ?? "" : ""}</span>
          </div>
        ) : <p className="mt-3 text-sm text-muted-foreground">No one else in the household yet.</p>}
      </div>
      <DynastyDepth state={state} estate={estate} party={party} flash={flash} />
      <section className="border-t border-border pt-4 space-y-3">
        <h3 className="text-primary">Succession history</h3>
        {estate.dynasty?.successions.length ? [...estate.dynasty.successions].reverse().map((s) => <div key={`${s.day}-${s.predecessorId}`} className="text-sm break-words"><p>{s.predecessorName} → {s.heirName}</p><p className="text-xs text-muted-foreground">{investmentDate(s.day)} · {s.chosen ? "Chosen heir" : successionLaw(s.lawId)?.name}</p></div>) : <p className="text-sm text-muted-foreground">No succession recorded.</p>}
      </section>
      <section className="border-t border-border pt-4 space-y-3">
        <h3 className="text-primary">House memorial</h3>
        {estate.dynasty?.memorials.length ? [...estate.dynasty.memorials].reverse().map((m) => <div key={m.id} className="text-sm break-words"><p>{m.name} · age {m.age}{m.wasHead ? " · Head of house" : ""}</p><p className="text-xs text-muted-foreground">{investmentDate(m.day)}</p></div>) : <p className="text-sm text-muted-foreground">No departed household members.</p>}
      </section>
    </div>
  );
}
