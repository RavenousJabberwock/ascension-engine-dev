import { useState } from "react";
import { Button } from "@/components/ui/button";
import { gameStore, type AscensionState } from "../../state/store";
import type { Character } from "../../core/entities";
import type { EstateState } from "../../core/estate";
import { isChild, setUpbringing, upbringings, UPBRINGING_MIN_AGE, UPBRINGING_MAX_GAIN } from "../../core/upbringing";
import { cadetBranches, cadetMissing, cadetMood, cadetTies, cadetTribute, foundCadetBranch, nextTributeDay, CADET_MIN_ENDOWMENT, CADET_MAX_ENDOWMENT, CADET_TRIBUTE_DAYS } from "../../core/cadets";
import { ADULT_AGE } from "../../core/family";
import { nextHeir } from "../../core/dynasty";
import { investmentDate } from "../../core/investments";
import { cadetGiftBlocked, sendCadetGift, CADET_GIFT_GOLD, CADET_GIFT_TIES } from "../../core/cadetAppeals";

export function DynastyDepth({ state, estate, party, flash }: {
  state: AscensionState; estate: EstateState; party: Character[]; flash: (message: string) => void;
}) {
  const [candidateId, setCandidateId] = useState("");
  const [endowment, setEndowment] = useState("200");
  const [confirmed, setConfirmed] = useState(false);
  const candidates = party.slice(1);
  const candidate = candidates.find((c) => c.id === candidateId) ?? candidates[0];
  const amount = Number(endowment);
  const blocked = cadetMissing(estate, party, candidate, amount);
  const children = party.filter(isChild);
  const branches = cadetBranches(estate);
  const head = party[0];
  const inheritors = party.slice(1).filter((c) => c.age >= ADULT_AGE && head?.kinship.childIds.includes(c.id));
  const successor = nextHeir(estate, party);
  const partitionCount = inheritors.filter((c) => c.id !== successor?.id).length + 1;
  const partitionShare = Math.floor(estate.gold / partitionCount);

  const found = () => {
    if (!candidate || !confirmed) return;
    const result = foundCadetBranch(estate, party, candidate.id, amount);
    if (typeof result === "string") return flash(result);
    gameStore.setState({
      estate: result.estate,
      partyIds: result.party.map((c) => c.id),
      characters: { ...state.characters, [result.departed.id]: { ...result.departed, isPlayer: false, isCompanion: false, equipment: {} } },
    });
    setConfirmed(false);
    flash(`${result.departed.name} has founded a cadet house.`);
  };

  return <>
    <section className="border-t border-border pt-4 space-y-3">
      <h3 className="text-primary">Childhood upbringings</h3>
      <p className="text-sm text-muted-foreground">Optional lessons grant +1 to an ability at each new year from age {UPBRINGING_MIN_AGE}, up to {UPBRINGING_MAX_GAIN} gains across childhood. Fees are paid at the new year; if gold is short, that year's lesson is missed. Changing or pausing lessons keeps previous gains. Ordinary childhood is free and never blocks adulthood.</p>
      {!children.length && <p className="text-sm text-muted-foreground">No children live in the household. Welcome a newborn to begin a new generation.</p>}
      {children.map((child) => {
        const record = estate.upbringing?.[child.id];
        const lesson = upbringings().find((l) => l.id === record?.id);
        return <div key={child.id} className="rounded-md border border-border p-3 space-y-2">
          <p className="text-sm break-words">{child.name} · age {child.age} · {record?.gained ?? 0}/{UPBRINGING_MAX_GAIN} gains</p>
          <select aria-label={`Upbringing for ${child.name}`} className="w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm" value={lesson?.id ?? ""} onChange={(ev) => {
            const next = setUpbringing(estate, child, ev.target.value || undefined);
            if (typeof next === "string") return flash(next);
            gameStore.setState({ estate: next });
          }}>
            <option value="">Ordinary childhood · free</option>
            {upbringings().map((l) => <option key={l.id} value={l.id}>{l.name} · +1 {l.ability} · {l.yearlyCost}g/year</option>)}
          </select>
          <p className="text-xs text-muted-foreground">{lesson?.description ?? "No special tuition planned."}{child.age < UPBRINGING_MIN_AGE ? ` Lessons begin when ${child.name} turns ${UPBRINGING_MIN_AGE}.` : ""}</p>
        </div>;
      })}
    </section>
    <section className="border-t border-border pt-4 space-y-3">
      <h3 className="text-primary">Cadet houses</h3>
      <p className="text-sm text-muted-foreground">An adult child or sibling of the head can leave permanently with an endowment of {CADET_MIN_ENDOWMENT}–{CADET_MAX_ENDOWMENT}g. They stop working and travelling with the household, free a bed, and return worn gear to the pack. Every {CADET_TRIBUTE_DAYS} days a cordial branch sends 5% of its endowment as tribute. Devoted kin (ties ≥30) send 25% more; estranged kin (ties ≤−30) withhold tribute. A relative whose spouse still lives here cannot leave voluntarily.</p>
      {estate.dynasty?.lawId === "partition" && <div className="rounded-md border border-border p-3 text-sm space-y-1">
        <p>Partitioned inheritance is active.</p>
        <p>At today's purse value, each departing adult child would receive {partitionShare}g, shared with {successor?.name ?? "the successor"} who stays. The other adult children leave as branches. Minors remain, and all property and investments stay with the successor.</p>
        <p className="text-muted-foreground text-xs">This is a current-purse illustration, not a guaranteed inheritance. Survivors and the purse are determined at death.</p>
      </div>}
      {!!candidates.length && <div className="space-y-2">
        <label className="block text-sm">Branch founder
          <select aria-label="Branch founder" className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm mt-1" value={candidate?.id ?? ""} onChange={(ev) => { setCandidateId(ev.target.value); setConfirmed(false); }}>
            {candidates.map((c) => <option key={c.id} value={c.id}>{c.name} · age {c.age}</option>)}
          </select>
        </label>
        <label className="block text-sm">Endowment (gold)
          <input aria-label="Endowment (gold)" type="number" min={CADET_MIN_ENDOWMENT} max={CADET_MAX_ENDOWMENT} step="1" className="block w-full rounded-md border border-border bg-background px-2 py-1.5 text-sm mt-1" value={endowment} onChange={(ev) => { setEndowment(ev.target.value); setConfirmed(false); }} />
        </label>
        <p className="text-xs text-muted-foreground">{blocked ?? `${candidate?.name} will leave permanently. Expected tribute: ${Math.round(amount * 0.05)}g every ${CADET_TRIBUTE_DAYS} days.`}</p>
        {!blocked && <label className="flex items-start gap-2 text-sm"><input type="checkbox" checked={confirmed} onChange={(ev) => setConfirmed(ev.target.checked)} className="mt-1 shrink-0" />I understand that this relative leaves the playable household permanently.</label>}
        <Button variant="secondary" onClick={found} disabled={!!blocked || !confirmed}>Found cadet house</Button>
      </div>}
      {!branches.length && <p className="text-sm text-muted-foreground">No cadet houses founded yet.</p>}
      {branches.map((b) => <div key={b.id} className="rounded-md border border-border p-3 text-sm space-y-1 break-words">
        <h4 className="text-primary">{b.name}{b.titled ? " · Titled branch" : ""}</h4>
        <p>Family ties: {cadetTies(b)} · {cadetMood(b)}</p>
        <p>{b.founderName} · founded {investmentDate(b.day)}{b.partition ? " · partitioned inheritance" : ""}</p>
        <p>Branch endowment: {b.endowment}g · tribute: {cadetTribute(b)}g every {CADET_TRIBUTE_DAYS} days</p>
        <p className="text-xs text-muted-foreground">Next tribute: {investmentDate(nextTributeDay(b))}{cadetMood(b) === "estranged" ? " · withheld while estranged" : ""}</p>
        {b.lastOutcome && <p className="text-xs text-muted-foreground">Last letter: {b.lastOutcome}</p>}
        <Button variant="secondary" className="h-auto whitespace-normal py-2" disabled={Boolean(cadetGiftBlocked(estate, b.id))} onClick={() => {
          const next = sendCadetGift(estate, b.id);
          if (typeof next === "string") return flash(next);
          gameStore.setState({ estate: next });
          flash(`Gifts sent to ${b.name}.`);
        }}>Send gifts to {b.founderName} · {CADET_GIFT_GOLD}g</Button>
        <p className="text-xs text-muted-foreground">{cadetGiftBlocked(estate, b.id) ?? `Family ties +${CADET_GIFT_TIES}; one gift per day. Does not answer a pending letter.`}</p>
      </div>)}
      <p className="text-xs text-muted-foreground">Branches write home after 20 days, with letters at least 21 days apart across all branches. Full relief adds half its cost to the branch endowment; a patent of arms gives a titled branch, and a boundary feud draws in a real rival house. Gifts can mend estrangement. Branches do not own your lands, run independent families or rejoin the household.</p>
    </section>
  </>;
}
