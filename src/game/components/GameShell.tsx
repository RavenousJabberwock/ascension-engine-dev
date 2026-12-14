import { useEffect, useState, useSyncExternalStore } from "react";
import { gameStore } from "../state/store";
import { bootstrapRegistries } from "../registries/bootstrap";
import { CharacterCreation } from "./creation/CharacterCreation";
import { PlayScreen } from "./play/PlayScreen";
import { newEstate } from "../core/estate";
import { loadFromBrowser, type SaveFile } from "../persistence/save";
import { adoptModPacks, loadModLibrary } from "../core/mods";
import { ModManager } from "./play/ModManager";
import { Button } from "@/components/ui/button";

bootstrapRegistries();

/** Ascension Forge — top-level game shell: title → Awakening → party overview. */
export function GameShell() {
  const state = useSyncExternalStore(gameStore.subscribe, gameStore.getState, gameStore.getState);
  const phase = state.game.phase;
  const setPhase = (p: typeof phase) => gameStore.setState({ game: { ...state.game, phase: p } });
  const [saved, setSaved] = useState<SaveFile | null>(null);
  const [modsReady, setModsReady] = useState(false);
  const [modsOpen, setModsOpen] = useState(false);
  useEffect(() => { loadModLibrary(); setModsReady(true); }, []);
  useEffect(() => { try { setSaved(loadFromBrowser()); } catch { setSaved(null); } }, [phase]);
  const resume = () => {
    if (!saved?.estate || !saved.partyIds) return;
    adoptModPacks(saved.mods);
    gameStore.setState({
      game: { ...saved.gameState, phase: "playing" },
      characters: Object.fromEntries(saved.characters.map((c) => [c.id, c])),
      partyIds: saved.partyIds, world: saved.world, simDay: saved.simDay, estate: saved.estate,
    });
  };

  if (!modsReady) return <main className="flex min-h-screen items-center justify-center bg-background px-6 text-center text-muted-foreground"><p>Loading Ascension Forge and installed mods…</p></main>;

  if (modsOpen) return <main className="min-h-screen bg-background px-4 py-8 sm:px-8"><div className="mx-auto max-w-5xl"><Button variant="outline" onClick={() => setModsOpen(false)}>Back to title</Button><div className="mt-6"><ModManager /></div></div></main>;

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
              estate: newEstate([avatar.id, servant.id]),
            })
          }
        />
      </div>
    );
  }

  if (phase === "playing" && state.estate && state.partyIds.length) {
    return <PlayScreen state={state} />;
  }

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background px-6 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.35em] text-muted-foreground">A sandbox of power</p>
      <h1 className="mt-4 text-5xl font-bold text-primary sm:text-6xl">Ascension Forge</h1>
      <p className="mt-4 max-w-md text-muted-foreground">
        Shape yourself and one impossibly loyal servant, then claim a crumbling manor and rise.
      </p>
      <button type="button" onClick={() => setPhase("creation")}
        className="mt-10 rounded-md bg-primary px-10 py-3 font-display text-sm font-bold text-primary-foreground hover:bg-primary/90">
        {saved?.estate ? "Begin a new Awakening" : "Begin the Awakening"}
      </button>
      {saved?.estate && (
        <button type="button" onClick={resume} className="mt-4 rounded-md border border-primary px-10 py-3 text-sm text-primary hover:bg-primary/10">
          Continue · Day {saved.estate.day}
        </button>
      )}
      <Button variant="ghost" className="mt-5" onClick={() => setModsOpen(true)}>Mods & scripts</Button>
    </div>
  );
}
