import { describe, expect, it } from "vitest";
import { bootstrapRegistries } from "../registries/bootstrap";
import { createCharacter } from "./entities";
import { endDay, newEstate, type EstateState } from "./estate";
import { activeSteward, appointSteward, assignMany, clearDuties, dutyForecast, fillIdleHands, householdSpan, householdStrain, planDuties, rosterStatus, runSteward, setExempt, setStewardPolicy, standDownWeary, stewardPlan, stewardPolicies, stewardPolicy } from "./stewardship";
import { assignDuty, resolveAssignments } from "./assignments";
import { childStatus } from "./family";
import { morningDesk } from "./morningDesk";
import { householdCsv } from "./householdCsv";
import { buildSaveFile, exportToJson, importFromJson } from "../persistence/save";
import { initialGameState } from "../engine/types";
import { parseModPack } from "./mods";

bootstrapRegistries();
const person = (id: string) => createCharacter({ id, name: id, classes: { warrior: { level: 1, xp: 0, mastered: false } }, abilities: { might: 10, agility: 10, vitality: 10, intellect: 10, willpower: 10, charisma: 10 } });
const party = () => Array.from({ length: 8 }, (_, i) => person(`Kin ${i}`));
const estate = (p = party()): EstateState => ({ ...newEstate(p.map(c => c.id)), rooms: { "guest-room": 6, "master-bedroom": 1, kitchen: 1, "crop-farm": 1, laboratory: 1 }, defense: { perfect: true, lastRaidDay: 1 } });
const state = (e: EstateState | string) => { if (typeof e === "string") throw new Error(e); return e; };
const appointed = (p = party()) => state(appointSteward(estate(p), p, p[0]!.id));
const policy = (e: EstateState, id: string) => state(setStewardPolicy(e, id));

describe("household stewardship", () => {
  it("keeps old small households free of size strain", () => {
    const p = party().slice(0, 4), e = estate(p);
    expect(householdSpan(e, p)).toBe(4); expect(householdStrain(e, p)).toBe(0);
    expect(runSteward(e, p)).toEqual({ estate: e, party: p });
  });
  it("gives gentle stress per excess person, with no income cuts", () => {
    const p = party(), e = estate(p);
    expect(householdStrain(e, p)).toBe(8);
    const single = endDay(estate(p.slice(0, 4)), p.slice(0, 4));
    const out = endDay(e, p);
    expect(out.party.map(c => c.psyche.stress)).toEqual(p.map(() => 8));
    expect(out.estate.gold).toBe(single.estate.gold);
  });
  it("uses a steward's better intellect or charisma to expand their span", () => {
    const p = party(), e = appointed(p);
    expect(householdSpan(e, p)).toBe(6); expect(householdStrain(e, p)).toBe(4);
    p[0] = { ...p[0]!, abilities: { ...p[0]!.abilities, intellect: 14, charisma: 12 } };
    expect(householdSpan(e, p)).toBe(8); expect(householdStrain(e, p)).toBe(0);
  });
  it("appoints for free, clears only their ordinary duty and preserves other orders", () => {
    const p = party(), e = { ...estate(p), assignments: { [p[0]!.id]: "courier", [p[1]!.id]: "herbalist" } };
    const before = JSON.stringify(e), out = state(appointSteward(e, p, p[0]!.id));
    expect(out.gold).toBe(e.gold); expect(out.assignments).toEqual({ [p[1]!.id]: "herbalist" });
    expect(out.stewardship?.policyId).toBe("manual"); expect(JSON.stringify(e)).toBe(before);
    expect(assignDuty(out, p[0]!, "courier")).toContain("steward");
  });
  it("rejects absent people and children and loses coverage if the steward leaves", () => {
    const p = party(), e = appointed(p), kid = { ...p[1]!, age: 1, statusEffects: [childStatus()] };
    expect(appointSteward(e, p, "gone")).toContain("not part"); expect(appointSteward(e, [kid], kid.id)).toContain("child");
    expect(activeSteward(e, p.slice(1))).toBeUndefined(); expect(householdSpan(e, p.slice(1))).toBe(4);
    const dismissed = state(appointSteward(e, p, null)); expect(dismissed.stewardship?.stewardId).toBeUndefined();
  });
  it("manual policy changes no duties but still grants steward XP", () => {
    const p = party(), e = appointed(p), out = runSteward(e, p);
    expect(out.estate.assignments).toEqual(e.assignments); expect(out.party[0]?.classes["warrior"]?.xp).toBe(10);
    expect(p[0]?.classes["warrior"]?.xp).toBe(0);
  });
  it("keeps previews read-only and deterministic", () => {
    const p = party(), e = policy(appointed(p), "balanced"), before = JSON.stringify(e);
    const a = stewardPlan(e, p); expect(a.changes.length).toBe(7); expect(stewardPlan(e, p)).toEqual(a);
    expect(JSON.stringify(e)).toBe(before); expect(a.assignments[p[0]!.id]).toBeUndefined();
  });
  it("spreads even shares across all open duties with at most one new cook", () => {
    const p = party(), e = policy(appointed(p), "balanced"), plan = stewardPlan(e, p);
    expect(new Set(Object.values(plan.assignments)).size).toBe(5);
    expect(Object.values(plan.assignments).filter(x => x === "cook")).toHaveLength(1);
  });
  it("coin policy prioritizes the best gold job while provisions prioritize items", () => {
    const p = party().slice(0, 2);
    expect(stewardPlan(policy(appointed(p), "coin"), p).assignments[p[1]!.id]).toBe("farmhand");
    const id = stewardPlan(policy(appointed(p), "provisions"), p).assignments[p[1]!.id];
    expect(["researcher", "herbalist"]).toContain(id);
  });
  it("comfort finds one cook first and rests strained workers at 55 stress", () => {
    const p = party().slice(0, 3), e = policy(appointed(p), "comfort");
    p[2] = { ...p[2]!, psyche: { ...p[2]!.psyche, stress: 55 } };
    e.assignments = { [p[2]!.id]: "courier" };
    const out = stewardPlan(e, p); expect(out.assignments[p[1]!.id]).toBe("cook"); expect(out.assignments[p[2]!.id]).toBeUndefined();
  });
  it("preserves valid duties and personal orders including weary and idle exemptions", () => {
    const p = party(), e = policy(appointed(p), "balanced");
    e.assignments = { [p[1]!.id]: "herbalist", [p[2]!.id]: "courier" };
    p[2] = { ...p[2]!, psyche: { ...p[2]!.psyche, stress: 90 } };
    const protectedState = setExempt(setExempt(e, p[2]!, true), p[3]!, true);
    const out = stewardPlan(protectedState, p);
    expect(out.assignments[p[1]!.id]).toBe("herbalist"); expect(out.assignments[p[2]!.id]).toBe("courier"); expect(out.assignments[p[3]!.id]).toBeUndefined();
  });
  it("ignores unavailable rooms, exhausted idle hands and strenuous-blocking wounds", () => {
    const p = party().slice(0, 3), e = policy(appointed(p), "coin");
    e.rooms = { "guest-room": 1 }; e.energy[p[1]!.id] = 29;
    p[2] = { ...p[2]!, statusEffects: [{ id: "hurt", name: "Hurt", modifiers: {}, blocksStrenuous: true }] };
    const out = stewardPlan(e, p); expect(out.assignments[p[1]!.id]).toBe("herbalist"); expect(out.assignments[p[2]!.id]).toBeUndefined();
    e.energy[p[1]!.id] = 0; expect(stewardPlan(e, p).assignments[p[1]!.id]).toBeUndefined();
  });
  it("replaces stale duties but does not cancel a valid duty for one tired evening", () => {
    const p = party().slice(0, 3), e = policy(appointed(p), "balanced");
    e.assignments = { [p[1]!.id]: "removed-mod-duty", [p[2]!.id]: "courier" }; e.energy[p[2]!.id] = 0;
    const out = stewardPlan(e, p); expect(out.assignments[p[1]!.id]).not.toBe("removed-mod-duty"); expect(out.assignments[p[2]!.id]).toBe("courier");
  });
  it("fills idle hands manually without a steward and without disturbing existing duties", () => {
    const p = party(), e = estate(p); e.assignments = { [p[0]!.id]: "courier" };
    const out = state(fillIdleHands(e, p)); expect(Object.keys(out.assignments ?? {})).toHaveLength(8); expect(out.assignments?.[p[0]!.id]).toBe("courier");
    expect(fillIdleHands(out, p)).toContain("No idle"); expect(e.assignments).toEqual({ [p[0]!.id]: "courier" });
  });
  it("bulk orders skip children, stewards and unsuitable workers without losing their duties", () => {
    const p = party().slice(0, 4), e = appointed(p);
    p[2] = { ...p[2]!, age: 1, statusEffects: [childStatus()] }; p[3] = { ...p[3]!, statusEffects: [{ id: "hurt", name: "Hurt", modifiers: {}, blocksStrenuous: true }] };
    e.assignments = { [p[3]!.id]: "cook" };
    const out = state(assignMany(e, p, "courier")); expect(out.assignments).toEqual({ [p[1]!.id]: "courier", [p[3]!.id]: "cook" });
    expect(out.log[0]?.text).toContain("Unchanged"); expect(assignMany(e, [], "courier")).toContain("Select");
    expect(assignMany(e, p, "fake")).toBe("Unknown assignment.");
  });
  it("rest and clear remove duties without earning anything and apply exactly to selected people", () => {
    const p = party().slice(0, 2), e = estate(p); e.assignments = { [p[0]!.id]: "courier", [p[1]!.id]: "herbalist" };
    p[0] = { ...p[0]!, psyche: { ...p[0]!.psyche, stress: 70 } }; p[1] = { ...p[1]!, psyche: { ...p[1]!.psyche, stress: 69 } };
    const rested = state(standDownWeary(e, p)); expect(rested.assignments).toEqual({ [p[1]!.id]: "herbalist" }); expect(rested.gold).toBe(e.gold);
    expect(state(assignMany(e, [p[0]!], null)).assignments).toEqual(rested.assignments);
    expect(state(clearDuties(e)).assignments).toEqual({}); expect(clearDuties(state(clearDuties(e)))).toBe("Nobody holds a duty.");
  });
  it("forecasts only attainable work and agrees with duty settlement", () => {
    const p = party(), e = policy(appointed(p), "balanced"), plan = stewardPlan(e, p);
    const planned = { ...e, assignments: plan.assignments }, f = dutyForecast(planned, p), work = resolveAssignments(planned, p);
    expect(f.working).toBe(7); expect(f.gold).toBe(work.estate.gold - e.gold); expect(f.recovery).toBe(work.recovery); expect(f.calm).toBe(work.calm);
    for (const [id, n] of Object.entries(f.items)) expect(work.estate.inventory[id]).toBe((e.inventory[id] ?? 0) + n);
  });
  it("nightfall gives orders before work and rewards a steward once, not twice", () => {
    const p = party().slice(0, 2), e = policy(appointed(p), "coin"), out = endDay(e, p);
    expect(out.estate.assignments?.[p[1]!.id]).toBe("farmhand"); expect(out.party[0]?.classes["warrior"]?.xp).toBe(10); expect(out.party[1]?.classes["warrior"]?.xp).toBe(10);
    expect(out.estate.log.some(x => x.text.includes("worked as Farmhand"))).toBe(true);
    expect(out.estate.log.some(x => x.text.includes(`${p[0]!.name} worked as`))).toBe(false);
  });
  it("blocked adventures never apply stewardship or stress", () => {
    const p = party(), e = policy(appointed(p), "balanced");
    e.adventure = {} as NonNullable<EstateState["adventure"]>;
    expect(endDay(e, p)).toEqual({ estate: e, party: p });
  });
  it("adds strain to the desk and recognizes managed idle hands and CSV stewards", () => {
    const p = party(), e = policy(appointed(p), "balanced"), items = morningDesk(e, p);
    expect(items.find(x => x.id === "household-strain")?.detail).toContain("4 stress"); expect(items.some(x => x.id === "idle")).toBe(false);
    expect(householdCsv(e, p)).toContain("Steward"); expect(rosterStatus(e, p[0]!)).toBe("steward");
  });
  it("save round-trips preserve appointments, policies, personal orders and assignments", () => {
    const p = party(), e = setExempt(policy(appointed(p), "balanced"), p[1]!, true);
    const save = buildSaveFile(initialGameState, p, null, e.day, { estate: e, partyIds: p.map(c => c.id) });
    const restored = importFromJson(exportToJson(save)); expect(restored.estate?.stewardship).toEqual(e.stewardship);
    expect(stewardPlan(restored.estate!, restored.characters)).toEqual(stewardPlan(e, p));
  });
  it("rejects unknown policies and validates mod policy thresholds and kinds", () => {
    expect(setStewardPolicy(estate(), "fake")).toBe("Unknown standing policy.");
    const pack = { id: "policy", name: "Policy", version: "1", registries: { stewardPolicies: [{ id: "bad", name: "Bad", prefers: ["theft"], restStress: 70 }] } };
    expect(() => parseModPack(JSON.stringify(pack))).toThrow();
    expect(stewardPolicies()).toHaveLength(5); expect(stewardPolicy(estate())?.id).toBe("manual");
  });
});
