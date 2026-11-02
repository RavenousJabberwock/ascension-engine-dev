import { Map as RotMap, RNG } from "rot-js";
import rules from "../registries/data/frontier-rules.json";
import { registries, type RegistryEntry } from "../registries/registry";
import { createCharacter, type AbilityScores, type Character } from "./entities";
import { ABILITY_KEYS } from "./creation";
import type { EstateState } from "./estate";
import { hireRecruit } from "./recruitment";
import type { Quest } from "./quests";

export interface FrontierState { seed: string; charters: number; hiredIds: string[] }
export interface FrontierNpc { character: Character; role: string; greeting: string; homeId: string }
export interface FrontierCharter { name: string; sites: RegistryEntry[]; items: RegistryEntry[]; quests: Quest[]; npcs: FrontierNpc[] }
const prefix = "frontier-";
function hash(text: string) { let h = 2166136261; for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0; }
function randomFor(text: string) { let n = hash(text); return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; }; }
function choose<T>(list: readonly T[], random: () => number): T {
  const value = list[Math.floor(random() * list.length)];
  if (value === undefined) throw new Error("Empty frontier content pool.");
  return value;
}

/** ROT.js carves rooms and corridors; restore its shared RNG so other systems are unaffected. */
export function frontierGrid(seed: string, settlement = false): string[] {
  const { width, height } = rules.map;
  const cells = Array.from({ length: height }, () => Array<string>(width).fill("#"));
  const previous = RNG.getState();
  try {
    RNG.setSeed(hash(seed));
    new RotMap.Digger(width, height, { roomWidth: [3, 5], roomHeight: [3, 5], corridorLength: [1, 3], dugPercentage: 0.35 }).create((x, y, wall) => { if (!wall) cells[y]?.splice(x, 1, "."); });
  } finally { RNG.setState(previous); }
  const floors: { x: number; y: number }[] = [];
  cells.forEach((row, y) => row.forEach((tile, x) => { if (tile === ".") floors.push({ x, y }); }));
  const random = randomFor(seed + ":landmarks");
  for (let i = floors.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); const a = floors[i], b = floors[j]; if (a && b) { floors[i] = b; floors[j] = a; } }
  const landmarks = settlement ? ["S", "I", "M", "J", "T", "P", "H"] : ["S", "B", "E", "E", "C", "R", "H", "P"];
  landmarks.forEach((tile, i) => { const point = floors[i]; if (point) cells[point.y]?.splice(point.x, 1, tile); });
  return cells.map((row) => row.join(""));
}

export function generateCharter(seed: string, index: number): FrontierCharter {
  const random = randomFor(`${seed}:${index}`), baseId = `${prefix}${hash(seed).toString(36)}-${index}`;
  const biome = choose(registries.all("biomes"), random);
  const name = `${choose(rules.placePrefixes, random)} ${choose(rules.placePrefixes, random)} Frontier`;
  const source = registries.all("adventures").filter((s) => !s.id.startsWith(prefix) && s["biome"] === biome.id && s["kind"] !== "settlement");
  const template = choose(source, random);
  const items = rules.gear.map((gear, i): RegistryEntry => {
    const grade = choose(rules.grades, random), affix = choose(rules.affixes, random);
    const equip = { slot: gear.slot, attack: ("attack" in gear ? gear.attack : 0) + ("attack" in affix ? affix.attack : 0), defense: ("defense" in gear ? gear.defense : 0) + ("defense" in affix ? affix.defense : 0), hp: ("hp" in gear ? gear.hp : 0) + ("hp" in affix ? affix.hp : 0) };
    if (gear.slot === "hand") equip.attack += grade.bonus;
    else if (gear.slot === "accessory") equip.hp += grade.bonus * 2;
    else equip.defense += grade.bonus;
    return { id: `${baseId}-gear-${i}`, name: `${affix.name} ${choose(rules.placePrefixes, random)} ${gear.name}`, kind: "equipment", grade: grade.id, buyPrice: grade.price, sold: false, equip, description: `A ${grade.id} ${gear.name.toLowerCase()} from ${name}, carrying a ${affix.name.toLowerCase()} working.` };
  });
  const resource = choose(rules.resources, random);
  const sites = (["settlement", "dungeon", "camp", "wilderness"] as const).map((kind, i): RegistryEntry => ({
    id: `${baseId}-site-${i}`, name: `${choose(rules.placePrefixes, random)} ${choose(rules.placeSuffixes[kind], random)}`,
    description: `${kind === "settlement" ? "A frontier community with an inn and trading posts" : "Uncharted passages, guardians, and forgotten spoils"} in ${biome.name}. Charter ${index + 1}: ${name}.`,
    kind, biome: biome.id, grid: frontierGrid(`${baseId}:${kind}`, kind === "settlement"), energy: rules.travelEnergy, gold: rules.encounterGold,
    enemies: template["enemies"], boss: template["boss"], pet: template["pet"], forage: { [resource]: 2 }, shrine: { hp: 8, mp: 6 }, chestItem: items[i]?.id,
  }));
  const home = sites[0]; if (!home) throw new Error("Missing frontier settlement.");
  const npcs = rules.roles.map((role, i): FrontierNpc => {
    const species = choose(registries.all("races"), random), bg = choose(registries.all("backgrounds"), random);
    const cls = choose(registries.all("classes").filter((c) => !c["requires"] && c.tier === "base"), random);
    const trait = choose(registries.all("traits").filter((t) => t.kind === "bonus"), random);
    const abilities = Object.fromEntries(ABILITY_KEYS.map((key) => [key, Math.max(4, 8 + Math.floor(random() * 6) + (species.abilityModifiers?.[key] ?? 0) + (bg.abilityModifiers?.[key] ?? 0) + (typeof trait.effects?.[key] === "number" ? trait.effects[key] : 0))])) as unknown as AbilityScores;
    const personality = choose(rules.personalities, random);
    const character = createCharacter({ id: `${baseId}-npc-${i}`, name: `${choose(rules.names, random)} ${choose(rules.surnames, random)}`, species: species.id,
      age: 20 + Math.floor(random() * 25), maxLifespan: species.baseLifespan ?? 80, backgroundId: bg.id, classes: { [cls.id]: { level: 1, mastered: false } }, traitIds: [trait.id], abilities,
      skills: bg.startingSkills ?? [], gender: choose(["male", "female", "nonbinary"], random), biography: `A ${personality} ${role.toLowerCase()} from ${home.name}. Formerly a ${bg.name.toLowerCase()}.`,
      appearance: { skinTone: choose(["#c99a76", "#8a5a3b", "#e8c39e"], random), hairColor: choose(["#3b2a1e", "#c0c0c0", "#7a3b2e"], random), eyeColor: choose(["#4a6b8a", "#5a7a4a"], random), hairStyle: choose(["short", "long", "braided", "wild"] as const, random), build: choose(["slight", "average", "athletic", "heavy"] as const, random), heightCm: 150 + Math.floor(random() * 45), notes: "" },
      psyche: { personalityTraits: [personality], alignment: "neutral", morality: "pragmatic", loyalty: 55, obedience: 60, stress: 0, morale: 80 },
    });
    return { character, role, homeId: home.id, greeting: choose(rules.greetings, random) };
  });
  const quests = npcs.map((npc, i): Quest => {
    const site = sites[i === 0 ? 0 : 1]; if (!site) throw new Error("Missing contract destination.");
    const item = items[i]; if (!item) throw new Error("Missing contract equipment.");
    return { id: `${baseId}-quest-${i}`, name: i === 0 ? `Chart ${site.name}` : i === 1 ? `Supplies for ${home.name}` : `Guardian of ${site.name}`, giver: `${npc.character.name} · ${npc.role}`,
      description: i === 0 ? `Find the community at ${site.name} and bring word of safe passage.` : i === 1 ? `${npc.character.name} needs local reagents to provision the frontier.` : `Defeat the guardian of ${site.name} and recover its lost relics.`,
      objectives: [{ kind: i === 0 ? "visit" : i === 1 ? "item" : "clear", target: i === 1 ? resource : site.id, count: i === 1 ? 2 : 1 }], reward: { gold: rules.contractGold * (i + 1), items: { [item.id]: 1 } } };
  });
  return { name, sites, items, quests, npcs };
}

let loadedKey = "";
/** Rebuild only namespaced generated content; bundled definitions can never be replaced by a save. */
export function restoreFrontier(e: EstateState | null): void {
  const f = e?.frontier, key = f ? `${f.seed}:${f.charters}` : "";
  if (loadedKey === key) return;
  for (const kind of ["adventures", "items", "quests"] as const) registries.removePrefix(kind, prefix);
  loadedKey = "";
  if (!f) return;
  if (typeof f.seed !== "string" || !Number.isSafeInteger(f.charters) || f.charters < 0 || f.charters > 500) throw new Error("Invalid frontier save.");
  for (let i = 0; i < f.charters; i++) { const c = generateCharter(f.seed, i); registries.load("adventures", c.sites); registries.load("items", c.items); registries.load("quests", c.quests); }
  loadedKey = key;
}
export function discoverFrontier(e: EstateState, seed: string = crypto.randomUUID()): EstateState | string {
  if (e.adventure) return "Return home before charting another frontier.";
  const f = e.frontier ?? { seed, charters: 0, hiredIds: [] };
  if (f.charters >= 500) return "Every frontier charter in this world has been charted.";
  const next = { ...e, frontier: { ...f, charters: f.charters + 1 }, log: [{ day: e.day, text: `Uncovered frontier charter ${f.charters + 1}: four destinations and three local contracts.` }, ...e.log].slice(0, 60) };
  return next;
}
export function hireFrontierNpc(e: EstateState, npc: Character, partySize: number) {
  const f = e.frontier;
  if (!f || e.adventure) return "Return home before hiring.";
  if (f.hiredIds.includes(npc.id)) return "This resident has already joined your household.";
  const r = hireRecruit(e, npc, partySize); if (typeof r === "string") return r;
  return { ...r, estate: { ...r.estate, frontier: { ...f, hiredIds: [...f.hiredIds, npc.id] } } };
}