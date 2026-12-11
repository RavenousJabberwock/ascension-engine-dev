import { useState } from "react";
import { ArrowUp, ArrowDown, ArrowLeft, ArrowRight, Swords, Shield, DoorOpen, Skull, Package, PawPrint, BedDouble, Store, ScrollText, Sparkles, MapPin, User, Leaf, MessageCircle, Tent } from "lucide-react";
import { Button } from "@/components/ui/button";
import battleArt from "@/assets/battle-courtyard.jpg";
import enemyArt from "@/assets/battle-enemies.jpg";
import { registries, type RegistryEntry } from "../../registries/registry";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { bestTent } from "../../core/storage";
import { adventureGrid, partyFlies, coord, currentActor, moveAdventure, battleAction, tameWildPet, restAtInn, makeCamp, useTravelItem, useAdventureLandmark, visibleTiles, type BattleUnit } from "../../core/adventure";
import { battleItem, battleItemEffect, recoveryMissing, recoveryLabel } from "../../core/battleItems";
import { spellEffect } from "../../core/magic";
import { Portrait } from "../creation/Portrait";
import { PetPortrait } from "./PetSanctuary";
import { WorldAtlas, BiomeArt } from "./WorldAtlas";
import { battleSpeak } from "../../core/adventure";
import { OptionalChallenge } from "./OptionalChallenge";
import { speechTurnKey } from "../../core/chatter";
import { travelFor, HOME_REGION } from "../../core/travel";
import { atRefuge, claimRefuge, restAtRefuge } from "../../core/refuge";

function Vitals({ unit }: { unit: BattleUnit }) {
  return <div className="mt-1 text-xs"><div className="flex justify-between gap-2"><span>HP</span><span>{unit.hp}/{unit.maxHp}</span></div><div className="h-1.5 overflow-hidden rounded bg-secondary"><div className="h-full bg-primary" style={{ width: `${unit.hp / unit.maxHp * 100}%` }} /></div>{unit.side === "party" ? <p className="mt-1 text-muted-foreground">MP {unit.mp}/{unit.maxMp}{unit.guard ? " · Guarding" : ""}{unit.spellDefense ? " · Stoneskin" : ""}{unit.spellSpeed ? " · Haste" : ""}</p> : <p className="mt-1 text-muted-foreground">Morale {unit.morale}</p>}</div>;
}
function EnemyPortrait({ unit }: { unit: BattleUnit }) {
  const panel = registries.get("enemies", unit.enemyId ?? "")?.["battlePortrait"];
  if (typeof panel !== "number") return <Skull className="h-12 w-12" />;
  return <div className="relative aspect-square w-full overflow-hidden rounded-sm"><img src={enemyArt} alt={unit.name} loading="lazy" width={1024} height={1024} className="absolute max-w-none" style={{ width: "200%", height: "200%", left: `${-(panel % 2) * 100}%`, top: `${-Math.floor(panel / 2) * 100}%` }} /></div>;
}
export function Adventure({ estate, party, update, start, resolve, leave, recall, openService }: {
  estate: EstateState; party: Character[]; update: (e: EstateState | string) => void;
  start: (site: RegistryEntry) => void; resolve: () => void; leave: () => void; recall: () => void;
  openService: (view: "market" | "jobs" | "training" | "pets") => void;
}) {
  const [targetId, setTargetId] = useState<string>("");
  const [allyId, setAllyId] = useState<string>("");
  const s = estate.adventure;
  if (!s) return <WorldAtlas estate={estate} party={party} start={start} update={update} />;
  const site = registries.get("adventures", s.siteId), grid = adventureGrid(s), b = s.battle;
  const actor = b ? currentActor(b) : undefined;
  const enemies = b?.units.filter((u) => u.side === "enemy") ?? [];
  const allies = b?.units.filter((u) => u.side === "party") ?? s.units;
  const target = enemies.find((u) => u.id === targetId && u.hp > 0) ?? enemies.find((u) => u.hp > 0);
  const ally = allies.find((u) => u.id === allyId) ?? allies.find((u) => u.id === actor?.id) ?? allies.find((u) => u.hp > 0);
  const spokenAlly = ally?.id !== actor?.id && ally && ally.hp > 0 ? ally : allies.find((u) => u.id !== actor?.id && u.hp > 0);
  const supplies = Object.entries(estate.inventory).filter(([id, n]) => n > 0 && battleItemEffect(id));
  const visible = new Set(visibleTiles(s));
  const tile = grid[s.y]?.[s.x];
  const icons: Record<string, typeof Swords> = { S: DoorOpen, E: Swords, B: Skull, C: Package, P: PawPrint, I: BedDouble, M: Store, J: ScrollText, T: Sparkles, R: Leaf, H: Sparkles };
  const labels: Record<string, string> = { S: "Entrance", E: "Encounter", B: "Leader", C: "Treasure", P: "Wild pet", I: "Inn", M: "Market", J: "Noticeboard", T: "Tutor", R: "Foraging", H: "Shrine", "#": "Wall", "~": "Chasm", ".": "Path" };
  return <div className="mt-5">
    <div className="mb-4 flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl text-primary">{s.raid ? `Defending the manor · ${s.raid.who}` : s.caravan ? `Caravan escort · shipment #${s.caravan.orderId}` : s.job ? `Town job · ${registries.get("jobs", s.job.id)?.name}` : site?.name} {s.completed && <span className="text-sm">· Cleared</span>}</h2><div className="flex flex-wrap gap-2">{!s.raid && <Button variant="secondary" disabled={!(estate.inventory["recall-nexus"] ?? 0)} onClick={recall}>Recall Nexus ({estate.inventory["recall-nexus"] ?? 0})</Button>}<Button variant="outline" disabled={Boolean(b)} onClick={leave}><DoorOpen />{travelFor(estate).regionId === HOME_REGION ? "Return to manor" : "Return to port"}</Button></div></div>
    {b ? <>
      <div className="relative isolate overflow-hidden rounded-md border border-border">
        {site?.["biome"] && site["biome"] !== "marches" ? <BiomeArt biomeId={String(site["biome"])} className="absolute inset-0 -z-10" /> : <img src={battleArt} width={1536} height={1024} alt="An ivy-covered ruined courtyard beneath the mountains" className="absolute inset-0 -z-10 h-full w-full object-cover" />}
        <div className="flex min-h-72 items-end justify-center gap-3 px-3 pb-5 pt-16 sm:min-h-96 sm:gap-8">{enemies.map((u) => <Button key={u.id} variant="secondary" aria-label={`Target ${u.name}`} aria-pressed={target?.id === u.id} disabled={u.hp === 0 || b.result !== "active"} onClick={() => setTargetId(u.id)} className={`h-auto min-w-0 flex-1 max-w-44 flex-col whitespace-normal border-2 p-3 ${target?.id === u.id ? "border-primary" : "border-border"}`}><EnemyPortrait unit={u} /><span>{u.name}{u.fled ? " · Fled" : ""}</span><div className="w-full"><Vitals unit={u} /></div></Button>)}</div>
        <p className="bg-background px-4 py-2 text-sm text-primary">Round {b.round} · {b.result === "active" ? `${actor?.name}'s turn` : b.result === "victory" ? "Victory!" : b.result === "fled" ? "Retreated" : "Defeat"}</p>
      </div>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">{allies.map((u) => {
        const c = party.find((c) => c.id === u.characterId), p = estate.pets?.find((p) => p.id === u.petId);
        return <Button key={u.id} variant="secondary" aria-label={`Ally ${u.name}`} aria-pressed={ally?.id === u.id} onClick={() => setAllyId(u.id)} className={`h-auto items-start gap-2 whitespace-normal border p-2 text-left ${actor?.id === u.id ? "border-primary" : "border-border"}`}>
          {c ? <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-16 w-12 shrink-0 rounded" /> : p ? <PetPortrait speciesId={p.speciesId} name={p.name} className="h-16 w-16" /> : <User />}
          <div className="min-w-0 flex-1"><p>{u.name}{u.hp === 0 ? " · KO" : ""}</p><Vitals unit={u} /></div>
        </Button>;
      })}</div>
      {b.result === "active" && actor?.side === "party" ? <div className="mt-4 border-y border-border py-4"><p className="mb-3 text-sm text-muted-foreground">{actor.name} → {target?.name ?? "No enemy"} · Ally: {ally?.name}</p><div className="flex flex-wrap gap-2">
        <Button disabled={!target} onClick={() => update(battleAction(estate, { kind: "attack", targetId: target?.id }))}><Swords />Attack</Button>
        <Button variant="secondary" onClick={() => update(battleAction(estate, { kind: "guard" }))}><Shield />Guard</Button>
        {actor.petId && <Button variant="secondary" disabled={actor.mp < 5 || !target} onClick={() => update(battleAction(estate, { kind: "pet", targetId: target?.id }))}><PawPrint />Pet technique · 5 MP</Button>}
        {supplies.map(([id, n]) => <Button key={id} variant="secondary" title={ally ? recoveryMissing(ally, id) ?? recoveryLabel(id) : "Choose an ally"} disabled={!ally || Boolean(recoveryMissing(ally, id))} onClick={() => update(battleAction(estate, { kind: "item", itemId: id, targetId: ally?.id }))}><Package />{battleItem(id)?.name} ({n}) · {recoveryLabel(id)}</Button>)}
        <Button variant="outline" disabled={!target || !registries.get("enemies", target.enemyId ?? "")?.["capturable"] || (target.hp > target.maxHp / 2 && target.morale >= 25)} onClick={() => update(battleAction(estate, { kind: "capture", targetId: target?.id }))}>Capture</Button>
        <Button variant="outline" onClick={() => update(battleAction(estate, { kind: "flee" }))}><DoorOpen />Flee</Button>
        {actor.spells.map((id) => { const spell = registries.get("spells", id); if (!spell) return null; return <Button key={id} variant="secondary" disabled={actor.mp < Number(spell["energy"])} onClick={() => update(battleAction(estate, { kind: "spell", spellId: id, targetId: spellEffect(spell).kind === "attack" ? target?.id : ally?.id }))}><Sparkles />{spell.name} · {String(spell["energy"])} MP</Button>; })}
      </div></div> : <Button className="mt-4" onClick={resolve}>{b.result === "victory" ? s.caravan ? "Settle cargo and continue" : "Collect rewards and continue" : "Return to the manor"}<ArrowRight /></Button>}
      {b.result === "active" && actor?.side === "party" && !actor.petId && <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Battlefield chatter"><Button variant="outline" size="sm" disabled={!target || b.lastSpeechTurn === speechTurnKey(b, actor)} onClick={() => target && update(battleSpeak(estate, "taunt", target.id))}><MessageCircle />Taunt enemy</Button><Button variant="outline" size="sm" disabled={!spokenAlly || b.lastSpeechTurn === speechTurnKey(b, actor)} onClick={() => spokenAlly && update(battleSpeak(estate, "rally", spokenAlly.id))}><MessageCircle />Rally ally</Button><Button variant="outline" size="sm" disabled={!spokenAlly || b.lastSpeechTurn === speechTurnKey(b, actor)} onClick={() => spokenAlly && update(battleSpeak(estate, "warning", spokenAlly.id))}><MessageCircle />Warn ally</Button></div>}
      <ol aria-label="Battle log" aria-live="polite" className="mt-4 max-h-48 space-y-1 overflow-y-auto text-sm">{b.log.map((text, i) => <li key={i} className={i === 0 ? "text-primary" : "text-muted-foreground"}>{text}</li>)}</ol>
    </> : <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_220px]">
      <div>
        <BiomeArt biomeId={String(site?.["biome"] ?? "marches")} className="mb-3 aspect-[4/1] w-full max-w-2xl" />
        <div className="grid w-full max-w-2xl gap-1 bg-background" role="group" aria-label="Dungeon map" style={{ aspectRatio: `${grid[0]?.length ?? 9}/${grid.length || 7}`, gridTemplateColumns: `repeat(${grid[0]?.length ?? 9}, minmax(0, 1fr))` }}>{grid.flatMap((row, y) => [...row].map((t, x) => {
          const key = coord(x, y), here = x === s.x && y === s.y, seen = s.seen.includes(key), lit = visible.has(key), cleared = s.cleared.includes(key), adjacent = Math.abs(x - s.x) + Math.abs(y - s.y) === 1;
          const Icon = here ? MapPin : !cleared ? icons[t] : undefined;
          return <Button key={key} variant={here ? "default" : "secondary"} aria-label={seen ? `${labels[t] ?? "Path"} ${x},${y}${here ? " · Party" : ""}` : "Unexplored"} title={seen ? labels[t] : "Unexplored"} disabled={!seen || !adjacent || t === "#" || (t === "~" && !partyFlies(s))} onClick={() => update(moveAdventure(estate, x - s.x, y - s.y))} className={`h-full min-h-0 w-full min-w-0 rounded-sm p-0 disabled:opacity-100 ${!seen ? "bg-background border border-border" : t === "#" ? "bg-muted" : t === "~" ? "bg-sky-950/60" : !lit ? "opacity-40" : ""}`}>{seen && Icon && <Icon className="h-5 w-5 sm:h-7 sm:w-7" />}</Button>;
        }))}</div>
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-xs text-muted-foreground">{Object.entries(icons).map(([key, Icon]) => <span key={key} className="flex items-center gap-1"><Icon className="h-3 w-3" />{labels[key]}</span>)}</div>
      </div>
      <div><div className="mx-auto grid w-36 grid-cols-3 gap-2"><span /><Button size="icon" aria-label="Move north" title="North" onClick={() => update(moveAdventure(estate, 0, -1))}><ArrowUp /></Button><span /><Button size="icon" aria-label="Move west" title="West" onClick={() => update(moveAdventure(estate, -1, 0))}><ArrowLeft /></Button><span className="flex items-center justify-center text-xs text-muted-foreground">{s.x},{s.y}</span><Button size="icon" aria-label="Move east" title="East" onClick={() => update(moveAdventure(estate, 1, 0))}><ArrowRight /></Button><span /><Button size="icon" aria-label="Move south" title="South" onClick={() => update(moveAdventure(estate, 0, 1))}><ArrowDown /></Button></div>
        <div className="mt-4 space-y-2">{tile === "P" && site?.["kind"] !== "settlement" && !s.cleared.includes(coord(s.x, s.y)) && <><PetPortrait speciesId={String(site?.["pet"])} name="Wild creature" /><Button disabled={(estate.inventory["bread-loaf"] ?? 0) < 1} onClick={() => update(tameWildPet(estate))}><PawPrint />Befriend · 1 bread</Button></>}
          {tile === "P" && site?.["kind"] === "settlement" && <Button onClick={() => openService("pets")}><PawPrint />Visit pet trainer</Button>}
          {(tile === "R" || tile === "H") && <Button disabled={s.cleared.includes(coord(s.x, s.y))} onClick={() => update(useAdventureLandmark(estate))}>{tile === "R" ? <Leaf /> : <Sparkles />}{s.cleared.includes(coord(s.x, s.y)) ? "Landmark spent" : tile === "R" ? "Gather reagents" : "Receive shrine blessing"}</Button>}
          {tile === "R" && !s.cleared.includes(coord(s.x, s.y)) && <OptionalChallenge title="Careful foraging" ability="perception" reward="Up to 2 extra reagents" onDone={(bonus) => update(useAdventureLandmark(estate, bonus))} />}
          {!estate.adventure?.raid && !estate.adventure?.job && !estate.adventure?.caravan && bestTent(estate) && <><Button variant="secondary" disabled={Boolean(estate.adventure?.camped)} onClick={() => update(makeCamp(estate))}><Tent />{estate.adventure?.camped ? "Camped" : `Make camp · ${bestTent(estate)?.name}`}</Button>{!s.camped && tile === "." && site?.["kind"] !== "settlement" && <p className="text-xs text-muted-foreground">Exposed campsite · 25% ambush risk after resting.</p>}</>}
          {atRefuge(estate) && <div className="space-y-2 border-y border-border py-3"><p className="text-sm text-primary">{estate.refuge?.claimed.includes(s.siteId) ? "Your sanctuary · ancient wards intact" : "Unclaimed sanctuary"}</p>{estate.refuge?.claimed.includes(s.siteId) ? <><Button onClick={() => update(restAtRefuge(estate))}><BedDouble />Rest safely · free</Button><p className="text-xs text-muted-foreground">Full health, magic and energy. No ambushes within the wards.</p></> : <Button onClick={() => update(claimRefuge(estate))}><Shield />Claim sanctuary</Button>}</div>}
          {tile === "I" && <Button disabled={estate.gold < 10} onClick={() => update(restAtInn(estate))}><BedDouble />Rest · 10g</Button>}
          {tile === "M" && <Button onClick={() => openService("market")}><Store />Browse local market</Button>}
          {tile === "J" && <Button onClick={() => openService("jobs")}><ScrollText />Local jobs</Button>}
          {tile === "T" && <Button onClick={() => openService("training")}><Sparkles />Visit tutor</Button>}
        </div>
        <ul className="mt-4 space-y-2 text-sm text-muted-foreground" aria-live="polite">{s.messages.slice(0, 5).map((m, i) => <li key={i}>{m}</li>)}</ul>
        <div className="mt-4 space-y-2">{s.units.map((u) => <Button key={u.id} variant="secondary" aria-label={`Traveller ${u.name}`} aria-pressed={ally?.id === u.id} onClick={() => setAllyId(u.id)} className={`h-auto w-full flex-col items-stretch whitespace-normal border p-2 text-left ${ally?.id === u.id ? "border-primary" : "border-border"}`}><span>{u.name}{u.hp === 0 ? " · KO" : ""}</span><Vitals unit={u} /></Button>)}</div>
        <div className="mt-4 border-t border-border pt-3"><h3 className="mb-2 flex items-center gap-2 text-primary"><Package className="h-4 w-4" />Travelling satchel</h3>{supplies.length ? <div className="flex flex-col gap-2">{supplies.map(([id, n]) => <Button key={id} variant="secondary" className="h-auto justify-start whitespace-normal py-2 text-left" title={ally ? recoveryMissing(ally, id) ?? recoveryLabel(id) : "Choose a traveller"} disabled={!ally || Boolean(recoveryMissing(ally, id))} onClick={() => ally && update(useTravelItem(estate, id, ally.id))}>{battleItem(id)?.name} ({n}) · {recoveryLabel(id)}</Button>)}</div> : <p className="text-sm text-muted-foreground">No recovery supplies.</p>}</div>
      </div>
    </div>}
  </div>;
}
