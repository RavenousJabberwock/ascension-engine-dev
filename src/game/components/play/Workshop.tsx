/**
 * The Workshop: enchant pack items with runes, and shape created followers —
 * golems, familiars, undead, constructs, plant hulks and living spells.
 */
import { useState, type ReactNode } from "react";
import { registries, type RegistryEntry } from "../../registries/registry";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { enchantMissing, enchantsOn } from "../../core/enchanting";
import { followerMissing } from "../../core/followers";
import { partyCapacity } from "../../core/recruitment";
import { gearOf } from "../../core/equipment";
import { Forging } from "./Forging";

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
  onEnchant: (itemId: string, enchantId: string) => void;
  onCreate: (f: RegistryEntry) => void;
  onForge: (recipeId: string, bonus?: number) => void;
}

export function Workshop({ estate, party, active, onEnchant, onCreate, onForge }: Props) {
  const enchanterEnergy = estate.energy[active.id] ?? 0;
  const equippable = Object.keys(estate.inventory).filter((id) => gearOf(id));
  const [itemId, setItemId] = useState<string | null>(equippable[0] ?? null);
  const selected = itemId && equippable.includes(itemId) ? itemId : (equippable[0] ?? null);
  const lab = estate.rooms["laboratory"] ?? 0;

  return (
    <>
    <Forging estate={estate} active={active} onForge={onForge} />
    <section className="mt-5 grid gap-4 md:grid-cols-2">
      <Card title="Enchanting" sub={`Imbue gear from the packs with runes. ${active.name} does the work. Laboratory level ${lab}.`}>
        {equippable.length === 0 && <p className="text-sm text-muted-foreground">No enchantable gear in the packs. Buy weapons, armor or accessories at the market.</p>}
        {equippable.length > 0 && (
          <>
            <div className="flex flex-wrap gap-2">
              {equippable.map((id) => (
                <button key={id} type="button" onClick={() => setItemId(id)}
                  className={`rounded-full border px-3 py-1 text-sm ${id === selected ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
                  {registries.get("items", id)?.name}
                </button>
              ))}
            </div>
            {selected && (
              <div className="mt-3">
                <p className="text-xs text-muted-foreground">
                  {registries.get("items", selected)?.name} — current runes:{" "}
                  {enchantsOn(estate, selected).length ? enchantsOn(estate, selected).map((x) => x.name).join(", ") : "none"}
                </p>
                <ul className="mt-2 space-y-2">
                  {registries.all("enchants").map((en) => {
                    const locked = lab < Number(en["labLevel"]);
                    const dup = (estate.enchants?.[selected] ?? []).includes(en.id);
                    const missing = enchantMissing(estate, en);
                    const reqs = Object.entries(en["reagents"] as Record<string, number>).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id}`).join(", ");
                    return (
                      <li key={en.id} className="flex items-center justify-between gap-2 text-sm">
                        <span title={`${en.description} Needs: ${reqs}.`}>
                          {en.name} <span className="text-xs text-muted-foreground">· {reqs} · {String(en["energy"])} energy</span>
                        </span>
                        <button type="button" className={btn}
                          disabled={locked || dup || missing.length > 0 || enchanterEnergy < Number(en["energy"])}
                          onClick={() => onEnchant(selected, en.id)}>
                          {dup ? "Applied" : locked ? `Lab Lv ${String(en["labLevel"])}` : "Imbue"}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}
          </>
        )}
      </Card>

      <Card title="Created followers" sub={`Shape servants from clay, bone, brass and pure magic. Beds: ${party.length} / ${partyCapacity(estate)}.`}>
        <ul className="space-y-3">
          {registries.all("followers").map((f) => {
            const locked = lab < Number(f["labLevel"]);
            const missing = followerMissing(estate, f);
            const reqs = Object.entries(f["reagents"] as Record<string, number>).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id}`).join(", ");
            const full = party.length >= partyCapacity(estate);
            return (
              <li key={f.id} className="rounded border border-border p-3 text-sm">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-foreground">{f.name} <span className="text-xs text-muted-foreground">· {String(f["kind"])}</span></span>
                  <button type="button" className={btn}
                    disabled={locked || full || missing.length > 0 || estate.gold < Number(f["gold"]) || enchanterEnergy < Number(f["energy"])}
                    onClick={() => onCreate(f)}>
                    {locked ? `Lab Lv ${String(f["labLevel"])}` : full ? "No beds" : "Create"}
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted-foreground">{f.description}</p>
                <p className="mt-1 text-xs text-muted-foreground">{reqs} · {String(f["gold"])}g · {String(f["energy"])} energy</p>
              </li>
            );
          })}
        </ul>
      </Card>
    </section>
    </>
  );
}
