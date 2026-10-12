import { useSyncExternalStore } from "react";
import { gameStore } from "../state/store";

/**
 * Ascension Engine — top-level game shell.
 * Placeholder start screen until the dual-paradigm interface (Spec §2) lands.
 */
export function GameShell() {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getState);
  const phase = state.game.phase;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.35em] text-muted-foreground">
        Ascension Engine
      </p>
      <h1 className="mt-4 text-5xl font-bold tracking-tight text-foreground sm:text-6xl">
        Ready to ascend
      </h1>
      <p className="mt-4 max-w-md text-sm leading-relaxed text-muted-foreground">
        The engine core is initialized and awaiting the game specification.
      </p>
      <button
        type="button"
        onClick={() =>
          gameStore.setState({
            game: { ...state.game, phase: phase === "playing" ? "menu" : "playing" },
          })
        }
        className="mt-10 inline-flex items-center justify-center rounded-md bg-primary px-8 py-3 text-sm font-semibold text-primary-foreground transition-colors hover:bg-primary/90"
      >
        {phase === "playing" ? "Pause" : "Begin"}
      </button>
      <p className="mt-6 text-xs text-muted-foreground">
        Phase: <span className="font-mono text-foreground">{phase}</span>
      </p>
    </div>
  );
}
