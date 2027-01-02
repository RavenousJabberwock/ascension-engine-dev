// The Lord's Morning Desk: a read-only briefing derived from existing saved state.
// It invents nothing: every line points at a real pending decision, a logged report or
// a rival's derived standing, so old saves gain it instantly and it needs no save field.
import type { Character } from "./entities";
import type { EstateState } from "./estate";
import { householdEvents, eventEligible } from "./dailyEvents";
import { tavernFor } from "./tavern";
import { caravanState } from "./caravans";
import { shortsOf } from "./shorts";
import { allQuests, questReady } from "./quests";
import { overloaded, itemsCarried, packCapacity } from "./storage";
import { farms, farmingFor } from "./farming";
import { isChild, UPBRINGING_MIN_AGE } from "./upbringing";
import { lifeStage } from "./ageing";
import { allTerritories, governanceFor, UNREST_STRIKE } from "./governance";
import { travelFor } from "./travel";
import { activePeril, hazardEffect } from "./voyageHazards";
import { cadetBranches, cadetMood, cadetTribute, nextTributeDay } from "./cadets";
import { cadetAppealEffect } from "./cadetAppeals";
import { allRivals, rivalRenown, RIVAL_GRACE_DAYS } from "./rivals";
import { renown } from "./renown";
import { currentCondition } from "./livingWorld";
import { registries } from "../registries/registry";
import { rivalMoveConsequence } from "./rivalMoves";
import { activeSteward, householdSpan, householdStrain, stewardManages } from "./stewardship";
import { FEUD_PRIORITY, pactActive, rivalHostility, rivalStance } from "./rivalCampaigns";

export type DeskSection = "decision" | "report" | "rival";
export interface DeskItem {
  id: string;
  section: DeskSection;
  title: string;
  detail: string;
  /** Screen that handles it; absent when the card is answered on the desk itself. */
  view?: string;
  /** Link wording for that screen. */
  action?: string;
  urgent?: boolean;
}

const LOAN_WARNING_DAYS = 5;
const STRESS_WARNING = 70;
const names = (list: Character[]) => list.map((c) => c.name).join(", ");

export function morningDesk(e: EstateState, party: Character[]): DeskItem[] {
  const items: DeskItem[] = [];
  const add = (item: DeskItem) => items.push(item);

  // --- Decisions waiting on the player ---
  const move = e.rivalMoves?.pending;
  if (move) add({ id: "rival-challenge", section: "decision", urgent: e.day >= move.dueDay, title: move.name, detail: `${registries.get("rivals", move.rivalId)?.name ?? move.rivalId} targets ${move.targetName}. Answer through Day ${move.dueDay}; otherwise ${rivalMoveConsequence(move)}.`, view: "politics", action: "Answer the rival" });
  const appeal = e.cadetAppeals?.pending;
  if (appeal) add({ id: "cadet-appeal", section: "decision", urgent: e.day >= appeal.dueDay, title: appeal.name, detail: `${appeal.branchName} asks for your help. Answer through Day ${appeal.dueDay}; silence means ${cadetAppealEffect(appeal, "refuse")}.`, view: "family", action: "Answer your kin" });
  const raid = e.defense?.pending;
  if (raid) add({ id: "raid", section: "decision", urgent: true, title: "Raiders at the gates", detail: `A ${raid.who} with ${raid.foes.length} foes threatens the manor. Sleeping leaves the household to hold alone.`, view: "manor", action: "Go to the manor" });

  const peril = activePeril(e), fallback = peril?.options.find((o) => o.id === peril.defaultId);
  if (peril) add({ id: "voyage-peril", section: "decision", urgent: true, title: peril.name, detail: `Your vessel needs orders today. Answer in the card above${fallback ? `; without orders the crew will ${fallback.label.charAt(0).toLowerCase()}${fallback.label.slice(1)} (${hazardEffect(e, fallback)})` : ""}.` });

  const event = householdEvents().find((x) => x.id === e.pendingEvent?.id);
  if (event && e.pendingEvent?.day === e.day && eventEligible(e, event)) add({ id: "visitor", section: "decision", title: event.name, detail: "A caller waits at the gate. Answer in the card above, or let the day pass." });

  const tavern = tavernFor(e);
  if (tavern.demand) add({ id: "tavern-demand", section: "decision", urgent: true, title: "The Knuckle wants its money", detail: `Collectors demand ${tavern.demand.amount}g by Day ${tavern.demand.dueDay}.`, view: "tavern", action: "Meet the collector" });
  else if (tavern.invitation && tavern.invitation.expiresDay >= e.day && tavern.invitation.roundsLeft > 0) add({ id: "tavern-invite", section: "decision", title: "A sealed tavern invitation", detail: `${tavern.invitation.roundsLeft} wagers in the back room, valid through Day ${tavern.invitation.expiresDay}.`, view: "tavern", action: "Visit the back room" });

  const ambushed = caravanState(e).orders.filter((o) => o.ambushPending && !o.escortOutcome);
  if (ambushed.length) add({ id: "caravan-ambush", section: "decision", urgent: true, title: "Caravan under attack", detail: `${ambushed.length} escorted shipment${ambushed.length > 1 ? "s wait" : " waits"} for your answer: fight, yield or recall.`, view: "caravans", action: "Open caravan trade" });

  const loan = e.lending?.loan;
  if (loan && loan.dueDay - e.day <= LOAN_WARNING_DAYS) add({ id: "loan-due", section: "decision", urgent: loan.owed > e.gold, title: "Loan falling due", detail: `${loan.owed}g is owed by Day ${loan.dueDay}; you hold ${e.gold}g.`, view: "exchange", action: "See the moneylender" });

  const ready = allQuests().filter((q) => e.quests?.[q.id] && e.quests[q.id]?.claimedDay === undefined && questReady(e, q));
  if (ready.length) add({ id: "quests-ready", section: "decision", title: "Quest rewards to claim", detail: ready.map((q) => q.name).join(", "), view: "quests", action: "Open the quest journal" });

  if (overloaded(e)) add({ id: "overloaded", section: "decision", title: "Packs are overfull", detail: `${itemsCarried(e)} of ${packCapacity(e)} carried. You cannot set out on journeys until you sell or store goods.`, view: "market", action: "Go to the market" });

  const head = party[0];
  if (head && party.length > 1 && lifeStage(head) !== "adult" && lifeStage(head) !== "young" && !e.dynasty?.designatedHeirId) add({ id: "heir", section: "decision", title: "No heir is named", detail: `${head.name} is growing old and the succession law will choose unless you do.`, view: "family", action: "Review the family" });

  const untaught = party.filter((c) => isChild(c) && c.age >= UPBRINGING_MIN_AGE && !e.upbringing?.[c.id]);
  if (untaught.length) add({ id: "upbringing", section: "decision", title: "Children without lessons", detail: `${names(untaught)} could begin an upbringing this year.`, view: "family", action: "Choose lessons" });

  const holdings = governanceFor(e).holdings;
  const restless = allTerritories().filter((t) => (holdings[t.id]?.unrest ?? 0) >= UNREST_STRIKE - 15);
  if (restless.length) add({ id: "unrest", section: "decision", urgent: restless.some((t) => (holdings[t.id]?.unrest ?? 0) >= UNREST_STRIKE), title: "Unrest on your lands", detail: restless.map((t) => `${t.name} (${holdings[t.id]?.unrest ?? 0})`).join(", ") + `. Income stops at ${UNREST_STRIKE}.`, view: "politics", action: "Govern your lands" });

  const harvest = farms().filter((f) => (farmingFor(e).holdings[f.id]?.stock ?? 0) > 0);
  if (harvest.length) add({ id: "harvest", section: "decision", title: "Harvest in the stores", detail: harvest.map((f) => `${farmingFor(e).holdings[f.id]?.stock ?? 0}× ${f.name}`).join(", "), view: "farming", action: "Sell the harvest" });

  const strain = householdStrain(e, party);
  if (strain) add({ id: "household-strain", section: "decision", title: "The household is stretched thin", detail: `${party.length} people live here but ${activeSteward(e, party) ? "your steward" : "you alone"} can keep order among ${householdSpan(e, party)}. Everyone gains ${strain} stress each night${activeSteward(e, party) ? "; a more capable steward would manage more" : " until a steward is appointed"}.`, view: "assignments", action: activeSteward(e, party) ? "Review the stewardship" : "Appoint a steward" });
  const managed = stewardManages(e, party);
  const idle = party.filter((c) => !isChild(c) && !e.assignments?.[c.id] && e.stewardship?.stewardId !== c.id && !managed(c));
  if (idle.length && party.length > 1) add({ id: "idle", section: "decision", title: "Hands without evening duties", detail: `${names(idle)} ${idle.length > 1 ? "have" : "has"} no standing duty.`, view: "assignments", action: "Set assignments" });

  const strained = party.filter((c) => c.psyche.stress >= STRESS_WARNING);
  if (strained.length) add({ id: "stress", section: "decision", title: "Frayed nerves", detail: `${names(strained)} ${strained.length > 1 ? "are" : "is"} badly stressed.`, view: "bonds", action: "Spend time together" });

  // --- Reports ---
  const travel = travelFor(e);
  if (travel.voyage) add({ id: "voyage", section: "report", title: "Under way", detail: `The crossing to ${registries.get("travelRegions", travel.voyage.to)?.name ?? travel.voyage.to} lands on Day ${travel.voyage.arrivalDay}${travel.voyage.cargo ? `, carrying ${travel.voyage.cargo.quantity} crates of ${travel.voyage.cargo.name}` : ""}.`, view: "map", action: "Open the world map" });

  const hurt = party.filter((c) => c.statusEffects.some((s) => s.blocksStrenuous && s.id !== "childhood"));
  if (hurt.length) add({ id: "hurt", section: "report", title: "Unfit for hard work", detail: `${names(hurt)} cannot fight or travel until recovered.`, view: "bonds", action: "See the household" });

  const condition = currentCondition(e);
  if (condition) add({ id: "condition", section: "report", title: `Across the region: ${condition.name}`, detail: String(condition.description ?? ""), view: "log", action: "Read the chronicle" });

  const open = Object.keys(shortsOf(e)).length;
  if (loan || open) add({ id: "obligations", section: "report", title: "Standing obligations", detail: [loan ? `Loan of ${loan.owed}g due Day ${loan.dueDay}` : "", open ? `${open} short position${open > 1 ? "s" : ""} open` : ""].filter(Boolean).join(" · "), view: "investments", action: "Review investments" });

  const moving = caravanState(e).orders.filter((o) => !o.ambushPending);
  if (moving.length) add({ id: "caravans", section: "report", title: "Caravans on the road", detail: `${moving.length} shipment${moving.length > 1 ? "s" : ""}; next arrives Day ${Math.min(...moving.map((o) => o.arrivesDay))}.`, view: "caravans", action: "Open caravan trade" });

  const branches = cadetBranches(e);
  const nextBranch = [...branches].sort((a, b) => nextTributeDay(a) - nextTributeDay(b))[0];
  const estranged = branches.filter((b) => cadetMood(b) === "estranged").length;
  if (nextBranch) add({ id: "cadets", section: "report", title: "Cadet houses", detail: `${branches.length} branch${branches.length > 1 ? "es" : ""}; ${nextBranch.name} ${cadetTribute(nextBranch) ? `sends ${cadetTribute(nextBranch)}g` : "withholds its tribute"} on Day ${nextTributeDay(nextBranch)}.${estranged ? ` ${estranged} estranged.` : ""}`, view: "family", action: "Review the family" });

  e.log.filter((l) => l.day >= e.day - 1).slice(0, 5).forEach((l, i) => add({ id: `log-${i}`, section: "report", title: l.day === e.day ? "Today" : "Yesterday", detail: l.fade ? `${l.text} (the evening passes discreetly)` : l.text, view: "log", action: "Read the chronicle" }));

  // --- Rival houses: standing and saved campaign status ---
  const mine = renown(e);
  for (const r of allRivals()) {
    const theirs = rivalRenown(e, r);
    const hostility = rivalHostility(e, r.id);
    const campaign = `${rivalStance(e, r.id).name} · hostility ${hostility}/100.${pactActive(e, r.id) ? ` Pact holds through Day ${e.rivals?.[r.id]?.pactUntilDay}.` : ""}`;
    const gap = theirs - mine;
    const stance = e.day <= RIVAL_GRACE_DAYS ? `Rivals ignore a young house until Day ${RIVAL_GRACE_DAYS + 1}.` : gap > 0 ? "They outrank you, which raises your market prices." : "They trail you for now.";
    add({ id: `rival-${r.id}`, section: "rival", urgent: (gap > 0 || hostility >= FEUD_PRIORITY) && e.day > RIVAL_GRACE_DAYS, title: r.name, detail: `Renown ${theirs} against your ${mine} (${gap > 0 ? `${gap} ahead` : gap < 0 ? `${-gap} behind` : "level"}). ${stance} ${campaign}${e.rivals?.[r.id]?.lastOutcome ? ` Last encounter: ${e.rivals[r.id]?.lastOutcome}` : ""}`, view: "politics", action: "Manage rival campaign" });
  }
  return items;
}

export const deskSection = (items: DeskItem[], section: DeskSection) => items.filter((i) => i.section === section);
