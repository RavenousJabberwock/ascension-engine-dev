/**
 * Cadet-house appeals: branches write home asking for relief, a patent of arms
 * or support in a quarrel with a rival house. Costs, target and deadline are
 * locked into the saved appeal, and every answer settles exactly once.
 * Answers move the branch's family ties, which shape its tribute (core/cadets.ts).
 */
import type { EstateState } from "./estate";
import { cadetBranches, cadetTies, type CadetBranch } from "./cadets";
import { allRivals } from "./rivals";
import { politicsFor } from "./politics";
import { registries } from "../registries/registry";

export type CadetAppealKind = "aid" | "title" | "feud";
interface OfferDef { label: string; goldRate?: number; gold?: number; influence?: number; ties: number }
export interface CadetAppealDef {
  id: string; name: string; kind: CadetAppealKind; description: string;
  grant: OfferDef; compromise: OfferDef; refuseTies: number;
}
export interface CadetOffer { label: string; gold: number; influence: number; ties: number }
export interface CadetAppeal {
  appealId: string;
  kind: CadetAppealKind;
  name: string;
  description: string;
  branchId: string;
  branchName: string;
  rivalId?: string;
  rivalName?: string;
  grant: CadetOffer;
  compromise: CadetOffer;
  refuseTies: number;
  startedDay: number;
  dueDay: number;
}
export interface CadetAppealsState { pending?: CadetAppeal; lastTickDay: number; lastAppealDay?: number }
export type CadetResponse = "grant" | "compromise" | "refuse";

export const CADET_APPEAL_SETTLING_DAYS = 20;
export const CADET_APPEAL_INTERVAL = 21;
export const CADET_APPEAL_DEADLINE = 5;
export const CADET_FEUD_SETBACK = 10;
export const CADET_GIFT_GOLD = 50;
export const CADET_GIFT_TIES = 10;

const KINDS: CadetAppealKind[] = ["aid", "title", "feud"];
const clampTies = (n: number) => Math.max(-100, Math.min(100, n));
const note = (e: EstateState, text: string): EstateState => ({ ...e, log: [{ day: e.day, text }, ...e.log].slice(0, 60) });
export const cadetAppealDefs = (): CadetAppealDef[] =>
  (registries.all("cadetAppeals") as unknown as CadetAppealDef[]).filter((d) => KINDS.includes(d.kind) && d.grant && d.compromise);

const withBranch = (e: EstateState, id: string, change: (b: CadetBranch) => CadetBranch): EstateState =>
  ({ ...e, dynasty: { memorials: [], successions: [], ...e.dynasty, branches: cadetBranches(e).map((b) => (b.id === id ? change(b) : b)) } });
const cost = (o: CadetOffer) => [o.gold ? `${o.gold}g` : "", o.influence ? `${o.influence} influence` : ""].filter(Boolean).join(" and ") || "Free";
export const cadetOfferCost = cost;
const signed = (n: number) => `${n >= 0 ? "+" : "−"}${Math.abs(n)}`;

/** Plain description of what an answer does, used by the card, the desk and the chronicle. */
export function cadetAppealEffect(a: CadetAppeal, response: CadetResponse): string {
  if (response === "refuse") return `family ties ${signed(a.refuseTies)}`;
  if (response === "compromise") return `family ties ${signed(a.compromise.ties)}`;
  const extra = a.kind === "aid" ? `; half the relief (${Math.floor(a.grant.gold / 2)}g) is added to the branch's endowment, raising future tribute`
    : a.kind === "title" ? "; the branch becomes a titled house"
    : a.rivalName ? `; ${a.rivalName} loses ${CADET_FEUD_SETBACK} renown` : "";
  return `family ties ${signed(a.grant.ties)}${extra}`;
}

function build(e: EstateState, b: CadetBranch): CadetAppeal | undefined {
  const defs = cadetAppealDefs();
  const rivals = allRivals().slice().sort((x, y) => x.id.localeCompare(y.id));
  const turn = b.appeals ?? 0;
  for (let i = 0; i < defs.length; i++) {
    const d = defs[(turn + i) % defs.length];
    if (!d || (d.kind === "title" && b.titled) || (d.kind === "feud" && !rivals.length)) continue;
    const rival = d.kind === "feud" ? rivals[turn % rivals.length] : undefined;
    const offer = (o: OfferDef): CadetOffer => ({
      label: o.label, gold: Math.max(0, Math.round(Math.max(o.gold ?? 0, b.endowment * (o.goldRate ?? 0)))),
      influence: Math.max(0, Math.round(o.influence ?? 0)), ties: Math.max(0, Math.round(o.ties)),
    });
    return {
      appealId: d.id, kind: d.kind, name: d.name,
      description: d.description.replaceAll("{founder}", b.founderName).replaceAll("{rival}", rival?.name ?? "a rival house"),
      branchId: b.id, branchName: b.name, ...(rival ? { rivalId: rival.id, rivalName: rival.name } : {}),
      grant: offer(d.grant), compromise: offer(d.compromise), refuseTies: -Math.abs(Math.round(d.refuseTies)),
      startedDay: e.day, dueDay: e.day + CADET_APPEAL_DEADLINE,
    };
  }
  return undefined;
}

/** Paid answers need the household at home and the means to pay; refusing is always free. */
export function cadetResponseBlocked(e: EstateState, response: CadetResponse): string | undefined {
  const a = e.cadetAppeals?.pending;
  if (!a) return "No cadet house awaits an answer.";
  if (e.day > a.dueDay) return "The deadline has passed.";
  if (response === "refuse") return undefined;
  if (e.adventure) return "Return home to arrange this.";
  const o = response === "grant" ? a.grant : a.compromise;
  if (e.gold < o.gold) return `Requires ${o.gold} gold.`;
  if (politicsFor(e).influence < o.influence) return `Requires ${o.influence} influence.`;
  return undefined;
}

function settle(e: EstateState, response: CadetResponse | "expired"): EstateState {
  const state = e.cadetAppeals, a = state?.pending;
  if (!state || !a) return e;
  let next: EstateState = { ...e, cadetAppeals: { lastTickDay: state.lastTickDay, ...(state.lastAppealDay !== undefined ? { lastAppealDay: state.lastAppealDay } : {}) } };
  if (!cadetBranches(e).some((b) => b.id === a.branchId)) return next;
  let outcome: string, ties: number;
  if (response === "grant" || response === "compromise") {
    const o = response === "grant" ? a.grant : a.compromise;
    ties = o.ties;
    next = { ...next, gold: e.gold - o.gold };
    if (o.influence) { const p = politicsFor(e); next = { ...next, politics: { ...p, influence: p.influence - o.influence } }; }
    if (response === "grant" && a.kind === "feud" && a.rivalId && registries.get("rivals", a.rivalId)) {
      const rec = next.rivals?.[a.rivalId] ?? { setback: 0 };
      next = { ...next, rivals: { ...next.rivals, [a.rivalId]: { ...rec, setback: rec.setback + CADET_FEUD_SETBACK } } };
    }
    outcome = `${o.label} (${cost(o)}): ${cadetAppealEffect(a, response)}.`;
  } else {
    ties = a.refuseTies;
    outcome = `${response === "expired" ? "The letter went unanswered" : "You declined"}: ${cadetAppealEffect(a, "refuse")}.`;
  }
  next = withBranch(next, a.branchId, (b) => ({
    ...b, ties: clampTies(cadetTies(b) + ties), lastOutcome: `${a.name} — ${outcome}`,
    ...(response === "grant" && a.kind === "aid" ? { endowment: b.endowment + Math.floor(a.grant.gold / 2) } : {}),
    ...(response === "grant" && a.kind === "title" ? { titled: true } : {}),
  }));
  return note(next, `${a.branchName} — ${a.name}: ${outcome}`);
}

export function respondToCadet(e: EstateState, response: CadetResponse): EstateState | string {
  if (!["grant", "compromise", "refuse"].includes(response)) return "Unknown response.";
  return cadetResponseBlocked(e, response) ?? settle(e, response);
}

/** Dawn, once per day: settle an appeal left past its deadline, or let the longest-silent settled branch write home. */
export function advanceCadetAppeals(e: EstateState): EstateState {
  if (!cadetBranches(e).length && !e.cadetAppeals) return e;
  if ((e.cadetAppeals?.lastTickDay ?? 0) >= e.day) return e;
  const next: EstateState = { ...e, cadetAppeals: { ...e.cadetAppeals, lastTickDay: e.day } };
  const pending = next.cadetAppeals?.pending;
  if (pending) return e.day > pending.dueDay ? settle(next, "expired") : next;
  const last = e.cadetAppeals?.lastAppealDay;
  if (last !== undefined && e.day - last < CADET_APPEAL_INTERVAL) return next;
  const ready = cadetBranches(e).filter((b) => e.day - b.day >= CADET_APPEAL_SETTLING_DAYS)
    .sort((a, b) => (a.lastAppealDay ?? 0) - (b.lastAppealDay ?? 0) || a.id.localeCompare(b.id));
  for (const b of ready) {
    const appeal = build(e, b);
    if (!appeal) continue;
    const asked = withBranch({ ...next, cadetAppeals: { pending: appeal, lastTickDay: e.day, lastAppealDay: e.day } }, b.id,
      (x) => ({ ...x, appeals: (x.appeals ?? 0) + 1, lastAppealDay: e.day }));
    return note(asked, `${b.name} — ${appeal.name}: a letter asks for your help. Answer through Day ${appeal.dueDay}; silence means ${cadetAppealEffect(appeal, "refuse")}.`);
  }
  return next;
}

export function cadetGiftBlocked(e: EstateState, branchId: string): string | undefined {
  const b = cadetBranches(e).find((x) => x.id === branchId);
  if (!b) return "No such cadet house.";
  if (b.lastGiftDay === e.day) return "Gifts were already sent today.";
  if (cadetTies(b) >= 100) return "Family ties could not be warmer.";
  if (e.gold < CADET_GIFT_GOLD) return `Requires ${CADET_GIFT_GOLD} gold.`;
  return undefined;
}

/** A simple way back from estrangement: one gift per branch per day. */
export function sendCadetGift(e: EstateState, branchId: string): EstateState | string {
  const blocked = cadetGiftBlocked(e, branchId);
  if (blocked) return blocked;
  const b = cadetBranches(e).find((x) => x.id === branchId);
  const gifted = withBranch({ ...e, gold: e.gold - CADET_GIFT_GOLD }, branchId, (x) => ({ ...x, ties: clampTies(cadetTies(x) + CADET_GIFT_TIES), lastGiftDay: e.day }));
  return note(gifted, `Gifts worth ${CADET_GIFT_GOLD}g were sent to the ${b?.name.toLowerCase() ?? "cadet house"}: family ties +${CADET_GIFT_TIES}.`);
}
