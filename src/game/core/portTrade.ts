/** Optional physical freight on existing passenger routes; purchase and promised sale are locked at boarding. */
import type { EstateState } from './estate';
import { registries } from '../registries/registry';
import { boardPassage, passageBlocked, travelFor, type Passage } from './travel';
import { passageTerms } from './vessels';

export function portCargoQuote(e: EstateState, id: string, quantity: number, bonus = 0) {
  const p = registries.get<Passage>('passages', id);
  if (!p?.cargo) return undefined;
  const terms = passageTerms(e, p), capacity = terms.vessel?.cargoCapacity ?? 0;
  const handling = Number.isFinite(bonus) ? Math.min(5, Math.max(0, Math.floor(bonus))) : 0;
  const cost = p.cargo.unitCost * quantity;
  const revenue = p.cargo.unitRevenue * quantity + Math.floor(p.cargo.unitRevenue * quantity * handling / 100);
  return { name: p.cargo.name, capacity, cost, revenue, fare: terms.fare, profit: revenue - cost - terms.fare };
}
export function portCargoBlocked(e: EstateState, id: string, quantity: number): string | null {
  const blocked = passageBlocked(e, id); if (blocked) return blocked;
  const q = portCargoQuote(e, id, quantity);
  if (!q) return 'No freight contract on this route.';
  if (!q.capacity) return 'Commission a cargo-capable vessel of this route’s kind first.';
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > q.capacity) return `Choose 1–${q.capacity} whole crates.`;
  if (e.gold < q.cost + q.fare) return 'Not enough gold for cargo and crossing together.';
  return null;
}
export function boardPortCargo(e: EstateState, id: string, quantity: number, bonus = 0, random: () => number = Math.random): EstateState | string {
  const blocked = portCargoBlocked(e, id, quantity); if (blocked) return blocked;
  const q = portCargoQuote(e, id, quantity, bonus); if (!q) return 'No freight contract on this route.';
  const boarded = boardPassage(e, id, random); if (typeof boarded === 'string') return boarded;
  const travel = travelFor(boarded), voyage = travel.voyage;
  if (!voyage) return 'No passage is underway.';
  return { ...boarded, gold: boarded.gold - q.cost,
    travel: { ...travel, voyage: { ...voyage, cargo: { name: q.name, quantity, cost: q.cost, revenue: q.revenue } } },
    log: [{ day: e.day, text: `Loaded ${quantity} crates of ${q.name} for ${q.cost} gold; contracted payment ${q.revenue} gold on arrival.` }, ...boarded.log].slice(0, 60) };
}
