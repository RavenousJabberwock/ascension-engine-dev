/** Optional skill mini-games. Pure scoring so balance stays testable. */
export const FOCUS_ROUNDS = 3;
export const FOCUS_BONUS_PER_HIT = 8;
export const FOCUS_PERFECT_BONUS = 25;

/** Bonus success points for odd jobs from a timing mini-game: 8 per hit, 25 for a perfect run. */
export function focusBonus(hits: number, rounds = FOCUS_ROUNDS): number {
  const h = Math.max(0, Math.min(rounds, Math.floor(hits)));
  return h === rounds ? FOCUS_PERFECT_BONUS : h * FOCUS_BONUS_PER_HIT;
}

/** Job chance with a mini-game bonus; skilled play can reach 99% but never certainty. */
export function boostedChance(base: number, bonus: number): number {
  return Math.max(5, Math.min(99, base + Math.max(0, bonus)));
}

/** Is a marker position (0-100) inside a target zone centred at `center` with half-width `half`? */
export const inZone = (pos: number, center: number, half: number) => Math.abs(pos - center) <= half;

/** Small rewards never replace the underlying activity or its requirements. */
export const challengeXp = (bonus = 0) => Math.floor(Math.max(0, Math.min(25, bonus)) / 5);
export const challengePrice = (price: number, bonus = 0) => Math.max(1, price - Math.floor(price * Math.max(0, Math.min(25, bonus)) / 250));

/** Optional careful-foraging challenge: extra reagents at a gathering site (max +2). */
export function forageExtra(bonus: number): number { return bonus >= 25 ? 2 : bonus >= 8 ? 1 : 0; }
