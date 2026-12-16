import { afterEach, describe, expect, it, vi } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { adoptModPacks, applyModLibrary, enabledModPacks, EXAMPLE_MOD, installMod, parseModPack, runModScripts, validateModPack } from "./mods";
import { buildCharacter, defaultDraft } from "./creation";
import { doJob, endDay, newEstate, type EstateState } from "./estate";
import { resolveBattle, startAdventure } from "./adventure";
import type { ModPack } from "./mods";

bootstrapRegistries();
const c = buildCharacter({ ...defaultDraft("avatar"), name: "Modder" }, "avatar");
afterEach(() => { applyModLibrary([]); vi.restoreAllMocks(); });

describe("safe mod packs and scripts", () => {
  it("validates and namespaces content without replacing base entries", () => {
    const pack = parseModPack(JSON.stringify(EXAMPLE_MOD));
    applyModLibrary([{ pack, enabled: true }]);
    expect(registries.get("items", "hearthshire-gift:lucky-charm")?.name).toBe("Hearthshire Lucky Charm");
    expect(registries.get("items", "lucky-charm")).toBeUndefined();
    expect(registries.get("items", "bread-loaf")?.name).toBe("Loaf of Bread");
  });
  it("rejects arbitrary code fields, bad events and unsafe actions", () => {
    expect(() => parseModPack("{}")).toThrow(/formatVersion/);
    expect(() => validateModPack({ ...EXAMPLE_MOD, scripts: [{ id: "bad", event: "eval", actions: [{ type: "addGold", amount: 1 }] }] })).toThrow(/Script events/);
    expect(() => validateModPack({ ...EXAMPLE_MOD, scripts: [{ id: "bad", event: "onDawn", actions: [{ type: "runCode", code: "alert(1)" }] }] })).toThrow(/Unknown script action/);
    expect(() => validateModPack({ ...EXAMPLE_MOD, registries: { items: [{ id: "bad", name: "Bad", constructor: {} }] } })).toThrow(/Unsafe mod field/);
  });
  it("rejects malformed content fields before a pack reaches gameplay", () => {
    expect(() => validateModPack({ ...EXAMPLE_MOD, registries: { jobs: [{ id: "broken-job", name: "Broken job" }] } })).toThrow(/needs/);
    expect(() => validateModPack({ ...EXAMPLE_MOD, registries: { items: [{ id: "broken-item", name: "Broken item", kind: "trinket", buyPrice: "free" }] } })).toThrow(/wrong field type/);
    expect(() => validateModPack({ ...EXAMPLE_MOD, registries: { items: [EXAMPLE_MOD.registries?.items?.[0], EXAMPLE_MOD.registries?.items?.[0]] } })).toThrow(/duplicate entry ids/);
  });
  it("runs bounded dawn actions once and restores party energy and stress", () => {
    applyModLibrary([{ pack: EXAMPLE_MOD, enabled: true }, { pack: { ...EXAMPLE_MOD, id: "rest-script", name: "Rest Script", registries: {}, scripts: [{ id: "rest", event: "onDawn", actions: [{ type: "restoreEnergy", amount: 30 }, { type: "changeStress", amount: -10 }] }] }, enabled: true }]);
    const e = { ...newEstate([c.id]), day: 2, gold: 10, energy: { [c.id]: 50 } };
    const tired = { ...c, psyche: { ...c.psyche, stress: 30 } };
    const first = runModScripts("onDawn", e, [tired]);
    expect(first.estate.gold).toBe(15);
    expect(first.estate.energy[c.id]).toBe(80);
    expect(first.party[0]?.psyche.stress).toBe(20);
    expect(first.estate.log[0]?.text).toContain("Hearthshire sends 5 gold");
    expect(runModScripts("onDawn", first.estate, first.party)).toEqual(first);
  });
  it("skips unknown item rewards and removes disabled scripts/content", () => {
    const pack = { ...EXAMPLE_MOD, id: "item-script", registries: {}, scripts: [{ id: "gift", event: "onJobComplete" as const, actions: [{ type: "addItem" as const, itemId: "missing-item", quantity: 2 }] }] };
    applyModLibrary([{ pack, enabled: true }]);
    expect(runModScripts("onJobComplete", newEstate([c.id]), [c]).estate.inventory["missing-item"]).toBeUndefined();
    applyModLibrary([{ pack: EXAMPLE_MOD, enabled: false }]);
    expect(registries.get("items", "hearthshire-gift:lucky-charm")).toBeUndefined();
    expect(runModScripts("onBattleVictory", newEstate([c.id]), [c]).party[0]).toEqual(c);
  });
  it("adopts packs from portable saves and installs valid JSON", () => {
    adoptModPacks([EXAMPLE_MOD]);
    expect(enabledModPacks().map(p => p.id)).toContain(EXAMPLE_MOD.id);
    const installed = installMod(JSON.stringify({ ...EXAMPLE_MOD, id: "second-pack", scripts: [] }));
    expect(installed.find(m => m.pack.id === "second-pack")?.enabled).toBe(true);
  });
  it("fires job scripts through the actual job transition", () => {
    const pack: ModPack = { ...EXAMPLE_MOD, id: "job-script", registries: {}, scripts: [{ id: "tip", event: "onJobComplete", actions: [{ type: "addGold", amount: 7 }] }] };
    applyModLibrary([{ pack, enabled: true }]);
    vi.spyOn(Math, "random").mockReturnValue(0.99);
    const job = registries.get("jobs", "rat-clearing");
    if (!job) throw new Error("Missing job");
    const result = doJob(newEstate([c.id]), c, job);
    if (typeof result === "string") throw new Error(result);
    expect(result.estate.gold).toBe(41);
  });
  it("restores exactly the enabled save packs without enabling unrelated mods", () => {
    applyModLibrary([{ pack: EXAMPLE_MOD, enabled: true }]);
    adoptModPacks([]);
    expect(enabledModPacks()).toEqual([]);
    expect(registries.get("items", "hearthshire-gift:lucky-charm")).toBeUndefined();
    adoptModPacks([EXAMPLE_MOD]);
    expect(enabledModPacks()).toHaveLength(1);
  });
  it("does not erase other household members' energy when a job restores its worker", () => {
    const pack: ModPack = { ...EXAMPLE_MOD, registries: {}, scripts: [{ id: "rest", event: "onJobComplete", actions: [{ type: "restoreEnergy", amount: 10 }] }] };
    applyModLibrary([{ pack, enabled: true }]);
    const e = { ...newEstate([c.id]), energy: { [c.id]: 30, companion: 70 } };
    expect(runModScripts("onJobComplete", e, [c]).estate.energy).toEqual({ [c.id]: 40, companion: 70 });
  });
  it("fires dawn scripts once through the complete dawn chain", () => {
    const e: EstateState = { ...newEstate([c.id]), defense: { perfect: true } };
    applyModLibrary([]);
    const ordinary = endDay(e, [c]).estate;
    applyModLibrary([{ pack: EXAMPLE_MOD, enabled: true }]);
    const modded = endDay(e, [c]).estate;
    expect(modded.gold).toBe(ordinary.gold + 5);
    expect(modded.modScripts?.lastDawn).toBe(2);
    const blocked = { ...modded, adventure: {} as NonNullable<EstateState["adventure"]> };
    expect(endDay(blocked, [c]).estate).toBe(blocked);
  });
  it("fires victory scripts through real battle settlement", () => {
    applyModLibrary([{ pack: EXAMPLE_MOD, enabled: true }]);
    const tired = { ...c, psyche: { ...c.psyche, stress: 30 } };
    const started = startAdventure(newEstate([c.id]), [tired], "sewers");
    if (typeof started === "string" || !started.adventure) throw new Error("Could not start adventure");
    const session = started.adventure;
    const won: EstateState = { ...started, adventure: { ...session, battle: { units: session.units, order: [], cursor: 0, round: 1, result: "victory", log: [], tile: "0,0" } } };
    const result = resolveBattle(won, [tired], () => 0.99);
    if (typeof result === "string") throw new Error(result);
    expect(result.party[0]?.psyche.stress).toBe(28);
  });
});
