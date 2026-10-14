import { useSyncExternalStore } from "react";
import { gameStore } from "../state/store";
import { bootstrapRegistries } from "../registries/bootstrap";
import { registries } from "../registries/registry";
import { CharacterCreation } from "./creation/CharacterCreation";
import { Portrait } from "./creation/Portrait";

bootstrapRegistries();

/** Ascension Engine — top-level game shell: title → Awakening → party overview. */
export function GameShell() {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getState, gameStore.getState);
  const phase = state.game.phase;
  const setPhase = (p: typeof phase) => gameStore.setState({ game: { ...state.game, phase: p } });

  if (phase === "creation") {
    return (
      <div className="min-h-screen bg-background">
        <CharacterCreation
          onBack={() => setPhase("menu")}
          onComplete={(avatar, servant) =>
            gameStore.setState({
              characters: { [avatar.id]: avatar, [servant.id]: servant },
              partyIds: [avatar.id, servant.id],
              game: { ...state.game, phase: "playing" },
            })
          }
        />
      </div>
    );
  }

  const party = state.partyIds.map((id) => state.characters[id]).filter((c): c is NonNullable<typeof c> => Boolean(c));

  if (phase === "playing" && party.length) {
    return (
      <div className="mx-auto min-h-screen max-w-4xl px-4 py-12">
        <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">Awakened</p>
        <h1 className="mt-2 text-3xl font-bold text-foreground">Your party</h1>
        <div className="mt-8 grid gap-6 sm:grid-cols-2">
          {party.map((c) => (
            <div key={c.id} className="flex gap-4 rounded-lg border border-border bg-card p-4">
              <Portrait portrait={c.portrait} appearance={c.appearance} species={c.species} className="h-32 w-28 shrink-0 rounded border border-primary/40" />
              <div className="text-sm">
                <h2 className="text-lg text-primary">{c.name}</h2>
                <p className="text-muted-foreground">
                  {registries.get("races", c.species)?.name} · {Object.keys(c.classes).map((k) => registries.get("classes", k)?.name).join(", ")}
                </p>
                <p className="mt-2 text-muted-foreground">
                  Traits: {c.traitIds.map((t) => registries.get("traits", t)?.name).join(", ")}
                </p>
                <p className="text-muted-foreground">Loyalty {c.psyche.loyalty} · Lifespan {c.maxLifespan}y</p>
              </div>
            </div>
          ))}
        </div>
        <p className="mt-8 text-muted-foreground">Your dilapidated manor awaits. The town and manor come next.</p>
        <button type="button" onClick={() => { gameStore.reset(); }} className="mt-6 text-sm text-muted-foreground hover:text-foreground">Start over</button>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.35em] text-muted-foreground">A sandbox of power</p>
      <h1 className="mt-4 text-5xl font-bold text-primary sm:text-6xl">Ascension Engine</h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        Shape yourself and one impossibly loyal servant, then claim a crumbling manor and rise.
      </p>
      <button type="button" onClick={() => setPhase("creation")}
        className="mt-10 rounded-md bg-primary px-10 py-3 font-display text-sm font-bold text-primary-foreground hover:bg-primary/90">
        Begin the Awakening
      </button>
    </div>
  );
}
