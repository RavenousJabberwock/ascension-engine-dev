import { PawPrint, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { OptionalChallenge } from "./OptionalChallenge";
import petArt from "@/assets/battle-pets.jpg";
import frontierArt from "@/assets/frontier-pets.jpg";
import { registries } from "../../registries/registry";
import type { EstateState } from "../../core/estate";
import { addPet, evolvePet, petStats, petTemplate, trainPet, type BattlePet } from "../../core/pets";

export function PetPortrait({ speciesId, name, className = "h-28 w-28" }: { speciesId: string; name: string; className?: string }) {
  const template = registries.get("pets", speciesId), panel = Number(template?.["portrait"] ?? 0);
  return <div role="img" aria-label={name} className={`relative shrink-0 overflow-hidden rounded-md ${className}`}><img src={template?.["portraitSet"] === "frontier" ? frontierArt : petArt} loading="lazy" width={1024} height={1024} alt="" className="absolute max-w-none" style={{ width: "200%", height: "200%", left: `${-(panel % 2) * 100}%`, top: `${-Math.floor(panel / 2) * 100}%` }} /></div>;
}
export function PetSanctuary({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const pets = estate.pets ?? [];
  return <div className="mt-6">
    <h2 className="flex items-center gap-2 text-xl text-primary"><PawPrint />Pet Sanctuary <span className="text-sm text-muted-foreground">{pets.length}/12</span></h2>
    {!pets.length ? <div className="mt-4 grid gap-4 sm:grid-cols-2">{registries.all("pets").filter((t) => !t["wildOnly"]).map((t) => <div key={t.id} className="flex gap-4 rounded-md border border-border bg-card p-4"><PetPortrait speciesId={t.id} name={t.name} /><div className="min-w-0"><h3>{t.name}</h3><p className="text-sm text-primary">{String(t["element"])}</p><p className="mt-1 text-sm text-muted-foreground">{t.description}</p><Button className="mt-3" disabled={Boolean(estate.adventure)} onClick={() => update(addPet(estate, t.id, true))}><PawPrint />Choose {t.name}</Button></div></div>)}</div> : <div className="mt-4 grid gap-4 sm:grid-cols-2">{pets.map((p: BattlePet) => {
      const t = petTemplate(p), stats = petStats(p);
      return <div key={p.id} className="rounded-md border border-border bg-card p-4"><div className="flex gap-4"><PetPortrait speciesId={p.speciesId} name={p.name} /><div className="min-w-0"><h3 className="text-lg">{p.name}</h3><p className="text-sm text-primary">Level {p.level} · {String(t?.["element"])}{p.evolved ? " · Evolved" : ""}</p><p className="text-sm text-muted-foreground">HP {stats.hp} · Attack {stats.attack} · Defense {stats.defense}</p><p className="mt-1 text-sm">{p.xp}/30 XP · {String(t?.["move"])}</p></div></div><div className="mt-3 flex flex-wrap gap-2"><Button variant={estate.activePetId === p.id ? "default" : "outline"} disabled={Boolean(estate.adventure)} aria-pressed={estate.activePetId === p.id} onClick={() => update({ ...estate, activePetId: p.id })}><PawPrint />{estate.activePetId === p.id ? "Battle partner" : "Bring into battle"}</Button><Button variant="secondary" disabled={Boolean(estate.adventure) || estate.gold < 15 || p.level >= 20} onClick={() => update(trainPet(estate, p.id))}>Train · 15g</Button><OptionalChallenge title="Pet drill" ability="agility" reward="Up to +5 pet XP; costs the normal 15g" disabled={Boolean(estate.adventure) || estate.gold < 15 || p.level >= 20} onDone={(bonus) => update(trainPet(estate, p.id, bonus))} /><Button variant="secondary" disabled={Boolean(estate.adventure) || p.evolved || p.level < 3 || estate.gold < 50} onClick={() => update(evolvePet(estate, p.id))}><Sparkles />Evolve · 50g</Button></div></div>;
    })}</div>}
  </div>;
}
