import { MessageCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { EstateState } from "../../core/estate";
import type { Character } from "../../core/entities";
import { homeChatter } from "../../core/chatter";

export function HomeChatter({ estate, party, update }: { estate: EstateState; party: Character[]; update: (e: EstateState) => void }) {
  return <section className="mt-5 border-y border-border py-4" aria-label="Around the hearth">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="flex items-center gap-2 text-lg text-primary"><MessageCircle className="h-5 w-5" />Around the hearth</h2><Button variant="outline" size="sm" disabled={party.length < 2 || estate.chatter?.lastHomeDay === estate.day || Boolean(estate.adventure)} onClick={() => update(homeChatter(estate, party))}><MessageCircle />Listen to the household</Button></div>
    <ol aria-live="polite" className="mt-3 max-h-64 space-y-4 overflow-y-auto text-sm">{(estate.chatter?.conversations ?? []).slice(0, 4).map((conversation) => <li key={conversation.day}><p className="mb-1 text-xs text-muted-foreground">Day {conversation.day}</p>{conversation.lines.map((line, i) => <p key={i} className="break-words text-foreground">{line}</p>)}</li>)}</ol>
  </section>;
}