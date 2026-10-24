/**
 * The Arcanum: study tomes to learn spells, and cast utility spells
 * (cures, calming, buffs) on party members. Attack spells work on expeditions.
 */
import { useState, type ReactNode } from "react";
import { registries } from "../../registries/registry";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { attackSpellPower, knownSpells, spellEffect } from "../../core/magic";

const btn = "rounded-md border border-border bg-secondary px-3 py-1.5 text-sm text-secondary-foreground hover:border-primary disabled:opacity-40 disabled:hover:border-border";

function Card({ title, sub, children }: { title: string; sub?: string | undefined; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card/70 p-4">
      <h3 className="text-primary">{title}</h3>
      {sub && <p className="mt-1 text-sm text-muted-foreground">{sub}</p>}
      <div className="mt-3">{children}</div>
    </div>
  );
}

interface Props {
  estate: EstateState;
  party: Character[];
  active: Character;
  onLearn: (tomeId: string) => void;
  onCast: (spellId: string, targetId: string) => void;
}

export function Magic({ estate, party, active, onLearn, onCast }: Props) {
  const [targetId, setTargetId] = useState(active.id);
  const tomes = Object.keys(estate.inventory).filter((id) => registries.get("items", id)?.["teaches"]);
  const spells = knownSpells(active);
  const power = attackSpellPower(active);
  const en = estate.energy[active.id] ?? 0;

  return (
    <section className="mt-5 grid gap-4 md:grid-cols-2">
      <Card title="Spellbooks in your packs" sub="Study a tome to learn its spell. The tome is consumed.">
        {tomes.length === 0 && <p className="text-sm text-muted-foreground">No tomes. The market sells primers and spellbooks.</p>}
        <ul className="space-y-2">
          {tomes.map((id) => {
            const it = registries.get("items", id)!;
            const spellId = it["teaches"] as string;
            const known = active.skills.includes(spellId);
            return (
              <li key={id} className="flex items-center justify-between gap-2 text-sm">
                <span title={it.description}>{it.name} ×{estate.inventory[id]}</span>
                <button type="button" className={btn} disabled={known} onClick={() => onLearn(id)}>
                  {known ? "Known" : `Study with ${active.name}`}
                </button>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card title={`${active.name}'s spellbook`} sub={power > 0 ? `Battle magic: +${Math.floor(power / 3)} damage on expeditions.` : "No battle magic yet."}>
        {spells.length === 0 && <p className="text-sm text-muted-foreground">No spells learned.</p>}
        <ul className="space-y-3">
          {spells.map((s) => {
            const fx = spellEffect(s);
            const cost = Number(s["energy"]);
            return (
              <li key={s.id} className="text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground">{s.name} <span className="text-xs text-muted-foreground">· {String(s["school"])} · {cost} energy</span></span>
                  {fx.kind !== "attack" && (
                    <button type="button" className={btn} disabled={en < cost} onClick={() => onCast(s.id, targetId)}>Cast</button>
                  )}
                </div>
                <p className="text-xs text-muted-foreground">{s.description}</p>
              </li>
            );
          })}
        </ul>
        {spells.some((s) => spellEffect(s).kind !== "attack") && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-sm">
            <span className="text-muted-foreground">Target:</span>
            {party.map((c) => (
              <button key={c.id} type="button" onClick={() => setTargetId(c.id)}
                className={`rounded-full border px-3 py-1 ${c.id === targetId ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
                {c.name}
              </button>
            ))}
          </div>
        )}
      </Card>
    </section>
  );
}
