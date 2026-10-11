/**
 * Ascension Engine — psychological combat, morale & recall (Spec §5).
 */

import { RECALL_STRAIN, type Character, type StatusEffect } from "./entities";

export interface Combatant {
  characterId: string;
  side: "attackers" | "defenders";
  morale: number;
  fleeing: boolean;
  escaped: boolean;
}

export interface CombatState {
  id: string;
  round: number;
  combatants: Combatant[];
  /** Morale below this triggers escape attempts. */
  moraleBreakThreshold: number;
}

export const DEFAULT_BREAK_THRESHOLD = 25;

/** Morale check: entities below threshold try to break formation and flee. */
export function checkMorale(combat: CombatState): CombatState {
  return {
    ...combat,
    combatants: combat.combatants.map((c) =>
      !c.escaped && c.morale < combat.moraleBreakThreshold ? { ...c, fleeing: true } : c,
    ),
  };
}

/** Attempt to block a fleeing combatant; success depends on opposed checks. */
export function attemptEscapeBlock(
  combat: CombatState,
  escapeeId: string,
  blockSucceeds: boolean,
): CombatState {
  return {
    ...combat,
    combatants: combat.combatants.map((c) =>
      c.characterId === escapeeId && c.fleeing
        ? { ...c, escaped: !blockSucceeds, fleeing: blockSucceeds }
        : c,
    ),
  };
}

/**
 * Recall Nexus: instantly teleports the user out of any situation to their
 * independently-set anchor, inflicting 1–3 days of Severe Strain.
 */
export function useRecallNexus(
  character: Character,
  random: () => number = Math.random,
): { character: Character; anchorId: string } {
  if (!character.recallAnchorId) {
    throw new Error(`Recall Nexus failed: ${character.name} has no anchor set.`);
  }
  const strainDays = 1 + Math.floor(random() * 3);
  const strain: StatusEffect = { ...RECALL_STRAIN, daysRemaining: strainDays };
  return {
    character: { ...character, statusEffects: [...character.statusEffects, strain] },
    anchorId: character.recallAnchorId,
  };
}

/** Whether a character can attempt combat/travel right now. */
export function canPerformStrenuous(character: Character): boolean {
  return !character.statusEffects.some((e) => e.blocksStrenuous && (e.daysRemaining ?? 1) > 0);
}
