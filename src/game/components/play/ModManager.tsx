import { useRef, useState } from "react";
import { Download, FileJson, Package, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EXAMPLE_MOD, getModLibrary, installMod, removeMod, setModEnabled } from "../../core/mods";
import { deliverFile } from "../../persistence/download";

export function ModManager({ onChanged }: { onChanged?: () => void }) {
  const [, refresh] = useState(0);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const mods = getModLibrary();
  const changed = (message: string) => { setError(""); setNotice(message); refresh(n => n + 1); onChanged?.(); };
  const importFile = async (file: File) => {
    try { const installed = installMod(await file.text()); changed(`Installed ${installed.at(-1)?.pack.name ?? "mod"}. New content is available now.`); }
    catch (cause) { setNotice(""); setError(cause instanceof Error ? cause.message : "That mod could not be installed."); }
  };
  const example = () => void deliverFile(new Blob([JSON.stringify(EXAMPLE_MOD, null, 2)], { type: "application/json" }), "ascension-forge-example-mod.json");

  return <div className="space-y-6" data-testid="mod-manager">
    <section className="rounded-lg border border-border bg-card/70 p-5">
      <h2 className="flex items-center gap-2 text-xl text-primary"><Package />Mod Workshop</h2>
      <p className="mt-2 max-w-3xl text-sm text-muted-foreground">Install JSON packs to add items, jobs, events and other registered content. Declarative scripts can react to dawn, completed jobs and battle victories. Imported JavaScript is never executed.</p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button onClick={() => fileRef.current?.click()}><FileJson />Import mod pack</Button>
        <Button variant="outline" onClick={example}><Download />Download example mod</Button>
        <input ref={fileRef} aria-label="Mod pack file" type="file" accept="application/json,.json" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importFile(file); event.target.value = ""; }} />
      </div>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {notice && <p role="status" className="mt-3 text-sm text-primary">{notice}</p>}
    </section>

    <section>
      <h3 className="text-lg text-primary">Installed packs <span className="text-sm text-muted-foreground">· {mods.filter(m => m.enabled).length} enabled</span></h3>
      {!mods.length && <p className="mt-3 text-sm text-muted-foreground">No mods installed. Download the example, then import it here to try the workflow.</p>}
      <div className="mt-3 grid gap-4 lg:grid-cols-2">{mods.map(({ pack, enabled }) => <article key={pack.id} className="rounded-lg border border-border bg-card/70 p-4" data-testid={`mod-${pack.id}`}>
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
          <div className="min-w-0"><h4 className="break-words text-foreground">{pack.name}</h4><p className="mt-1 text-xs text-muted-foreground">{pack.id} · version {pack.version}{pack.author ? ` · ${pack.author}` : ""}</p></div>
          <span className={`rounded-full border px-2 py-1 text-xs ${enabled ? "border-primary text-primary" : "border-border text-muted-foreground"}`}>{enabled ? "Enabled" : "Disabled"}</span>
        </div>
        <p className="mt-3 text-sm text-muted-foreground">{pack.description}</p>
        <p className="mt-2 text-xs text-muted-foreground">{Object.values(pack.registries ?? {}).reduce((sum, entries) => sum + (entries?.length ?? 0), 0)} content entries · {pack.scripts?.length ?? 0} scripts</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Button size="sm" variant={enabled ? "secondary" : "default"} onClick={() => { setModEnabled(pack.id, !enabled); changed(`${pack.name} ${enabled ? "disabled" : "enabled"}.`); }}>{enabled ? "Disable" : "Enable"}</Button>
          <Button size="sm" variant="outline" onClick={() => { if (window.confirm(`Remove ${pack.name}? Saves that used its content may need it reinstalled.`)) { removeMod(pack.id); changed(`${pack.name} removed.`); } }}><Trash2 />Remove</Button>
        </div>
      </article>)}</div>
    </section>

    <section className="rounded-lg border border-border bg-card/50 p-5 text-sm">
      <h3 className="text-primary">Pack format and scripting</h3>
      <p className="mt-2 text-muted-foreground">A pack has <code>format: "ascension-forge-mod"</code>, <code>formatVersion: 1</code>, metadata, optional <code>registries</code> arrays and optional <code>scripts</code>. Entry ids are automatically prefixed with the mod id, so packs add content rather than replacing base-game definitions.</p>
      <ul className="mt-3 list-disc space-y-1 pl-5 text-muted-foreground">
        <li><strong>Events:</strong> onDawn, onJobComplete, onBattleVictory.</li>
        <li><strong>Actions:</strong> addGold, addItem, restoreEnergy, changeStress and chronicle. Numeric limits and file-size limits are validated on import.</li>
        <li>References to another mod entry use its complete id, such as <code>hearthshire-gift:lucky-charm</code>. Base-game ids remain unchanged.</li>
        <li>Active packs are included in exported saves. Keep content packs enabled for saves using their entries; disabling one does not delete saved inventory or history.</li>
      </ul>
    </section>
  </div>;
}
