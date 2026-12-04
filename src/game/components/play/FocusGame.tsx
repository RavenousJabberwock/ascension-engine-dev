import { useEffect, useRef, useState } from "react";
import { FOCUS_ROUNDS, boostedChance, focusBonus, inZone } from "../../core/minigames";

const FLAVOUR: Record<string, string> = {
  might: "Swing when the marker hits the gold mark.",
  agility: "Dash at just the right moment.",
  intellect: "Tighten the joint when it lines up.",
  willpower: "Release the spell at the peak of focus.",
  charisma: "Land the line when the crowd leans in.",
};

/** Accessible timing mini-game: press Space/Enter or tap Strike. Relaxed mode slows the marker and widens the target. */
export function FocusGame({ ability, base, onDone, onCancel }: { ability: string; base: number; onDone: (bonus: number) => void; onCancel: () => void }) {
  const [relaxed, setRelaxed] = useState(false);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [hits, setHits] = useState(0);
  const [last, setLast] = useState("");
  const [target, setTarget] = useState(() => 30 + Math.random() * 40);
  const dir = useRef(1);
  const half = relaxed ? 14 : 8;
  const speed = relaxed ? 0.6 : 1.4;
  const done = round >= FOCUS_ROUNDS;

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setPos((p) => {
      let n = p + dir.current * speed;
      if (n >= 100 || n <= 0) { dir.current *= -1; n = Math.max(0, Math.min(100, n)); }
      return n;
    }), 16);
    return () => clearInterval(id);
  }, [done, speed]);

  const strike = () => {
    if (done) return;
    const hit = inZone(pos, target, half);
    setHits((h) => h + (hit ? 1 : 0));
    setLast(hit ? "Hit!" : "Missed.");
    setRound((r) => r + 1);
    setTarget(20 + Math.random() * 60);
  };

  const bonus = focusBonus(hits);
  return (
    <div className="mt-3 rounded-md border border-primary/50 bg-background/60 p-3" role="group" aria-label="Timing mini-game">
      <p className="text-xs text-muted-foreground">{FLAVOUR[ability] ?? "Strike on the gold mark."} Press Space or Enter, or tap Strike. Round {Math.min(round + 1, FOCUS_ROUNDS)} of {FOCUS_ROUNDS}.</p>
      <div className="relative mt-2 h-6 overflow-hidden rounded bg-secondary" aria-hidden="true">
        <div className="absolute inset-y-0 bg-primary/40" style={{ left: `${target - half}%`, width: `${half * 2}%` }} />
        <div className="absolute inset-y-0 w-1 bg-foreground" style={{ left: `${pos}%` }} />
      </div>
      <p className="mt-1 text-xs" aria-live="polite">{last} {hits} hit{hits === 1 ? "" : "s"} · bonus +{bonus}% · chance {boostedChance(base, bonus)}%</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!done ? (
          <button type="button" autoFocus className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground" onClick={strike}>Strike</button>
        ) : (
          <button type="button" autoFocus className="rounded-md bg-primary px-3 py-1.5 text-sm text-primary-foreground" onClick={() => onDone(bonus)}>Finish the job (+{bonus}%)</button>
        )}
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={relaxed} onChange={(e) => setRelaxed(e.target.checked)} /> Relaxed (slower, wider)</label>
        <button type="button" className="text-xs underline" onClick={() => onDone(0)}>Skip (no bonus)</button>
        <button type="button" className="text-xs underline" onClick={onCancel}>Cancel</button>
      </div>
    </div>
  );
}
