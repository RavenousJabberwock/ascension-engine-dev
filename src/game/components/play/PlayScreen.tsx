import { raidFoes, raidPower, resolveRaid } from "../../core/defense";
import { startRaidBattle } from "../../core/adventure";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { gameStore, type AscensionState } from "../../state/store";
import { registries } from "../../registries/registry";
import { ABILITY_KEYS } from "../../core/creation";
import type { Character } from "../../core/entities";
import {
  MAX_ENERGY, TRAIN_ENERGY, buy, dailyIncome, dailyUpkeep, doJob, endDay, jobBlocked, jobChance, sell,
  sellPrice, train, trainCost, upgradeCost, upgradeRoom, type EstateState, type Result,
} from "../../core/estate";
import { buildSaveFile, clearBrowserSave, downloadSave, importFromJson, saveToBrowser } from "../../persistence/save";
import { prisonCapacity, riskLabel, runExpedition, sellPrisoner } from "../../core/expedition";
import { Portrait } from "../creation/Portrait";
import { MASTERY_LEVEL, XP_PER_LEVEL, availablePrestige, gainClassXp, takePrestige } from "../../core/progression";
import { brew, brewChance, missingFor, useItem } from "../../core/alchemy";
import { biomancyMissing, performBiomancy } from "../../core/biomancy";
import { RegionMap } from "./RegionMap";
import { TownMap } from "./TownMap";
import { recordOuting } from "../../core/region";
import { SLOT_LABELS, equip, fits, gearBonus, gearOf, slotsFor, unequip, type EquipResult } from "../../core/equipment";
import { FamilyView } from "./FamilyView";
import { HouseholdBonds } from "./HouseholdBonds";
import { QuestJournal } from "./QuestJournal";
import { RenownView } from "./RenownView";
import { Deeds, DeedNotice } from "./Deeds";
import { itemsCarried, overloaded, packCapacity } from "../../core/storage";
import { generateRecruit, hireRecruit, partyCapacity, recruitCost } from "../../core/recruitment";
import { Assignments } from "./Assignments";
import { Magic } from "./Magic";
import { Workshop } from "./Workshop";
import { FocusGame } from "./FocusGame";
import { OptionalChallenge } from "./OptionalChallenge";
import { learnSpell, castSpell } from "../../core/magic";
import { enchantItem } from "../../core/enchanting";
import { createFollower } from "../../core/followers";
import { Button } from "@/components/ui/button";
import { DailyEvent } from "./DailyEvent";
import { VoyageHazard } from "./VoyageHazard";
import { answerVoyageHazard, rollVoyageHazard } from "../../core/voyageHazards";
import { drawDailyEvent, householdEvents, resolveDailyEvent } from "../../core/dailyEvents";
import { buyPrice, setRegionalCondition } from "../../core/livingWorld";
import { MarketCondition, RegionalNews } from "./RegionalNews";
import { Adventure } from "./Adventure";
import { PetSanctuary } from "./PetSanctuary";
import { startAdventure, resolveBattle, leaveAdventure, recallFromAdventure, startJobBattle, startCaravanBattle } from "../../core/adventure";
import { allArtifacts } from "../../core/artifacts";
import { Frontier } from "./Frontier";
import { hireFrontierNpc } from "../../core/frontier";
import { StockExchange } from "./StockExchange";
import { MarketExports } from "./MarketExports";
import { Organizations } from "./Organizations";
import { Politics } from "./Politics";
import { Investments } from "./Investments";
import { ItemDetails } from "./ItemDetails";
import { forgeEquipment } from "../../core/forging";
import { Caravans } from "./Caravans";
import { HomeChatter } from "./HomeChatter";
import { HOME_REGION, travelFor } from "../../core/travel";
import { TavernBackRoom, TavernNotice } from "./TavernBackRoom";
import { Farming } from "./Farming";
import { ModManager } from "./ModManager";
import { MorningDesk } from "./MorningDesk";
import { HouseholdExport } from "./HouseholdExport";
import { adoptModPacks, enabledModPacks } from "../../core/mods";

type View = "desk" | "deeds" | "mods" | "farming" | "tavern" | "caravans" | "investments" | "politics" | "organizations" | "exchange" | "frontier" | "quests" | "renown" | "manor" | "assignments" | "map" | "town" | "lab" | "biomancy" | "magic" | "workshop" | "jobs" | "wilds" | "market" | "training" | "guild" | "gear" | "recruit" | "log" | "adventure" | "pets" | "family" | "bonds";
type GroupId = "dynasty" | "manor" | "world" | "realm";
const GROUPS: { id: GroupId; label: string; views: { id: View; label: string }[] }[] = [
  { id: "dynasty", label: "Dynasty & Household", views: [
    { id: "bonds", label: "Household" }, { id: "family", label: "Family" }, { id: "assignments", label: "Assignments" },
    { id: "gear", label: "Equipment" }, { id: "guild", label: "Guild Hall" }, { id: "training", label: "Training Hall" },
    { id: "recruit", label: "Recruit" }, { id: "pets", label: "Battle Pets" },
  ] },
  { id: "manor", label: "Manor & Commerce", views: [
    { id: "manor", label: "Manor" }, { id: "lab", label: "Laboratory" }, { id: "biomancy", label: "Biomancy" }, { id: "magic", label: "Arcanum" },
    { id: "workshop", label: "Workshop" }, { id: "farming", label: "Farming" }, { id: "town", label: "Town Map" }, { id: "jobs", label: "Town Jobs" },
    { id: "market", label: "Market" }, { id: "tavern", label: "Tavern Back Room" }, { id: "caravans", label: "Caravan Trade" },
    { id: "exchange", label: "Stock Exchange" }, { id: "investments", label: "Investments" },
  ] },
  { id: "world", label: "World & Frontier", views: [
    { id: "map", label: "World Map" }, { id: "adventure", label: "Adventures" }, { id: "wilds", label: "Expeditions" },
    { id: "frontier", label: "Frontiers" }, { id: "quests", label: "Quest Journal" },
  ] },
  { id: "realm", label: "Grand Realm", views: [
    { id: "politics", label: "Politics" }, { id: "organizations", label: "Guilds" }, { id: "renown", label: "Titles & Renown" },
    { id: "deeds", label: "Deeds" }, { id: "log", label: "Chronicle" }, { id: "mods", label: "Mod Workshop" },
  ] },
];
const VIEWS: { id: View; label: string }[] = [{ id: "desk", label: "Morning Desk" }, ...GROUPS.flatMap((g) => g.views)];
const groupOf = (view: View) => GROUPS.find((g) => g.views.some((v) => v.id === view));
/** Screens that share people, goods or consequences with the open one. */
const RELATED: Partial<Record<View, View[]>> = {
  bonds: ["family", "assignments", "gear"], family: ["bonds", "renown", "politics"], assignments: ["bonds", "manor", "farming"],
  gear: ["market", "workshop", "bonds"], guild: ["training", "organizations"], training: ["guild", "town"], recruit: ["bonds", "manor", "town"], pets: ["adventure", "map"],
  manor: ["assignments", "farming", "lab"], lab: ["biomancy", "magic", "market"], biomancy: ["lab", "bonds"], magic: ["lab", "workshop"], workshop: ["gear", "market"],
  farming: ["market", "caravans", "manor"], town: ["jobs", "market", "training"], jobs: ["town", "guild"], market: ["caravans", "gear", "farming"],
  tavern: ["town", "investments"], caravans: ["market", "map", "investments"], exchange: ["investments", "politics"], investments: ["exchange", "caravans", "farming"],
  map: ["adventure", "frontier", "quests"], adventure: ["map", "pets", "quests"], wilds: ["map", "adventure"], frontier: ["map", "quests"], quests: ["organizations", "map", "deeds"],
  politics: ["renown", "organizations", "family"], organizations: ["quests", "politics"], renown: ["politics", "deeds", "family"], deeds: ["renown", "quests"], log: ["politics", "map"],
};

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

export function PlayScreen({ state }: { state: AscensionState }) {
  const estate = state.estate;
  if (!estate) return null;
  const party = state.partyIds.map((id) => state.characters[id]).filter(Boolean) as Character[];
  const [view, setView] = useState<View>(estate.adventure ? "adventure" : "desk");
  const [openGroup, setOpenGroup] = useState<GroupId | null>(null);
  const [activeId, setActiveId] = useState(party[0]?.id);
  const [toast, setToast] = useState<string | null>(null);
  const [fade, setFade] = useState<string | null>(null);
  const [debugOpen, setDebugOpen] = useState(false);
  const [candidates, setCandidates] = useState<{ day: number; list: Character[] } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const active = party.find((c) => c.id === activeId) ?? party[0];

  // Autosave to the browser whenever the game changes.
  useEffect(() => {
    saveToBrowser(buildSaveFile(state.game, Object.values(state.characters), state.world, estate.day, { partyIds: state.partyIds, estate, mods: enabledModPacks() }));
  }, [state, estate]);

  const flash = (m: string) => { setToast(m); setTimeout(() => setToast(null), 2500); };
  const setEstate = (e: EstateState | string) => (typeof e === "string" ? flash(e) : gameStore.setState({ estate: e }));
  const [focusJob, setFocusJob] = useState<string | null>(null);
  const apply = (r: Result | string) => {
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.character.id]: r.character } });
    if (r.fade) setFade(r.message); else flash(r.message);
  };
  const [report, setReport] = useState<string[] | null>(null);
  const venture = (loc: Parameters<typeof runExpedition>[2]) => {
    if (estate.adventure) { setView("adventure"); return; }
    const next = startAdventure(estate, party, loc.id);
    if (typeof next === "string") return flash(next);
    gameStore.setState({ estate: next });
    setView("adventure");
  };
  const finishBattle = () => {
    const session = estate.adventure;
    const r = resolveBattle(estate, party);
    if (typeof r === "string") return flash(r);
    const record = session && !session.raid && !session.job && !session.caravan && (r.estate.adventure?.completed || !r.estate.adventure);
    if (session?.raid) { flash(r.estate.log[0]?.text ?? "The raid is over."); setView("manor"); }
    if (session?.job) { flash(r.estate.log.slice(0, 2).map((l) => l.text).reverse().join(" ")); setView("jobs"); }
    if (session?.caravan) { flash(r.estate.log[0]?.text ?? "The caravan is settled."); setView("caravans"); }
    gameStore.setState({ estate: r.estate, world: record && session ? recordOuting(state.world, session.siteId, estate.day, Boolean(r.estate.adventure?.completed)) : state.world, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } });
  };
  const returnHome = () => {
    const next = leaveAdventure(estate);
    if (typeof next === "string") return flash(next);
    setEstate(next); setView(travelFor(next).regionId === HOME_REGION ? "manor" : "adventure");
  };
  const recallHome = () => {
    const r = recallFromAdventure(estate, party);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } });
    flash(r.estate.log[0]?.text ?? "Recalled."); setView("manor");
  };
  const sleep = () => {
    if (estate.adventure) return flash("Return to the manor before sleeping.");
    const r = endDay(estate, party);
    const livingIds = new Set(r.party.map((c) => c.id));
    const characters = { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) };
    for (const c of party) {
      if (!livingIds.has(c.id)) characters[c.id] = { ...c, isPlayer: false, isCompanion: false, equipment: {} };
    }
    gameStore.setState({ estate: r.estate, characters, partyIds: r.party.map((c) => c.id) });
    setView("desk"); setOpenGroup(null);
    flash(`Day ${r.estate.day} begins.`);
  };
  const chooseEvent = (id: string) => {
    const r = resolveDailyEvent(estate, party, id);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } });
    flash(r.message);
  };
  const choosePeril = (id: string) => {
    const r = answerVoyageHazard(estate, party, id);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } });
    flash(r.message);
  };
  const exportSave = () => downloadSave(buildSaveFile(state.game, Object.values(state.characters), state.world, estate.day, { partyIds: state.partyIds, estate, mods: enabledModPacks() }));
  const importSave = async (f: File) => {
    try {
      const s = importFromJson(await f.text());
      if (!s.estate || !s.partyIds) throw new Error("bad");
      adoptModPacks(s.mods);
      gameStore.setState({ game: s.gameState, characters: Object.fromEntries(s.characters.map((c) => [c.id, c])), partyIds: s.partyIds, world: s.world, estate: s.estate, simDay: s.simDay });
      flash("Save loaded.");
    } catch { flash("That file isn't a valid save."); }
  };

  const en = (c: Character) => estate.energy[c.id] ?? 0;

  // --- Recruitment ---
  const todaysCandidates = candidates?.day === estate.day ? candidates.list : null;
  const openRecruit = () => {
    if (!todaysCandidates) setCandidates({ day: estate.day, list: [generateRecruit(), generateRecruit(), generateRecruit()] });
    setView("recruit");
  };
  const go = (next: View) => { setOpenGroup(null); if (next === "recruit") openRecruit(); else setView(next); };
  const shownGroup = openGroup ?? groupOf(view)?.id ?? null;
  const known = state.characters;
  const rerollCandidates = () => {
    if (estate.gold < 10) return flash("Not enough gold.");
    gameStore.setState({ estate: { ...estate, gold: estate.gold - 10 } });
    setCandidates({ day: estate.day, list: [generateRecruit(), generateRecruit(), generateRecruit()] });
  };
  const hire = (c: Character) => {
    const r = hireRecruit(estate, c, party.length);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [c.id]: c }, partyIds: [...state.partyIds, c.id] });
    setCandidates(todaysCandidates ? { day: estate.day, list: todaysCandidates.filter((x) => x.id !== c.id) } : null);
    flash(`${c.name} joined the household.`);
  };

  // --- Arcanum & Workshop ---
  const study = (tomeId: string) => {
    if (!active) return;
    const r = learnSpell(estate, active, tomeId);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.character.id]: r.character } });
    flash(r.message);
  };
  const cast = (spellId: string, targetId: string) => {
    if (!active) return;
    const target = party.find((c) => c.id === targetId) ?? active;
    const r = castSpell(estate, active, target, spellId);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.caster.id]: r.caster, [r.target.id]: r.target } });
    flash(r.message);
  };
  const doEnchant = (itemId: string, enchantId: string) => {
    if (!active) return;
    const r = enchantItem(estate, active, itemId, enchantId);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate });
    flash(r.message);
  };
  const shapeFollower = (f: Parameters<typeof createFollower>[2]) => {
    if (!active) return;
    const r = createFollower(estate, active, f, party.length);
    if (typeof r === "string") return flash(r);
    gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.character.id]: r.character }, partyIds: [...state.partyIds, r.character.id] });
    flash(r.message);
  };

  // --- Debug drawer (testing aids) ---
  const debug = {
    gold: (n: number) => { gameStore.setState({ estate: { ...estate, gold: Math.max(0, estate.gold + n) } }); flash(`Gold ${n >= 0 ? "+" : ""}${n}.`); },
    rest: () => {
      const energy = Object.fromEntries(party.map((c) => [c.id, MAX_ENERGY]));
      const chars = Object.fromEntries(party.map((c) => [c.id, { ...c, psyche: { ...c.psyche, stress: 0 } }]));
      gameStore.setState({ estate: { ...estate, energy }, characters: { ...state.characters, ...chars } });
      flash("Party rested: full energy, no stress.");
    },
    heal: () => {
      const chars = Object.fromEntries(party.map((c) => [c.id, { ...c, statusEffects: [] }]));
      gameStore.setState({ characters: { ...state.characters, ...chars } });
      flash("All status effects cleared.");
    },
    xp: () => {
      if (!active) return;
      const c = gainClassXp(active, 100);
      gameStore.setState({ characters: { ...state.characters, [c.id]: c } });
      flash(`+100 xp to ${c.name}'s classes.`);
    },
    maxLab: () => {
      const max = Number(registries.get("rooms", "laboratory")?.["maxLevel"] ?? 4);
      gameStore.setState({ estate: { ...estate, rooms: { ...estate.rooms, laboratory: max } } });
      flash(`Laboratory set to level ${max}.`);
    },
    supplies: () => {
      const inv = { ...estate.inventory };
      for (const [id, n] of [
        ["bread-loaf", 5], ["glowcap", 5], ["biomantic-catalyst", 3], ["wild-herbs", 5],
        ["mandrake-root", 5], ["void-salt", 5], ["dragon-blood", 3], ["silver-dust", 5],
        ["soul-shard", 3], ["clockwork-parts", 5], ["living-clay", 3], ["elemental-core", 2],
        ["rat-pelt", 10],
        ["tome-fireball", 1], ["tome-mend-wounds", 1], ["tome-haste", 1],
      ] as const) inv[id] = (inv[id] ?? 0) + n;
      gameStore.setState({ estate: { ...estate, inventory: inv } });
      flash("Supplies added to inventory.");
    },
  };

  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <main className="flex-1 px-4 py-6 lg:px-8">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-muted-foreground">Day {estate.day}</p>
            <h1 className="text-3xl font-bold text-foreground">{VIEWS.find((v) => v.id === view)?.label}</h1>
            {groupOf(view) && <p className="mt-1 text-sm text-muted-foreground">{groupOf(view)?.label}</p>}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" disabled={Boolean(estate.adventure)} onClick={() => setDebugOpen((o) => !o)}>Debug</Button>
            <Button variant="secondary" disabled={Boolean(estate.adventure)} onClick={sleep}>{travelFor(estate).voyage ? "Continue passage until morning" : "Sleep until morning"}</Button>
          </div>
        </header>
        <nav aria-label="Game sections" className="mt-5">
          <div className="flex flex-wrap gap-2">
            <Button variant={view === "desk" ? "default" : "secondary"} type="button" disabled={Boolean(estate.adventure)} onClick={() => go("desk")} aria-current={view === "desk" ? "page" : undefined}>Morning Desk</Button>
            {GROUPS.map((g) => (
              <Button key={g.id} type="button" variant={shownGroup === g.id ? "default" : "secondary"} aria-expanded={shownGroup === g.id} aria-controls="section-screens"
                onClick={() => setOpenGroup(shownGroup === g.id && view === "desk" ? null : g.id)}>
                {g.label}
              </Button>
            ))}
          </div>
          {shownGroup && (
            <div id="section-screens" role="group" aria-label={`${GROUPS.find((g) => g.id === shownGroup)?.label} screens`} className="mt-3 flex flex-wrap gap-2 border-l-2 border-primary/50 pl-3">
              {GROUPS.find((g) => g.id === shownGroup)?.views.map((v) => (
                <Button key={v.id} size="sm" variant={view === v.id ? "default" : "outline"} type="button" disabled={Boolean(estate.adventure) && v.id !== "adventure"} onClick={() => go(v.id)}
                  aria-current={view === v.id ? "page" : undefined}>
                  {v.label}
                </Button>
              ))}
            </div>
          )}
        </nav>

        {view === "mods" && <div className="mt-6"><ModManager onChanged={() => gameStore.setState({ estate })} /></div>}
        <DeedNotice estate={estate} party={party} open={() => setView("deeds")} />
        {view === "deeds" && <Deeds estate={estate} party={party} />}
        {!estate.adventure && estate.defense?.pending && <section className="mt-4 rounded-md border border-destructive bg-card p-4" aria-live="polite">
          <h2 className="text-lg text-primary">Raiders at the gates!</h2>
          <p className="mt-1 text-sm text-muted-foreground">A {estate.defense.pending.who} ({estate.defense.pending.foes.length} foes) threatens the manor. Fight them turn by turn, or let the household hold the walls on its own. If you sleep, the household meets them alone.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={() => { const next = startRaidBattle(estate, party); if (typeof next === "string") return flash(next); setEstate(next); setView("adventure"); }}>Defend in battle</Button>
            <Button variant="secondary" onClick={() => { const r = resolveRaid(estate, party); gameStore.setState({ estate: r.estate, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } }); flash(r.estate.log[0]?.text ?? "Raid resolved."); }}>Let the household hold</Button>
          </div>
        </section>}
        {!estate.adventure && <VoyageHazard estate={estate} onChoose={choosePeril} />}
        {!estate.adventure && <DailyEvent estate={estate} onChoose={chooseEvent} />}
        {!estate.adventure && view !== "tavern" && <TavernNotice estate={estate} open={() => setView("tavern")} />}
        {estate.adventure && view !== "adventure" && <Button className="mt-4" variant="outline" onClick={() => setView("adventure")}>Return to {estate.adventure.raid ? "the manor defence" : estate.adventure.caravan ? "the caravan ambush" : estate.adventure.job ? "the town job" : registries.get("adventures", estate.adventure.siteId)?.name}</Button>}
        {view === "adventure" && <Adventure estate={estate} party={party} update={setEstate} start={venture} resolve={finishBattle} leave={returnHome} recall={recallHome} openService={setView} />}
        {view === "desk" && !estate.adventure && (
          <MorningDesk estate={estate} party={party} open={(v) => { const next = VIEWS.find((x) => x.id === v); if (next) go(next.id); }}>
            <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4 text-sm text-muted-foreground">
              <span>Take the roster away to study:</span><HouseholdExport estate={estate} party={party} known={known} />
            </div>
          </MorningDesk>
        )}
        {(view === "bonds" || view === "family" || view === "assignments") && (
          <div className="mt-4 flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
            <HouseholdExport estate={estate} party={party} known={known} /><span>{party.length} household member{party.length === 1 ? "" : "s"}, one row each.</span>
          </div>
        )}
        {view === "pets" && <PetSanctuary estate={estate} update={setEstate} />}
        {view === "quests" && <QuestJournal estate={estate} update={setEstate} />}
        {view === "exchange" && <StockExchange estate={estate} update={setEstate} />}
        {view === "investments" && <Investments estate={estate} update={setEstate} openExchange={() => setView("exchange")} />}
        {view === "farming" && <Farming estate={estate} update={setEstate} />}
        {view === "renown" && <RenownView estate={estate} update={setEstate} />}
        {view === "organizations" && <Organizations estate={estate} openQuests={() => setView("quests")} />}
        {view === "politics" && <Politics estate={estate} update={setEstate} />}
        {view === "tavern" && active && <TavernBackRoom estate={estate} active={active} update={setEstate} />}
        {view === "market" && <MarketExports estate={estate} />}
        {view === "frontier" && <Frontier estate={estate} party={party} update={setEstate} start={venture} hire={(npc) => {
          const r = hireFrontierNpc(estate, npc, party.length);
          if (typeof r === "string") return flash(r);
          gameStore.setState({ estate: r.estate, characters: { ...state.characters, [npc.id]: npc }, partyIds: [...state.partyIds, npc.id] });
          flash(`${npc.name} joined the household.`);
        }} />}

        {RELATED[view] && !estate.adventure && (
          <nav aria-label="Related screens" className="mt-4 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Related:</span>
            {RELATED[view]?.map((id) => <Button key={id} variant="ghost" size="sm" onClick={() => go(id)}>{VIEWS.find((v) => v.id === id)?.label}</Button>)}
          </nav>
        )}
        {["tavern", "jobs", "market", "training", "guild", "recruit"].includes(view) && <div className="mt-4"><Button variant="outline" size="sm" onClick={() => setView("town")}>Return to town map</Button></div>}

        {view !== "desk" && view !== "frontier" && view !== "adventure" && view !== "pets" && view !== "assignments" && view !== "manor" && view !== "map" && view !== "town" && view !== "log" && view !== "wilds" && view !== "recruit" && view !== "mods" && (
          <div className="mt-5 flex flex-wrap items-center gap-2 text-sm">
            <span className="text-muted-foreground">Acting:</span>
            {party.map((c) => (
              <button key={c.id} type="button" onClick={() => setActiveId(c.id)}
                className={`rounded-full border px-3 py-1 ${c.id === active?.id ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>
                {c.name} · {en(c)} energy
              </button>
            ))}
          </div>
        )}

        {view === "map" && <RegionMap party={party} estate={estate} world={state.world} venture={venture} openView={setView} update={setEstate} updateCharacter={(c) => { gameStore.setState({ characters: { ...state.characters, [c.id]: c } }); flash(`Anchor bound for ${c.name}.`); }} />}
        {view === "town" && <TownMap party={party} estate={estate} venture={venture} openView={(next) => next === "recruit" ? openRecruit() : setView(next)} />}
        {view === "assignments" && <Assignments estate={estate} party={party} update={setEstate} />}
        {view === "magic" && active && <Magic estate={estate} party={party} active={active} onLearn={study} onCast={cast} />}
        {view === "workshop" && active && <Workshop estate={estate} party={party} active={active} onEnchant={doEnchant} onCreate={shapeFollower} onForge={(id, bonus) => apply(forgeEquipment(estate, active, id, bonus))} />}
        {view === "caravans" && active && <Caravans estate={estate} active={active} update={setEstate} defend={(orderId) => { const next = startCaravanBattle(estate, party, orderId); if (typeof next === "string") return flash(next); setEstate(next); setView("adventure"); }} />}
        {view === "bonds" && active && <HouseholdBonds estate={estate} party={party} active={active} flash={flash} apply={(r) => gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.a.id]: r.a, [r.b.id]: r.b } })} />}
        {(view === "market" || view === "log") && <MarketCondition estate={estate} />}
        {view === "log" && <RegionalNews estate={estate} />}
        {(view === "manor" || view === "bonds") && !estate.adventure && <HomeChatter estate={estate} party={party} update={setEstate} />}

        <section className="mt-5 grid gap-4 md:grid-cols-2">
          {view === "manor" && registries.all("rooms").map((r) => {
            const lvl = estate.rooms[r.id] ?? 0;
            const maxed = lvl >= Number(r["maxLevel"]);
            return (
              <Card key={r.id} title={`${r.name}${lvl ? ` · Lv ${lvl}` : " · not built"}`} sub={r.description}>
                <p className="text-xs text-muted-foreground">{String(r["effect"])} · upkeep {String(r["upkeep"])}g/level</p>
                <button type="button" className={`${btn} mt-3`} disabled={maxed} onClick={() => setEstate(upgradeRoom(estate, r.id))}>
                  {maxed ? "Fully upgraded" : `${lvl ? "Upgrade" : "Build"} · ${upgradeCost(r, lvl)}g`}
                </button>
              </Card>
            );
          })}

          {view === "lab" && active && (
            <>
              <Card title="Satchel" sub={`Drink or apply potions on ${active.name}.`}>
                {Object.keys(estate.inventory).filter((id) => registries.get("items", id)?.["use"]).length === 0 && <p className="text-sm text-muted-foreground">No usable potions.</p>}
                <ul className="space-y-2">
                  {Object.entries(estate.inventory).filter(([id]) => registries.get("items", id)?.["use"]).map(([id, n]) => (
                    <li key={id} className="flex items-center justify-between gap-2 text-sm">
                      <ItemDetails id={id} estate={estate} quantity={n} />
                      <button type="button" className={btn} onClick={() => apply(useItem(estate, active, id))}>Use</button>
                    </li>
                  ))}
                </ul>
              </Card>
              {registries.all("recipes").map((r) => {
                const locked = (estate.rooms["laboratory"] ?? 0) < Number(r["labLevel"]);
                const missing = missingFor(estate, r);
                const ing = Object.entries(r["ingredients"] as Record<string, number>).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id} (have ${estate.inventory[id] ?? 0})`).join(", ");
                return (
                  <Card key={r.id} title={r.name} sub={r.description}>
                    <p className="text-xs text-muted-foreground">{ing} · {String(r["energy"])} energy · {brewChance(active, r)}% success (intellect)</p>
                    <button type="button" className={`${btn} mt-3`} disabled={locked || missing.length > 0 || en(active) < Number(r["energy"])} onClick={() => apply(brew(estate, active, r))}>
                      {locked ? `Needs laboratory Lv ${String(r["labLevel"])}` : `Brew with ${active.name}`}
                    </button>
                    <div className="mt-2"><OptionalChallenge title="Alchemy focus" reward="Up to +25% brewing chance, capped at 99%" disabled={locked || missing.length > 0 || en(active) < Number(r["energy"])} onDone={(bonus) => apply(brew(estate, active, r, Math.random, bonus))} /></div>
                  </Card>
                );
              })}
            </>
          )}

          {view === "family" && active && <FamilyView state={state} estate={estate} party={party} active={active} flash={flash} />}

          {view === "biomancy" && active && (
            <>
              <Card title={`Subject: ${active.name}`} sub="Rewrite the raw stuff of a person. Deeper workings need a finer laboratory.">
                <p className="text-xs text-muted-foreground">
                  Age {active.age} / {active.maxLifespan >= 9999 ? "ageless" : `may live to ${active.maxLifespan}`} · {active.gender} · {registries.get("races", active.species)?.name}
                </p>
                {active.grafts.length > 0 && (
                  <p className="mt-1 text-xs text-primary">Grafts: {active.grafts.map((g) => g.traitId.replace(/-/g, " ")).join(", ")}</p>
                )}
              </Card>
              {registries.all("biomancy").map((b) => {
                const locked = (estate.rooms["laboratory"] ?? 0) < Number(b["labLevel"]);
                const missing = biomancyMissing(estate, b);
                const reqs = Object.entries(b["reagents"] as Record<string, number>).map(([id, n]) => `${n}× ${registries.get("items", id)?.name ?? id} (have ${estate.inventory[id] ?? 0})`).join(", ");
                const op = b["op"] as { type: string };
                return (
                  <Card key={b.id} title={b.name} sub={b.description}>
                    <p className="text-xs text-muted-foreground">{reqs} · {String(b["energy"])} energy</p>
                    {op.type === "identity" && !locked ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {["male", "female", "other"].map((g) => (
                          <button key={g} type="button" className={btn}
                            disabled={missing.length > 0 || en(active) < Number(b["energy"]) || active.gender === g}
                            onClick={() => apply(performBiomancy(estate, active, b, { gender: g }))}>
                            Become {g}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <button type="button" className={`${btn} mt-3`} disabled={locked || missing.length > 0 || en(active) < Number(b["energy"])}
                        onClick={() => apply(performBiomancy(estate, active, b))}>
                        {locked ? `Needs laboratory Lv ${String(b["labLevel"])}` : `Perform on ${active.name}`}
                      </button>
                    )}
                  </Card>
                );
              })}
            </>
          )}

          {view === "jobs" && active && (
            <Card title="Artifacts of legend" sub="Unique relics turn up rarely after hard-won fights. Bosses, deeper progress and certain town brawls each hide different ones.">
              <p className="text-xs text-muted-foreground">Found {(estate.artifactsFound ?? []).length} of {allArtifacts().length}{(estate.artifactsFound ?? []).length ? ": " + (estate.artifactsFound ?? []).map((id) => registries.get("items", id)?.name).join(", ") : ""}</p>
            </Card>
          )}
          {view === "jobs" && active && registries.all("jobs").map((j) => (
            <Card key={j.id} title={j.name} sub={j.description}>
              <p className="text-xs text-muted-foreground">
                Uses {String(j["ability"])} · pays {String(j["payMin"])}–{String(j["payMax"])}g · {String(j["energy"])} energy · {jobChance(active, j)}% success
              </p>
              <button type="button" className={`${btn} mt-3`} disabled={Boolean(jobBlocked(estate, active, j))} onClick={() => apply(doJob(estate, active, j))}>
                Send {active.name}
              </button>
              <button type="button" className={`${btn} mt-3 ml-2`} disabled={Boolean(jobBlocked(estate, active, j))} onClick={() => setFocusJob(j.id)}>
                Do it by hand (mini-game)
              </button>
              {focusJob === j.id && (
                <FocusGame ability={String(j["ability"])} base={jobChance(active, j)}
                  onCancel={() => setFocusJob(null)}
                  onDone={(bonus) => { setFocusJob(null); apply(doJob(estate, active, j, bonus)); }} />
              )}
              {Boolean(j["battle"]) && (
                <button type="button" className={`${btn} mt-3 ml-2`} disabled={Boolean(jobBlocked(estate, active, j)) || Boolean(estate.adventure)} onClick={() => { const next = startJobBattle(estate, active, j.id); if (typeof next === "string") return flash(next); setEstate(next); setView("adventure"); }}>
                  Fight it out (turn-based, better pay)
                </button>
              )}
            </Card>
          ))}

          {view === "wilds" && registries.all("locations").map((l) => (
            <Card key={l.id} title={`${l.name} · ${riskLabel(party, l)}`} sub={l.description}>
              <p className="text-xs text-muted-foreground">
                Whole party goes · {String(l["energy"])} energy each · {String(l["goldMin"])}–{String(l["goldMax"])}g · foes: {(l["enemies"] as string[]).map((id) => registries.get("enemies", id)?.name).join(", ")}
              </p>
              <button type="button" className={`${btn} mt-3`} onClick={() => venture(l)}>Set out</button>
            </Card>
          ))}

          {view === "market" && (
            <>
              <Card title="Merchant stalls" sub="Buy goods and supplies.">
                <ul className="space-y-2">
                  {registries.all("items").filter((i) => i["sold"]).map((i) => (
                    <li key={i.id} className="flex items-start justify-between gap-3 border-b border-border py-2 text-sm last:border-0">
                      <ItemDetails id={i.id} estate={estate} />
                      <div className="flex shrink-0 flex-col items-end gap-2">
                        <Button variant="secondary" size="sm" disabled={estate.gold < buyPrice(estate, i.id)} onClick={() => setEstate(buy(estate, i.id))} aria-label={`Buy ${i.name} for ${buyPrice(estate, i.id)} gold`}>{buyPrice(estate, i.id)}g</Button>
                        <OptionalChallenge title="Haggle" ability="charisma" reward="Up to 10% off this purchase; rounded down, minimum price 1g" disabled={estate.gold < buyPrice(estate, i.id)} onDone={(bonus) => setEstate(buy(estate, i.id, bonus))} />
                      </div>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Sell your goods" sub={`Traders pay half today's price, rounded down; minimum 1g. Packs: ${itemsCarried(estate)} / ${packCapacity(estate)} carried.${overloaded(estate) ? " Overfull: you can't set out on journeys." : ""}`}>
                {Object.keys(estate.inventory).length === 0 && <p className="text-sm text-muted-foreground">Your packs are empty.</p>}
                <ul className="space-y-2">
                  {Object.entries(estate.inventory).map(([id, n]) => (
                    <li key={id} className="flex items-start justify-between gap-3 border-b border-border py-2 text-sm last:border-0">
                      <ItemDetails id={id} estate={estate} quantity={n} />
                      <Button className="shrink-0" variant="secondary" size="sm" onClick={() => setEstate(sell(estate, id))} aria-label={`Sell ${registries.get("items", id)?.name ?? id} for ${sellPrice(id, estate)} gold`}>Sell {sellPrice(id, estate)}g</Button>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Slaver's block" sub={`Captives held: ${(estate.prisoners ?? []).length} / ${prisonCapacity(estate)}. Build kennels to hold more.`}>
                {(estate.prisoners ?? []).length === 0 && <p className="text-sm text-muted-foreground">No captives. Defeat foes on expeditions to take some alive.</p>}
                <ul className="space-y-2">
                  {(estate.prisoners ?? []).map((p) => (
                    <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                      <span>{p.name} <span className="text-xs text-muted-foreground">· taken day {p.capturedDay}</span></span>
                      <button type="button" className={btn} onClick={() => setEstate(sellPrisoner(estate, p.id))}>Sell {p.value}g</button>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}

          {view === "guild" && active && (
            <>
              <Card title={`${active.name}'s classes`} sub={`Classes grow from jobs and training. Level ${MASTERY_LEVEL} means mastery.`}>
                <ul className="space-y-2 text-sm">
                  {Object.entries(active.classes).map(([id, p]) => (
                    <li key={id} className="flex items-center justify-between gap-2">
                      <span>{registries.get("classes", id)?.name ?? id}</span>
                      <span className="flex items-center gap-2">
                        <span className="text-muted-foreground">{p.mastered ? "Mastered" : `Lv ${p.level} · ${p.xp ?? 0}/${XP_PER_LEVEL} xp`}</span>
                        {!p.mastered && (
                          <button type="button" className={btn} title="Testing aid: grants free experience"
                            onClick={() => {
                              const c = gainClassXp(active, 25);
                              gameStore.setState({ characters: { ...state.characters, [c.id]: c } });
                              flash(`+25 xp to ${registries.get("classes", id)?.name ?? id}.`);
                            }}>+25 xp</button>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </Card>
              <Card title="Prestige classes" sub="Unlocked by mastering the classes they build on.">
                {availablePrestige(active).length === 0 && <p className="text-sm text-muted-foreground">None available yet.</p>}
                <ul className="space-y-2">
                  {availablePrestige(active).map((k) => (
                    <li key={k.id} className="flex items-center justify-between gap-2 text-sm">
                      <span title={k.description}>{k.name}</span>
                      <button type="button" className={btn} onClick={() => {
                        const r = takePrestige(active, k.id);
                        if (typeof r === "string") return flash(r);
                        gameStore.setState({ characters: { ...state.characters, [r.id]: r } }); flash(`${r.name} became a ${k.name}.`);
                      }}>Take up</button>
                    </li>
                  ))}
                </ul>
              </Card>
            </>
          )}

          {view === "gear" && active && (() => {
            const b = gearBonus(active, estate);
            const doGear = (r: EquipResult | string, m: string) => {
              if (typeof r === "string") return flash(r);
              gameStore.setState({ estate: r.estate, characters: { ...state.characters, [r.character.id]: r.character } }); flash(m);
            };
            return (
              <>
                <Card title={`${active.name}'s gear`} sub={`Attack +${b.attack} · Defense +${b.defense} · Health +${b.hp}`}>
                  <ul className="space-y-3 text-sm">
                    {slotsFor(active).map((slot) => {
                      const worn = active.equipment?.[slot];
                      const options = Object.keys(estate.inventory).filter((id) => { const g = gearOf(id); return g && fits(slot, g); });
                      return (
                        <li key={slot} className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0 flex-1"><p className="text-muted-foreground">{SLOT_LABELS[slot]}{!worn && ": empty"}</p>{worn && <ItemDetails id={worn} estate={estate} />}</div>
                          <span className="flex flex-wrap gap-2">
                            {options.map((id) => (
                              <button key={id} type="button" className={btn} title={registries.get("items", id)?.["description"] as string}
                                onClick={() => doGear(equip(estate, active, slot, id), `${active.name} equips ${registries.get("items", id)?.name}.`)}>
                                Wear {registries.get("items", id)?.name}
                              </button>
                            ))}
                            {worn && <button type="button" className={btn} onClick={() => doGear(unequip(estate, active, slot), "Returned to the packs.")}>Remove</button>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </Card>
                <Card title="How gear works" sub="Attack helps you hit and wound, defense helps you dodge, health keeps you standing. Extra Arms grafts add a second pair of hand slots. Buy gear at the Market." >{null}</Card>
              </>
            );
          })()}

          {view === "training" && active && ABILITY_KEYS.map((k) => (
            <Card key={k} title={`${k.charAt(0).toUpperCase()}${k.slice(1)} · ${active.abilities[k]}`} sub={`Drill with the town's tutors. Costs ${TRAIN_ENERGY} energy.`}>
              <button type="button" className={btn} disabled={estate.gold < trainCost(active.abilities[k]) || en(active) < TRAIN_ENERGY}
                onClick={() => apply(train(estate, active, k))}>
                Train · {trainCost(active.abilities[k])}g
              </button>
              <div className="mt-2"><OptionalChallenge title="Training drill" ability={k} reward="Up to +5 class XP; same training cost" disabled={estate.gold < trainCost(active.abilities[k]) || en(active) < TRAIN_ENERGY || active.abilities[k] >= 20} onDone={(bonus) => apply(train(estate, active, k, bonus))} /></div>
            </Card>
          ))}
        </section>

        {view === "recruit" && (
          <div className="mt-5">
            <Card title="The hiring square" sub={`Beds: ${party.length} / ${partyCapacity(estate)}. Build or upgrade the guest room to house more people. New faces each morning.`}>
              <button type="button" className={btn} disabled={estate.gold < 10} onClick={rerollCandidates}>Ask around for others · 10g</button>
            </Card>
            <div className="mt-4 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {(todaysCandidates ?? []).map((c) => (
                <Card key={c.id} title={c.name} sub={`${registries.get("races", c.species)?.name} · ${Object.keys(c.classes).map((k) => registries.get("classes", k)?.name).join(", ")} · age ${c.age}`}>
                  <div className="flex gap-3">
                    <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-24 w-20 shrink-0 rounded border border-primary/40" />
                    <div className="text-xs text-muted-foreground">
                      <p>{ABILITY_KEYS.map((k) => `${k.slice(0, 3)} ${c.abilities[k]}`).join(" · ")}</p>
                      <p className="mt-1">Loyalty {c.psyche.loyalty} · Obedience {c.psyche.obedience}</p>
                      <p className="mt-1 italic">{c.biography}</p>
                    </div>
                  </div>
                  <button type="button" className={`${btn} mt-3`} disabled={estate.gold < recruitCost(c) || party.length >= partyCapacity(estate)} onClick={() => hire(c)}>
                    Hire · {recruitCost(c)}g
                  </button>
                </Card>
              ))}
              {(todaysCandidates ?? []).length === 0 && <p className="text-sm text-muted-foreground">No one else is looking for work today. Sleep until morning or ask around.</p>}
            </div>
          </div>
        )}

        {view === "log" && (
          <ul className="mt-5 space-y-2 text-sm">
            {estate.log.map((l, i) => (
              <li key={i} className="rounded border border-border bg-card/50 px-3 py-2">
                <span className="mr-2 text-xs text-muted-foreground">Day {l.day}</span>
                <span className="text-foreground">{l.fade ? `${l.text} (the evening passes discreetly)` : l.text}</span>
              </li>
            ))}
          </ul>
        )}
      </main>

      {/* Persistent right-hand sidebar (Spec §2) */}
      <aside className="w-full border-t border-border bg-card/60 p-5 lg:w-80 lg:border-l lg:border-t-0">
        <div className="flex items-baseline justify-between">
          <p className="text-2xl font-bold text-primary">{estate.gold}g</p>
          <p className="text-xs text-muted-foreground">+{dailyIncome(estate)} / −{dailyUpkeep(estate)} per day</p>
        </div>
        <div className="mt-5 space-y-4">
          {party.map((c) => (
            <div key={c.id} className="flex gap-3">
              <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-20 w-16 shrink-0 rounded border border-primary/40" />
              <div className="min-w-0 flex-1 text-xs">
                <p className="truncate text-sm text-foreground">{c.name}</p>
                <p className="truncate text-muted-foreground">{registries.get("races", c.species)?.name} · {Object.keys(c.classes).map((k) => registries.get("classes", k)?.name).join(", ")}</p>
                <Bar label="Energy" value={en(c)} max={MAX_ENERGY} />
                <Bar label="Stress" value={c.psyche.stress} max={100} />
                <p className="mt-1 text-muted-foreground">{ABILITY_KEYS.map((k) => `${k.slice(0, 3)} ${c.abilities[k]}`).join(" · ")}</p>
                {c.statusEffects.length > 0 && <p className="text-destructive">{c.statusEffects.map((s) => s.name).join(", ")}</p>}
              </div>
            </div>
          ))}
        </div>
        <div className="mt-6 flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={exportSave}>Export save</button>
          <button type="button" className={btn} onClick={() => fileRef.current?.click()}>Import save</button>
          <HouseholdExport estate={estate} party={party} known={known} />
          <button type="button" className={btn} onClick={() => { if (confirm("Abandon this game and start over?")) { clearBrowserSave(); gameStore.reset(); } }}>Start over</button>
          <input ref={fileRef} type="file" accept="application/json" className="hidden" onChange={(e) => { const f = e.target.files?.[0]; if (f) importSave(f); e.target.value = ""; }} />
        </div>
        <p className="mt-2 text-xs text-muted-foreground">Progress saves automatically in this browser.</p>
      </aside>

      {debugOpen && (
        <div className="fixed right-0 top-0 z-40 h-full w-72 overflow-y-auto border-l border-primary bg-card p-4 shadow-xl">
          <div className="flex items-center justify-between">
            <h2 className="text-lg text-primary">Debug</h2>
            <button type="button" className={btn} onClick={() => setDebugOpen(false)}>Close</button>
          </div>
          <p className="mt-1 text-xs text-muted-foreground">Testing aids — not part of the real game.</p>
          <div className="mt-4 space-y-2 text-sm">
            <p className="text-xs uppercase tracking-widest text-muted-foreground">Economy</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={() => debug.gold(1000)}>+1,000g</button>
              <button type="button" className={btn} onClick={() => debug.gold(10000)}>+10,000g</button>
              <button type="button" className={btn} onClick={() => { gameStore.setState({ estate: { ...estate, gold: 0 } }); flash("Gold reset to 0."); }}>Reset gold</button>
            </div>
            <p className="pt-2 text-xs uppercase tracking-widest text-muted-foreground">Party</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={debug.rest}>Full rest (energy + stress)</button>
              <button type="button" className={btn} onClick={debug.heal}>Clear status effects</button>
              <button type="button" className={btn} onClick={debug.xp}>+100 xp (active character)</button>
            </div>
            <p className="pt-2 text-xs uppercase tracking-widest text-muted-foreground">Estate</p>
            <div className="flex flex-wrap gap-2">
              <button type="button" className={btn} onClick={debug.maxLab}>Max laboratory</button>
              <button type="button" className={btn} onClick={debug.supplies}>Give supplies</button>
            </div>
            <label className="flex items-center gap-2 pt-1 text-sm text-foreground">
              <input type="checkbox" checked={Boolean(estate.defense?.perfect)} onChange={(ev) => { setEstate({ ...estate, defense: { ...estate.defense, perfect: ev.target.checked } }); flash(ev.target.checked ? "Perfect manor defence on." : "Perfect manor defence off."); }} />
              Perfect manor defence
            </label>
            <button type="button" className={btn} onClick={() => { const r = resolveRaid(estate, party); gameStore.setState({ estate: r.estate, characters: { ...state.characters, ...Object.fromEntries(r.party.map((c) => [c.id, c])) } }); flash(r.estate.log[0]?.text ?? "Raid resolved."); }}>Trigger raid now</button>
            <button type="button" className={btn} disabled={Boolean(estate.defense?.pending)} onClick={() => { const power = raidPower(estate.day, Math.random()); setEstate({ ...estate, defense: { ...estate.defense, pending: { who: "bandit gang", power, day: estate.day, foes: raidFoes("bandit gang", power) } } }); flash("Raiders gather at the gates."); }}>Raiders at the gates</button>
            <p className="pt-2 text-xs uppercase tracking-widest text-muted-foreground">Morning events</p>
            <label className="block text-xs text-muted-foreground" htmlFor="debug-region">Regional condition</label>
            <select id="debug-region" className="w-full rounded border border-border bg-background p-2 text-foreground" value={estate.regional?.conditionId ?? ""} onChange={(e) => setEstate(setRegionalCondition(estate, e.target.value))}>
              <option value="">Steady trade</option>
              {registries.all("worldEvents").map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <Button variant="outline" size="sm" onClick={() => setEstate(drawDailyEvent(estate))}>Draw a visitor</Button>
            <Button variant="outline" size="sm" disabled={!estate.travel?.voyage || Boolean(estate.travel.voyage.hazard)} onClick={() => {
              const travel = estate.travel, voyage = travel?.voyage;
              const kind = voyage ? String(registries.get("passages", voyage.passageId)?.["kind"] ?? "ship") : "ship";
              const picks = [0, Math.random(), 0];
              const hazard = voyage ? rollVoyageHazard(kind, estate.day, 1, () => picks.shift() ?? 0) : undefined;
              if (!travel || !voyage || !hazard) return flash("Board a passage first.");
              setEstate({ ...estate, travel: { ...travel, voyage: { ...voyage, hazard: { ...hazard, day: estate.day } } } });
            }}>Meet a voyage peril</Button>
            <label className="block text-xs text-muted-foreground" htmlFor="debug-event">Choose visitor</label>
            <select id="debug-event" className="w-full rounded border border-border bg-background p-2 text-foreground" value={estate.pendingEvent?.id ?? ""} onChange={(e) => {
              const id = e.target.value;
              if (id) setEstate({ ...estate, pendingEvent: { id, day: estate.day }, lastEventId: id });
            }}>
              <option value="">Select an event</option>
              {householdEvents().map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
          </div>
        </div>
      )}
      {toast && <div className="fixed bottom-4 left-1/2 -translate-x-1/2 rounded-md border border-primary bg-card px-4 py-2 text-sm text-foreground shadow-lg">{toast}</div>}
      {report && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-background/90 p-4">
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-lg border border-primary bg-card p-5">
            <h2 className="text-xl text-primary">Expedition report</h2>
            <ul className="mt-3 space-y-1.5 text-sm text-foreground">{report.map((l, i) => <li key={i}>{l}</li>)}</ul>
            <button type="button" className={`${btn} mt-4`} onClick={() => setReport(null)}>Return to the manor</button>
          </div>
        </div>
      )}
      {fade && (
        <button type="button" onClick={() => setFade(null)} className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-background px-6 text-center">
          <p className="text-sm uppercase tracking-[0.35em] text-muted-foreground">The evening passes…</p>
          <p className="mt-4 max-w-md text-foreground">{fade}</p>
          <p className="mt-8 text-xs text-muted-foreground">Click to continue</p>
        </button>
      )}
    </div>
  );
}

function Bar({ label, value, max }: { label: string; value: number; max: number }) {
  return (
    <div className="mt-1">
      <div className="flex justify-between text-muted-foreground"><span>{label}</span><span>{value}</span></div>
      <div className="h-1.5 rounded bg-secondary"><div className="h-full rounded bg-primary" style={{ width: `${(value / max) * 100}%` }} /></div>
    </div>
  );
}
