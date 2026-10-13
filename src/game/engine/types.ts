/**
 * Ascension Engine — core type definitions.
 * Extend these as the game spec lands.
 */

export type GamePhase = "boot" | "menu" | "creation" | "playing" | "paused" | "gameover";

export interface GameTime {
  /** Seconds elapsed since the run started. */
  elapsed: number;
  /** Delta time of the last tick, in seconds. */
  delta: number;
  /** Total ticks processed. */
  tick: number;
}

export interface GameState {
  phase: GamePhase;
  time: GameTime;
  score: number;
}

export const initialGameState: GameState = {
  phase: "menu",
  time: { elapsed: 0, delta: 0, tick: 0 },
  score: 0,
};
