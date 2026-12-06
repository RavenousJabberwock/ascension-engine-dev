import { Beer, Coins, Dices, DoorClosed, Flame } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { EstateState } from '../../core/estate';
import type { Character } from '../../core/entities';
import { playTavern, settleTavern, tavernAccess, tavernFor, tavernGames, tavernRules } from '../../core/tavern';
import { ADULT_AGE } from '../../core/family';
import { OptionalChallenge } from './OptionalChallenge';

export function TavernNotice({ estate, open }: { estate: EstateState; open: () => void }) {
  const t = tavernFor(estate);
  if (!t.demand && (!t.invitation || t.invitation.expiresDay < estate.day || t.invitation.roundsLeft === 0)) return null;
  return <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-l-2 border-primary bg-secondary p-4" aria-live="polite">
    <p className="text-sm">{t.demand ? `The Knuckle wants ${t.demand.amount}g by Day ${t.demand.dueDay}.` : `A sealed tavern invitation: ${t.invitation?.roundsLeft} wagers, valid through Day ${t.invitation?.expiresDay}.`}</p>
    <Button variant="outline" onClick={open}><Beer className="size-4" />{t.demand ? 'Meet the collector' : 'Visit the back room'}</Button>
  </div>;
}
export function TavernBackRoom({ estate, active, update }: { estate: EstateState; active: Character; update: (next: EstateState | string) => void }) {
  const t = tavernFor(estate);
  const blocked = tavernAccess(estate);
  const fit = active.age >= ADULT_AGE && !active.statusEffects.some(s => s.blocksStrenuous);
  return <div className="mt-5 space-y-5">
    <div className="border-b border-border pb-5">
      <h2 className="flex items-center gap-2 text-2xl text-primary"><Beer />{tavernRules()?.name}</h2>
      <p className="mt-2 text-muted-foreground">{tavernRules()?.description}</p>
      <dl className="mt-4 flex flex-wrap gap-6 text-sm">
        <div><dt className="flex items-center gap-1 text-muted-foreground"><Coins className="size-4" />Purse</dt><dd>{estate.gold}g</dd></div>
        <div><dt className="flex items-center gap-1 text-muted-foreground"><Flame className="size-4" />Underworld attention</dt><dd>{t.heat}/100</dd></div>
        <div><dt className="text-muted-foreground">Lifetime table profit</dt><dd>{t.net}g</dd></div>
        <div><dt className="text-muted-foreground">Invitation</dt><dd>{t.invitation && t.invitation.expiresDay >= estate.day ? `${t.invitation.roundsLeft} wagers · through Day ${t.invitation.expiresDay}` : 'None'}</dd></div>
      </dl>
      <p className="mt-3 text-sm text-muted-foreground">Three wins draw attention; 500g in accumulated profit can bring collectors sooner. Attention cools by 5 each dawn. All wagers use game gold only.</p>
    </div>
    {t.demand && <section className="border-l-2 border-destructive bg-secondary p-4">
      <h3 className="text-lg text-primary">A polite threat</h3>
      <p className="mt-2">“You’ve done well at our tables. Now give the house its share.”</p>
      <p className="mt-2 text-sm text-muted-foreground">{t.demand.amount}g due on Day {t.demand.dueDay}. If unpaid, collectors take up to that amount from your purse at dawn and bar you for seven days; the claim then closes. You may ignore them and accept that consequence.</p>
      <Button className="mt-3" disabled={estate.gold < t.demand.amount} onClick={() => update(settleTavern(estate))}><Coins className="size-4" />Settle · {t.demand.amount}g</Button>
    </section>}
    {blocked && <p className="flex items-center gap-2 text-sm text-muted-foreground"><DoorClosed className="size-4 shrink-0" />{blocked}</p>}
    {!fit && <p className="text-sm text-muted-foreground">Only a fit adult may take a seat.</p>}
    <div className="grid gap-4 md:grid-cols-3">
      {tavernGames().map(g => {
        const stake = Number(g['stake']);
        const disabled = Boolean(blocked) || !fit || estate.gold < stake;
        return <article key={g.id} className="flex min-w-0 flex-col rounded-md border border-border bg-card p-4">
          <Dices className="mb-3 size-8 text-primary" aria-hidden="true" />
          <h3 className="text-lg text-primary">{g.name}</h3>
          <p className="mt-2 flex-1 text-sm text-muted-foreground">{g.description}</p>
          <p className="mt-4 text-sm">Stake {stake}g · win chance {Math.round(Number(g['chance']) * 100)}%</p>
          <p className="mt-1 text-sm text-muted-foreground">Payout {stake * Number(g['payout'])}g including stake; a loss costs the stake.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button disabled={disabled} onClick={() => update(playTavern(estate, active, g.id))}><Dices className="size-4" />Wager · {stake}g</Button>
            <OptionalChallenge title="Read the table" ability="perception" reward="Up to 5 percentage points extra win chance; the stake is still at risk" disabled={disabled} onDone={bonus => update(playTavern(estate, active, g.id, bonus))} />
          </div>
        </article>;
      })}
    </div>
    <section className="border-t border-border pt-4" aria-live="polite">
      <h3 className="text-lg text-primary">Whispers & wagers</h3>
      {t.history.length === 0 ? <p className="mt-2 text-sm text-muted-foreground">No one at the tables knows your name. Yet.</p> : <ol className="mt-3 space-y-3">{t.history.map((entry, i) => <li key={`${entry.day}-${i}`} className="text-sm"><span className="text-muted-foreground">Day {entry.day} · </span>{entry.text}</li>)}</ol>}
    </section>
  </div>;
}
