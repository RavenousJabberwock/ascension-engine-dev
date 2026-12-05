import type { EstateState } from './estate';
import type { Character } from './entities';
import { registries } from '../registries/registry';
import { HOME_REGION, travelFor } from './travel';
import { ADULT_AGE } from './family';

export interface TavernState {
  checkedDay: number;
  invitation?: { expiresDay: number; roundsLeft: number };
  heat: number;
  profits: number;
  net: number;
  bannedUntil: number;
  demand?: { amount: number; dueDay: number };
  history: { day: number; text: string }[];
}
export const tavernRules = () => registries.get('tavern', 'back-room');
const rule = (key: string) => Number(tavernRules()?.[key] ?? 0);
export const tavernFor = (e: EstateState): TavernState => e.tavern ?? { checkedDay: 0, heat: 0, profits: 0, net: 0, bannedUntil: 0, history: [] };
export const tavernGames = () => registries.all('tavern').filter(g => typeof g['stake'] === 'number');
function record(e: EstateState, t: TavernState, text: string): EstateState {
  const entry = { day: e.day, text };
  return { ...e, tavern: { ...t, history: [entry, ...t.history].slice(0, 30) }, log: [entry, ...e.log].slice(0, 60) };
}
export function tavernAccess(e: EstateState): string | null {
  const t = tavernFor(e);
  if (e.adventure || travelFor(e).voyage || travelFor(e).regionId !== HOME_REGION) return 'Return to the home town first.';
  if (t.demand) return 'The collectors bar the tables until their demand is settled.';
  if (e.day < t.bannedUntil) return `The door is barred until Day ${t.bannedUntil}.`;
  if (!t.invitation || e.day > t.invitation.expiresDay) return 'Invitation only. Watch for a sealed note at dawn.';
  if (t.invitation.roundsLeft <= 0) return 'Your place at the tables is spent. Wait for another invitation.';
  return null;
}
/** Draw only at dawn; saved checks and settled demands never repeat on reload. */
export function advanceTavern(e: EstateState, rng = Math.random): EstateState {
  const old = tavernFor(e);
  if (old.checkedDay >= e.day) return e;
  let t: TavernState = { ...old, checkedDay: e.day, heat: Math.max(0, old.heat - rule('cooling')) };
  if (t.invitation && e.day > t.invitation.expiresDay) { const { invitation: _invite, ...rest } = t; t = rest; }
  if (t.demand && e.day >= t.demand.dueDay) {
    const taken = Math.min(e.gold, t.demand.amount);
    const { demand: _demand, invitation: _invite, ...rest } = t;
    t = { ...rest, profits: 0, heat: 0, bannedUntil: e.day + rule('banDays') };
    return record({ ...e, gold: e.gold - taken }, t, `Velvet Knuckle collectors seized ${taken}g and barred you until Day ${t.bannedUntil}. Their claim is closed.`);
  }
  if (!t.demand && !t.invitation && e.day >= rule('firstDay') && e.day >= t.bannedUntil && travelFor(e).regionId === HOME_REGION && !travelFor(e).voyage && rng() < rule('invitationChance')) {
    t = { ...t, invitation: { expiresDay: e.day + rule('invitationDays') - 1, roundsLeft: rule('rounds') } };
    return record(e, t, `A sealed note arrives: the Velvet Knuckle invites you. ${t.invitation?.roundsLeft} wagers; the door closes after Day ${t.invitation?.expiresDay}.`);
  }
  return { ...e, tavern: t };
}
export function playTavern(e: EstateState, c: Character, gameId: string, bonus = 0, rng = Math.random): EstateState | string {
  const blocked = tavernAccess(e); if (blocked) return blocked;
  if (c.age < ADULT_AGE || c.statusEffects.some(s => s.blocksStrenuous)) return 'Only a fit adult may take a seat.';
  const game = tavernGames().find(g => g.id === gameId);
  if (!game) return 'That table is closed.';
  const stake = Number(game['stake']);
  if (e.gold < stake) return `Needs ${stake}g for the stake.`;
  const t = tavernFor(e); if (!t.invitation) return 'No invitation.';
  const chance = Math.min(0.95, Number(game['chance']) + Math.max(0, Math.min(25, bonus)) / 500);
  const won = rng() < chance;
  const payout = won ? stake * Number(game['payout']) : 0;
  const profit = payout - stake;
  let next: TavernState = { ...t, invitation: { ...t.invitation, roundsLeft: t.invitation.roundsLeft - 1 }, heat: Math.min(100, t.heat + (won ? rule('heatPerWin') : 0)), profits: Math.max(0, t.profits + profit), net: t.net + profit };
  let text = `${c.name} ${won ? `won ${payout}g (${profit}g net)` : `lost ${stake}g`} at ${game.name}. ${String(game[won ? 'winLine' : 'loseLine'])}`;
  if (won && (next.heat >= rule('heatThreshold') || next.profits >= rule('profitThreshold'))) {
    next = { ...next, demand: { amount: Math.max(50, Math.ceil(next.profits * rule('demandRate'))), dueDay: e.day + rule('collectionDays') } };
    text += ` The Knuckle demands ${next.demand?.amount}g by Day ${next.demand?.dueDay}.`;
  }
  return record({ ...e, gold: e.gold + profit }, next, text);
}
export function settleTavern(e: EstateState): EstateState | string {
  const t = tavernFor(e); if (!t.demand) return 'No underworld demand is outstanding.';
  if (e.gold < t.demand.amount) return `Needs ${t.demand.amount}g to settle.`;
  const amount = t.demand.amount;
  const { demand: _demand, invitation: _invite, ...rest } = t;
  return record({ ...e, gold: e.gold - amount }, { ...rest, heat: 0, profits: 0, bannedUntil: e.day + 1 }, `You paid the Knuckle ${amount}g. ‘No hard feelings,’ says the collector. The next invitation will cost only your pride.`);
}
