/**
 * Wilderness expeditions (Spec §5): auto-resolved skirmishes with morale breaks,
 * escape blocking and prisoner capture. Prisoners can be sold at the market.
 */
import { registries, type RegistryEntry } from "../registries/registry";
import type { Character } from "./entities";
import { DEFAULT_BREAK_THRESHOLD, useRecallNexus } from "./combat";
import type { EstateState } from "./estate";
import { gearBonus } from "./equipment";
import { attackSpellPower } from "./magic";
import { weatherDanger } from "./weather";

export interface Prisoner { id: string; enemyId: string; name: string; species?: string | undefined; value: number; capturedDay: number }

const roll = (n: number) => Math.floor(Math.random() * n) + 1;
const mod = (s: number) => Math.floor((s - 10) / 2);
const clamp = (n: number) => Math.max(0, Math.min(100, n));

/** Rough party strength used for the risk label in the UI. */
export const partyPower = (party: Character[], e?: EstateState) =>
  party.reduce((s, c) => s + 4 + gearBonus(c, e).attack + gearBonus(c, e).defense + mod(c.abilities.might) + mod(c.abilities.agility) + Math.max(0, mod(c.abilities.intellect)) + Math.floor(attackSpellPower(c) / 3), 0);

export function riskLabel(party: Character[], loc: RegistryEntry, e?: EstateState): string {
  const ratio = partyPower(party, e) / ((Number(loc["danger"]) + weatherDanger(e)) * 5);
  return ratio > 1.6 ? "Easy" : ratio > 1.1 ? "Fair" : ratio > 0.7 ? "Risky" : "Deadly";
}

export interface ExpeditionResult { estate: EstateState; party: Character[]; report: string[]; victory: boolean }

export function runExpedition(e: EstateState, party: Character[], loc: RegistryEntry): ExpeditionResult | string {
  const cost = Number(loc["energy"]);
  const fit = party.filter((c) => (e.energy[c.id] ?? 0) >= cost && !c.statusEffects.some((s) => s.blocksStrenuous));
  if (fit.length === 0) return "Nobody is rested and healthy enough to go.";
  const pool = (loc["enemies"] as string[]).map((id) => registries.get("enemies", id)!).filter(Boolean);
  const count = 1 + roll(Math.min(4, 1 + Number(loc["danger"]) + weatherDanger(e)));
  const foes = Array.from({ length: count }, () => {
    const t = pool[roll(pool.length) - 1]!;
    return { t, hp: Number(t["hp"]), morale: Number(t["morale"]), out: false, fled: false };
  });
  const heroes = fit.map((c) => ({ c, hp: 12 + mod(c.abilities.vitality) * 3 + c.abilities.vitality + gearBonus(c, e).hp, gear: gearBonus(c, e), spells: Math.floor(attackSpellPower(c) / 3), out: false }));
  const report = [`${fit.map((c) => c.name).join(" and ")} set out for ${loc.name} and meet ${count} foes.`];
  const broken: typeof foes = [];
  let nexus = e.inventory["recall-nexus"] ?? 0;
  const recalled = new Map<string, Character>();

  for (let round = 1; round <= 12; round++) {
    const live = foes.filter((f) => !f.out);
    const up = heroes.filter((h) => !h.out);
    if (!live.length || !up.length) break;
    for (const h of up) {
      const f = live.find((x) => !x.out); if (!f) break;
      const best = Math.max(h.c.abilities.might, h.c.abilities.agility, h.c.abilities.intellect);
      if (roll(20) + mod(best) + h.gear.attack + h.spells >= 8 + Math.floor(Number(f.t["power"]) / 3)) {
        const dmg = roll(6) + Math.max(0, mod(best)) + 1 + h.gear.attack + h.spells;
        f.hp -= dmg; f.morale -= dmg * 3;
        if (f.hp <= 0) { f.out = true; report.push(`${h.c.name} fells a ${f.t.name}.`); for (const o of foes) o.morale -= 8; }
      }
    }
    // Morale check — broken foes try to flee; the party may block and capture them.
    for (const f of foes) {
      if (f.out || f.morale >= DEFAULT_BREAK_THRESHOLD) continue;
      f.out = true;
      const blocker = up[roll(up.length) - 1]!;
      if (f.t["capturable"] && roll(20) + mod(blocker.c.abilities.agility) >= 11) { broken.push(f); report.push(`A ${f.t.name} breaks and runs — ${blocker.c.name} tackles and binds them.`); }
      else { f.fled = true; report.push(`A ${f.t.name} breaks formation and escapes.`); }
    }
    for (const f of foes.filter((x) => !x.out)) {
      const h = heroes.filter((x) => !x.out)[roll(heroes.filter((x) => !x.out).length) - 1]; if (!h) break;
      if (roll(20) + Math.floor(Number(f.t["power"]) / 3) >= 10 + mod(h.c.abilities.agility) + h.gear.defense) {
        h.hp -= roll(Math.max(2, Math.floor(Number(f.t["power"]) / 2))) + 1;
        if (h.hp <= 0) {
          h.out = true;
          // Spec §5: a carried Recall Nexus whisks a falling hero to their own anchor.
          if (nexus > 0 && h.c.recallAnchorId) {
            nexus--; recalled.set(h.c.id, useRecallNexus(h.c).character);
            report.push(`${h.c.name} shatters a Recall Nexus and vanishes to ${registries.get("mapSites", h.c.recallAnchorId)?.name ?? "their anchor"}!`);
          } else report.push(`${h.c.name} is beaten down!`);
        }
      }
    }
  }

  const victory = foes.every((f) => f.out);
  let estate: EstateState = { ...e, energy: { ...e.energy }, inventory: { ...e.inventory } };
  if (nexus > 0) estate.inventory["recall-nexus"] = nexus; else delete estate.inventory["recall-nexus"];
  for (const h of heroes) estate.energy[h.c.id] = Math.max(0, (estate.energy[h.c.id] ?? 0) - cost);
  const prisoners: Prisoner[] = [...(e.prisoners ?? [])];
  const cap = prisonCapacity(e);
  if (victory) {
    const gold = Number(loc["goldMin"]) + roll(Number(loc["goldMax"]) - Number(loc["goldMin"]) + 1) - 1;
    estate.gold += gold;
    const inv = { ...estate.inventory };
    const lootList = loc["loot"] as string[];
    if (lootList.length && roll(2) === 1) { const l = lootList[roll(lootList.length) - 1]!; inv[l] = (inv[l] ?? 0) + 1; report.push(`Found ${registries.get("items", l)?.name ?? l}.`); }
    estate.inventory = inv;
    // Downed (not fled) capturable foes may be taken alive too.
    for (const f of foes) if (!f.fled && f.hp <= 0 && f.t["capturable"] && roll(3) === 1) broken.push(f);
    for (const f of broken) {
      if (prisoners.length >= cap) { report.push(`No room to hold the ${f.t.name}; you let them go.`); continue; }
      prisoners.push({ id: `p-${Date.now()}-${prisoners.length}`, enemyId: f.t.id, name: f.t.name, species: f.t["species"] as string | undefined, value: Number(f.t["value"]), capturedDay: e.day });
    }
    report.push(`Victory! ${gold} gold recovered${broken.length ? `, ${broken.length} captive(s) taken` : ""}.`);
  } else report.push("The party is driven off and limps home empty-handed.");
  estate.prisoners = prisoners;

  const nextParty = party.map((c) => {
    const h = heroes.find((x) => x.c.id === c.id); if (!h) return c;
    const r = recalled.get(c.id);
    if (r) return { ...r, psyche: { ...r.psyche, stress: clamp(r.psyche.stress + 10) } } as Character;
    const stress = clamp(c.psyche.stress + (victory ? 4 : 15));
    const injured = h.out ? [...c.statusEffects, { id: "wounded", name: "Wounded", blocksStrenuous: true, daysRemaining: 2, modifiers: {} }] : c.statusEffects;
    return { ...c, psyche: { ...c.psyche, stress }, statusEffects: injured } as Character;
  });
  estate.log = [{ day: e.day, text: report[report.length - 1]! + ` (${loc.name})` }, ...e.log].slice(0, 60);
  return { estate, party: nextParty, report, victory };
}

/** Holding space: 1 in the cellar plus 3 per kennels level. */
export const prisonCapacity = (e: EstateState) => 1 + 3 * (e.rooms["kennels"] ?? 0);

export function sellPrisoner(e: EstateState, id: string): EstateState | string {
  const p = (e.prisoners ?? []).find((x) => x.id === id);
  if (!p) return "No such captive.";
  return {
    ...e, gold: e.gold + p.value, prisoners: (e.prisoners ?? []).filter((x) => x.id !== id),
    log: [{ day: e.day, text: `Sold a captive ${p.name} to the slaver's block for ${p.value} gold.` }, ...e.log].slice(0, 60),
  };
}

/** Spec §5: each character binds their own recall anchor to any map site. */
export const setRecallAnchor = (c: Character, siteId: string): Character => ({ ...c, recallAnchorId: siteId });
