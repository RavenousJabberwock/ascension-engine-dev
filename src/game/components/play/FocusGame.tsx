import { useEffect, useRef, useState } from "react";
import { FOCUS_ROUNDS, boostedChance, focusBonus, inZone } from "../../core/minigames";
import { Button } from "@/components/ui/button";

const FLAVOUR: Record<string, string> = {
  might: "Swing when the marker hits the gold mark.",
  agility: "Dash at just the right moment.",
  intellect: "Tighten the joint when it lines up.",
  willpower: "Release the spell at the peak of focus.",
  charisma: "Land the line when the crowd leans in.",
};

/** Accessible timing mini-game: press Space/Enter or tap Strike. Relaxed mode slows the marker and widens the target. */
export function FocusGame({ ability, base, reward, onDone, onCancel }: { ability: string; base?: number; reward?: string; onDone: (bonus: number) => void; onCancel: () => void }) {
  const [relaxed, setRelaxed] = useState(false);
  const [untimed, setUntimed] = useState(false);
  const [rune, setRune] = useState(0);
  const [pos, setPos] = useState(0);
  const [round, setRound] = useState(0);
  const [hits, setHits] = useState(0);
  const [last, setLast] = useState("");
  const [target, setTarget] = useState(50);
  const dir = useRef(1);
  const half = relaxed ? 14 : 8;
  const speed = relaxed ? 0.6 : 1.4;
  const done = round >= FOCUS_ROUNDS;

  useEffect(() => {
    if (done || untimed) return;
    const id = setInterval(() => setPos((p) => {
      let n = p + dir.current * speed;
      if (n >= 100 || n <= 0) { dir.current *= -1; n = Math.max(0, Math.min(100, n)); }
      return n;
    }), 16);
    return () => clearInterval(id);
  }, [done, speed, untimed]);

  const strike = (choice?: number) => {
    if (done) return;
    const hit = untimed ? choice === rune : inZone(pos, target, half);
    setHits((h) => h + (hit ? 1 : 0));
    setLast(hit ? "Hit!" : "Missed.");
    setRound((r) => r + 1);
    setTarget(20 + Math.random() * 60);
    setRune(Math.floor(Math.random() * 3));
  };

  const bonus = focusBonus(hits);
  return (
    <div className="mt-3 rounded-md border border-primary/50 bg-background/60 p-3" role="group" aria-label="Timing mini-game">
      <p className="text-sm text-primary">{reward ?? "Job success bonus"}</p>
      <p className="mt-1 text-xs text-muted-foreground">{untimed ? "Match the named rune." : FLAVOUR[ability] ?? "Strike on the gold mark."} Round {Math.min(round + 1, FOCUS_ROUNDS)} of {FOCUS_ROUNDS}.</p>
      {!untimed && <div className="relative mt-2 h-6 overflow-hidden rounded bg-secondary" aria-hidden="true">
        <div className="absolute inset-y-0 bg-primary/40" style={{ left: `${target - half}%`, width: `${half * 2}%` }} />
        <div className="absolute inset-y-0 w-1 bg-foreground" style={{ left: `${pos}%` }} />
      </div>}
      {untimed && !done && <p className="mt-3 font-medium" aria-live="polite">Rune: {["Sun", "Moon", "Star"][rune]}</p>}
      <p className="mt-1 text-xs" aria-live="polite">{last} {hits} hit{hits === 1 ? "" : "s"}{base !== undefined ? ` · bonus +${bonus}% · chance ${boostedChance(base, bonus)}%` : ""}</p>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        {!done ? (
          untimed ? ["Sun", "Moon", "Star"].map((name, i) => <Button key={name} size="sm" onClick={() => strike(i)}>{name}</Button>) : <Button type="button" autoFocus size="sm" onClick={() => strike()}>Strike</Button>
        ) : (
          <Button type="button" autoFocus size="sm" onClick={() => onDone(bonus)}>Complete activity</Button>
        )}
        <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={untimed} disabled={round > 0} onChange={(e) => setUntimed(e.target.checked)} /> Untimed</label>
        {!untimed && <label className="flex items-center gap-1 text-xs"><input type="checkbox" checked={relaxed} onChange={(e) => setRelaxed(e.target.checked)} /> Relaxed</label>}
        <Button type="button" size="sm" variant="ghost" onClick={() => onDone(0)}>Skip (no bonus)</Button>
        <Button type="button" size="sm" variant="ghost" onClick={onCancel}>Cancel</Button>
      </div>
    </div>
  );
}
