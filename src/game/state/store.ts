/**
 * Ascension Engine — central game store.
 * Framework-agnostic observable store; React binds via useSyncExternalStore.
 */

import { initialGameState, type GameState } from "../engine/types";
import type { Character } from "../core/entities";
import type { WorldMap } from "../core/world";
import type { EstateState } from "../core/estate";
import { restoreFrontier } from "../core/frontier";

export interface AscensionState {
  game: GameState;
  characters: Record<string, Character>;
  partyIds: string[];
  world: WorldMap | null;
  simDay: number;
  estate: EstateState | null;
}

const initialState: AscensionState = {
  game: initialGameState,
  characters: {},
  partyIds: [],
  world: null,
  simDay: 0,
  estate: null,
};

type Listener = () => void;

class GameStore {
  private state: AscensionState = initialState;
  private listeners = new Set<Listener>();

  getState = (): AscensionState => this.state;

  setState(partial: Partial<AscensionState>): void {
    if (partial.estate !== undefined) restoreFrontier(partial.estate);
    this.state = { ...this.state, ...partial };
    for (const listener of this.listeners) listener();
  }

  updateCharacter(id: string, updater: (c: Character) => Character): void {
    const existing = this.state.characters[id];
    if (!existing) return;
    this.setState({
      characters: { ...this.state.characters, [id]: updater(existing) },
    });
  }

  subscribe = (listener: Listener): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  reset(): void {
    restoreFrontier(null);
    this.state = initialState;
    for (const listener of this.listeners) listener();
  }
}

export const gameStore = new GameStore();
