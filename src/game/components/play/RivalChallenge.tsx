import { Swords } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import { registries } from "../../registries/registry";
import { rivalCounterSetback, rivalMoveConsequence, rivalResponseBlocked, respondToRival, type RivalResponse } from "../../core/rivalMoves";

export function RivalChallenge({ estate, update }: { estate: EstateState; update: (e: EstateState | string) => void }) {
  const move = estate.rivalMoves?.pending;
  if (!move) return <p className="text-sm text-muted-foreground">No rival challenge awaits an answer. After the first month, rival houses may move against your lands, alliances or rising renown. Challenges are at least 14 days apart.</p>;
  const responses: { id: RivalResponse; label: string; detail: string }[] = [
    { id: "counter", label: "Expose the maneuver · 10 influence", detail: `Prevent the damage and reduce this rival’s renown by ${rivalCounterSetback(move)}.${move.reckoning ? " End the vendetta: hostility resets to 25." : " The exposed rival gains 15 hostility."}` },
    { id: "negotiate", label: "Mediate a settlement · 60g", detail: "Prevent the damage and remove 10 hostility without weakening the rival." },
    { id: "refuse", label: "Refuse to yield · Free", detail: `Accept the consequence now: ${rivalMoveConsequence(move)}. +5 hostility.` },
  ];
  return <section aria-label="Rival challenge" className="rounded-lg border border-primary/40 bg-card p-4 sm:p-5">
    <p className="flex items-center gap-2 text-sm text-primary"><Swords size={18} />{registries.get("rivals", move.rivalId)?.name ?? move.rivalId} · {move.reckoning ? "Vendetta reckoning" : "Rival maneuver"}{move.stance ? ` · ${move.stance}` : ""}</p>
    <h2 className="mt-2 text-xl text-primary">{move.name}</h2>
    <p className="mt-2 text-sm text-muted-foreground">{move.description}</p>
    <p className="mt-2 text-sm">Target: {move.targetName}. Answer through Day {move.dueDay}. If unanswered, {rivalMoveConsequence(move)} takes effect at the following dawn (+10 hostility).</p>
    <div className="mt-4 grid gap-3 lg:grid-cols-3">{responses.map(response => {
      const blocked = rivalResponseBlocked(estate, response.id);
      return <div key={response.id} className="min-w-0 rounded-md border border-border p-3">
        <Button className="h-auto w-full whitespace-normal py-2" variant="secondary" disabled={Boolean(blocked)} onClick={() => update(respondToRival(estate, response.id))}>{response.label}</Button>
        <p className="mt-2 text-sm text-muted-foreground">{response.detail}</p>
        {blocked && <p className="mt-1 text-xs text-muted-foreground">{blocked}</p>}
      </div>;
    })}</div>
    <p className="mt-3 text-xs text-muted-foreground">Damage is locked when issued; later stance changes do not alter this challenge. Your answer and its outcome are saved. Ordinary morning visitors remain separate; they still pass without penalty.</p>
  </section>;
}