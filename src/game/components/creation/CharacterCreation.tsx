import { useMemo, useRef, useState, type ReactNode } from "react";
import { registries, type RegistryEntry } from "../../registries/registry";
import {
  ABILITY_KEYS, ABILITY_MAX, ABILITY_MIN, GENDER_OPTIONS, ORIENTATION_OPTIONS,
  PERSONALITY_OPTIONS, POINT_POOL, buildCharacter, computeAbilities, defaultDraft,
  pointsSpent, validateDraft, type CreationDraft,
} from "../../core/creation";
import type { Character } from "../../core/entities";
import { Portrait, fileToPortrait } from "./Portrait";

type Role = "avatar" | "servant";

const field = "w-full rounded-md border border-input bg-background/60 px-3 py-2 text-base text-foreground focus:outline-none focus:ring-2 focus:ring-ring";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-border bg-card/70 p-5">
      <h3 className="mb-4 text-sm font-bold uppercase text-primary">{title}</h3>
      {children}
    </section>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-sm text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}

function EntrySelect({ value, onChange, entries, groupBy, allowNone }: {
  value: string | null; onChange: (v: string | null) => void; entries: RegistryEntry[];
  groupBy?: string; allowNone?: string;
}) {
  const groups = groupBy
    ? Object.entries(entries.reduce<Record<string, RegistryEntry[]>>((acc, e) => {
        const g = String(e[groupBy] ?? "other"); (acc[g] ??= []).push(e); return acc;
      }, {}))
    : null;
  return (
    <select className={field} value={value ?? ""} onChange={(e) => onChange(e.target.value || null)}>
      {allowNone && <option value="">{allowNone}</option>}
      {groups
        ? groups.map(([g, es]) => (
            <optgroup key={g} label={g.replace(/-/g, " ").toUpperCase()}>
              {es.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </optgroup>
          ))
        : entries.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
    </select>
  );
}

function fmtMods(e: RegistryEntry | undefined, key = "abilityModifiers") {
  const m = (e?.[key] as Record<string, number | boolean>) ?? {};
  const parts = Object.entries(m).map(([k, v]) =>
    typeof v === "number" ? `${v > 0 ? "+" : ""}${v} ${k}` : k);
  return parts.length ? parts.join(", ") : "No modifiers";
}

function CharacterEditor({ role, draft, set }: {
  role: Role; draft: CreationDraft; set: (d: CreationDraft) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  const races = registries.all("races");
  const backgrounds = registries.all("backgrounds");
  const classes = registries.all("classes").filter((c) => c.tier === "base");
  const traits = registries.all("traits");
  const bonuses = traits.filter((t) => t.kind === "bonus");
  const flaws = traits.filter((t) => t.kind === "flaw");
  const species = registries.get("races", draft.species);
  const bg = registries.get("backgrounds", draft.backgroundId);
  const cls = registries.get("classes", draft.classId);
  const finals = computeAbilities(draft);
  const spent = pointsSpent(draft.allocation);
  const up = <K extends keyof CreationDraft>(k: K, v: CreationDraft[K]) => set({ ...draft, [k]: v });
  const ap = <K extends keyof CreationDraft["appearance"]>(k: K, v: CreationDraft["appearance"][K]) =>
    set({ ...draft, appearance: { ...draft.appearance, [k]: v } });

  const randomize = () => {
    const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)]!;
    const hex = () => "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0");
    set({
      ...draft,
      species: pick(races).id,
      backgroundId: pick(backgrounds).id,
      classId: pick(classes).id,
      bonusTraitId: role === "servant" ? draft.bonusTraitId : pick(bonuses).id,
      appearance: {
        ...draft.appearance,
        skinTone: pick(["#f1d3b8", "#d9a982", "#b07a52", "#7a4e30", "#4a2f20", "#9cb6a0", "#8d8fc4", "#c9c2d8"]),
        hairColor: hex(), eyeColor: hex(),
        hairStyle: pick(["short", "long", "braided", "shaved", "wild"] as const),
        build: pick(["slight", "average", "athletic", "heavy"] as const),
      },
      personalityTraits: [pick(PERSONALITY_OPTIONS), pick(PERSONALITY_OPTIONS)].filter((v, i, a) => a.indexOf(v) === i),
    });
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[280px_1fr]">
      {/* Portrait column */}
      <div className="space-y-4">
        <div className="overflow-hidden rounded-lg border-2 border-primary/40 bg-card">
          <Portrait portrait={draft.portrait} appearance={draft.appearance} species={draft.species} className="aspect-[5/6] w-full" />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={() => up("portrait", { kind: "generated" })}
            className={`rounded-md border px-3 py-2 text-sm ${draft.portrait.kind === "generated" ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
            Generated
          </button>
          <button type="button" onClick={() => fileRef.current?.click()}
            className={`rounded-md border px-3 py-2 text-sm ${draft.portrait.kind === "custom" ? "border-primary bg-primary/15 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>
            Upload image
          </button>
        </div>
        <input ref={fileRef} type="file" accept="image/*" className="hidden" onChange={async (e) => {
          const file = e.target.files?.[0];
          if (file) up("portrait", { kind: "custom", dataUrl: await fileToPortrait(file) });
          e.target.value = "";
        }} />
        <p className="text-sm text-muted-foreground">
          The generated portrait follows species and appearance choices. Uploaded images are kept with your save.
        </p>
        <button type="button" onClick={randomize}
          className="w-full rounded-md border border-accent bg-accent/30 px-3 py-2 text-sm text-accent-foreground hover:bg-accent/50">
          Randomize
        </button>
      </div>

      <div className="space-y-5">
        <Section title="Identity">
          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Name"><input className={field} value={draft.name} maxLength={40}
              placeholder={role === "avatar" ? "Your name" : "Servant's name"} onChange={(e) => up("name", e.target.value)} /></Labeled>
            <Labeled label="Age"><input type="number" className={field} min={14} max={999} value={draft.age}
              onChange={(e) => up("age", Number(e.target.value) || 18)} /></Labeled>
            <Labeled label="Gender">
              <select className={field} value={draft.gender} onChange={(e) => up("gender", e.target.value)}>
                {GENDER_OPTIONS.map((g) => <option key={g}>{g}</option>)}
              </select>
            </Labeled>
            <Labeled label="Orientation">
              <select className={field} value={draft.orientation} onChange={(e) => up("orientation", e.target.value)}>
                {ORIENTATION_OPTIONS.map((g) => <option key={g}>{g}</option>)}
              </select>
            </Labeled>
          </div>
        </Section>

        <Section title="Origins">
          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label={`Species (${races.length})`}>
              <EntrySelect value={draft.species} entries={races} groupBy="category" onChange={(v) => v && up("species", v)} />
            </Labeled>
            <Labeled label="Background">
              <EntrySelect value={draft.backgroundId} entries={backgrounds} onChange={(v) => v && up("backgroundId", v)} />
            </Labeled>
            <Labeled label="Starting class">
              <EntrySelect value={draft.classId} entries={classes} onChange={(v) => v && up("classId", v)} />
            </Labeled>
          </div>
          <div className="mt-4 grid gap-3 text-sm sm:grid-cols-3">
            <p><span className="text-foreground">{String(species?.description ?? "")}</span><br />
              <span className="text-muted-foreground">{fmtMods(species)} · lifespan {String(species?.baseLifespan)}y</span></p>
            <p><span className="text-foreground">{String(bg?.description ?? "")}</span><br />
              <span className="text-muted-foreground">{fmtMods(bg)} · skills: {((bg?.startingSkills as string[]) ?? []).join(", ") || "none"}</span></p>
            <p><span className="text-foreground">{String(cls?.description ?? "")}</span><br />
              <span className="text-muted-foreground">Key: {((cls?.primary as string[]) ?? []).join(", ")}</span></p>
          </div>
        </Section>

        <Section title="Traits">
          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label="Starting bonus">
              <EntrySelect value={draft.bonusTraitId} entries={bonuses} onChange={(v) => v && up("bonusTraitId", v)} />
            </Labeled>
            <Labeled label="Flaw (optional)">
              <EntrySelect value={draft.flawId} entries={flaws} allowNone="— No flaw —"
                onChange={(v) => set({ ...draft, flawId: v, extraBonusId: v ? draft.extraBonusId : null })} />
            </Labeled>
            <Labeled label="Second bonus (needs a flaw)">
              <select className={field} disabled={!draft.flawId} value={draft.extraBonusId ?? ""}
                onChange={(e) => up("extraBonusId", e.target.value || null)}>
                <option value="">— None —</option>
                {bonuses.filter((b) => b.id !== draft.bonusTraitId).map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </Labeled>
          </div>
          <ul className="mt-3 space-y-1 text-sm text-muted-foreground">
            {[draft.bonusTraitId, draft.flawId, draft.extraBonusId].filter(Boolean).map((id) => {
              const t = registries.get("traits", id!);
              return <li key={id}><span className={t?.kind === "flaw" ? "text-destructive" : "text-primary"}>{t?.name}</span> — {String(t?.description)} ({fmtMods(t, "effects")})</li>;
            })}
          </ul>
        </Section>

        <Section title={`Abilities — ${POINT_POOL - spent} points left`}>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ABILITY_KEYS.map((k) => {
              const base = 10 + draft.allocation[k];
              const setA = (d: number) => {
                const n = base + d;
                if (n < ABILITY_MIN || n > ABILITY_MAX || (d > 0 && spent >= POINT_POOL)) return;
                up("allocation", { ...draft.allocation, [k]: draft.allocation[k] + d });
              };
              return (
                <div key={k} className="flex items-center justify-between rounded-md border border-border px-3 py-2">
                  <span className="capitalize">{k}</span>
                  <div className="flex items-center gap-2">
                    <button type="button" aria-label={`Lower ${k}`} onClick={() => setA(-1)} className="h-7 w-7 rounded border border-border hover:border-primary">−</button>
                    <span className="w-8 text-center font-display text-lg text-primary">{finals[k]}</span>
                    <button type="button" aria-label={`Raise ${k}`} onClick={() => setA(1)} className="h-7 w-7 rounded border border-border hover:border-primary">+</button>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="mt-2 text-sm text-muted-foreground">Lowering a score below 10 gives back a point. Totals include species, background and trait modifiers.</p>
        </Section>

        <Section title="Appearance">
          <div className="grid gap-4 sm:grid-cols-3">
            <Labeled label="Skin"><input type="color" className="h-10 w-full rounded border border-input bg-transparent" value={draft.appearance.skinTone} onChange={(e) => ap("skinTone", e.target.value)} /></Labeled>
            <Labeled label="Hair"><input type="color" className="h-10 w-full rounded border border-input bg-transparent" value={draft.appearance.hairColor} onChange={(e) => ap("hairColor", e.target.value)} /></Labeled>
            <Labeled label="Eyes"><input type="color" className="h-10 w-full rounded border border-input bg-transparent" value={draft.appearance.eyeColor} onChange={(e) => ap("eyeColor", e.target.value)} /></Labeled>
            <Labeled label="Hairstyle">
              <select className={field} value={draft.appearance.hairStyle} onChange={(e) => ap("hairStyle", e.target.value as never)}>
                {["short", "long", "braided", "shaved", "wild"].map((h) => <option key={h}>{h}</option>)}
              </select>
            </Labeled>
            <Labeled label="Build">
              <select className={field} value={draft.appearance.build} onChange={(e) => ap("build", e.target.value as never)}>
                {["slight", "average", "athletic", "heavy"].map((h) => <option key={h}>{h}</option>)}
              </select>
            </Labeled>
            <Labeled label="Height (cm)"><input type="number" className={field} min={20} max={400} value={draft.appearance.heightCm}
              onChange={(e) => ap("heightCm", Number(e.target.value) || 170)} /></Labeled>
          </div>
          <div className="mt-4"><Labeled label="Distinguishing features">
            <input className={field} value={draft.appearance.notes} placeholder="Scars, tattoos, freckles…" onChange={(e) => ap("notes", e.target.value)} />
          </Labeled></div>
        </Section>

        <Section title="Mind & Morals">
          <div className="grid gap-4 sm:grid-cols-2">
            <Labeled label="Alignment">
              <select className={field} value={draft.alignment} onChange={(e) => up("alignment", e.target.value as never)}>
                {["lawful", "neutral", "chaotic"].map((h) => <option key={h}>{h}</option>)}
              </select>
            </Labeled>
            <Labeled label="Morality">
              <select className={field} value={draft.morality} onChange={(e) => up("morality", e.target.value as never)}>
                {["benevolent", "pragmatic", "malevolent"].map((h) => <option key={h}>{h}</option>)}
              </select>
            </Labeled>
          </div>
          <p className="mt-4 text-sm text-muted-foreground">Personality (up to 3)</p>
          <div className="mt-2 flex flex-wrap gap-2">
            {PERSONALITY_OPTIONS.map((p) => {
              const on = draft.personalityTraits.includes(p);
              return (
                <button key={p} type="button" onClick={() => {
                  if (on) up("personalityTraits", draft.personalityTraits.filter((x) => x !== p));
                  else if (draft.personalityTraits.length < 3) up("personalityTraits", [...draft.personalityTraits, p]);
                }} className={`rounded-full border px-3 py-1 text-sm ${on ? "border-primary bg-primary/20 text-primary" : "border-border text-muted-foreground hover:text-foreground"}`}>{p}</button>
              );
            })}
          </div>
          {role === "servant" && <p className="mt-4 text-sm text-primary">Your servant is impossibly loyal: loyalty and obedience start at 100.</p>}
          <div className="mt-4"><Labeled label="Biography">
            <textarea className={`${field} min-h-24`} value={draft.biography} onChange={(e) => up("biography", e.target.value)} />
          </Labeled></div>
        </Section>
      </div>
    </div>
  );
}

export function CharacterCreation({ onComplete, onBack }: {
  onComplete: (avatar: Character, servant: Character) => void; onBack: () => void;
}) {
  const [role, setRole] = useState<Role>("avatar");
  const [drafts, setDrafts] = useState<Record<Role, CreationDraft>>(() => ({
    avatar: defaultDraft("avatar"), servant: defaultDraft("servant"),
  }));
  const errors = useMemo(() => ({
    avatar: validateDraft(drafts.avatar), servant: validateDraft(drafts.servant),
  }), [drafts]);
  const ready = !errors.avatar.length && !errors.servant.length;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-[0.35em] text-muted-foreground">The Awakening</p>
          <h1 className="mt-1 text-3xl font-bold text-foreground">Create your characters</h1>
        </div>
        <button type="button" onClick={onBack} className="text-sm text-muted-foreground hover:text-foreground">← Back</button>
      </header>

      <div className="mb-6 grid grid-cols-2 gap-2 rounded-lg border border-border bg-card/50 p-1">
        {(["avatar", "servant"] as Role[]).map((r) => (
          <button key={r} type="button" onClick={() => setRole(r)}
            className={`rounded-md px-4 py-3 text-left transition-colors ${role === r ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}>
            <span className="font-display block text-sm">{r === "avatar" ? "I · Your Avatar" : "II · Loyal Servant"}</span>
            <span className="text-sm opacity-80">{drafts[r].name || "Unnamed"}{errors[r].length ? " · incomplete" : " · ready"}</span>
          </button>
        ))}
      </div>

      <CharacterEditor key={role} role={role} draft={drafts[role]} set={(d) => setDrafts({ ...drafts, [role]: d })} />

      <footer className="sticky bottom-0 mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background/95 py-4 backdrop-blur">
        <p className="text-sm text-destructive">{[...errors.avatar.map((e) => `Avatar: ${e}`), ...errors.servant.map((e) => `Servant: ${e}`)][0] ?? ""}</p>
        <button type="button" disabled={!ready}
          onClick={() => onComplete(buildCharacter(drafts.avatar, "avatar"), buildCharacter(drafts.servant, "servant"))}
          className="rounded-md bg-primary px-8 py-3 font-display text-sm font-bold text-primary-foreground hover:bg-primary/90 disabled:opacity-40">
          Awaken
        </button>
      </footer>
    </div>
  );
}
