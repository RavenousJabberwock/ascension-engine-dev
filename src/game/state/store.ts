/**
 * Ascension Engine — central game store.
 * Framework-agnostic observable store; React binds via useSyncExternalStore.
 */

import { initialGameState, type GameState } from "../engine/types";

type Listener = () => void;

class GameStore {
  private state: GameState = initialGameState;
  private listeners = new Set<Listener>();

  getState = (): GameState => this.state;

  setState(partial: Partial<GameState>): void {
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) listener();
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  reset(): void {
    this.state = initialGameState;
    for (const listener of this.listeners) listener();
  }
}

export const gameStore = new GameStore();
