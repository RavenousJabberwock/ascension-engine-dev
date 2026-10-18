import type { Appearance, Portrait as PortraitData } from "../../core/entities";

/** Species-flavored features for the generated portrait. */
function features(species: string) {
  const s = species;
  return {
    pointedEars: /elf|drow|fairy|pixie|dryad|nymph|goblin|hobgoblin|demon|tiefling|vampire|satyr/.test(s),
    horns: /demon|tiefling|minotaur|satyr|dragon|cow|taurus/.test(s),
    animalEars: /beastkin|halfkin-(cat|wolf|fox|bunny|tanuki)|gnoll|bugbear/.test(s) && !/dragon|cow/.test(s),
    longEars: /bunny/.test(s),
    tusks: /orc|ogre|troll|gnoll/.test(s),
    halo: /seraph|aasimar/.test(s),
    scales: /dragon|lizard|kobold|yuan|lamia|nereid|mermaid/.test(s),
  };
}

/** Darken/lighten a hex color by amount (-1..1). */
function shade(hex: string, amt: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (c: number) => Math.max(0, Math.min(255, Math.round(c + amt * 255)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}

interface Props {
  portrait: PortraitData;
  appearance: Appearance;
  species: string;
  className?: string;
}

export function Portrait({ portrait, appearance: a, species, className }: Props) {
  if (portrait.kind === "custom") {
    return <img src={portrait.dataUrl} alt="Character portrait" className={`object-cover ${className ?? ""}`} />;
  }
  const f = features(species);
  const w = { slight: 30, average: 34, athletic: 38, heavy: 42 }[a.build];
  const skin = a.skinTone, hair = a.hairColor;
  return (
    <svg viewBox="0 0 100 120" className={className} role="img" aria-label="Generated portrait">
      <rect width="100" height="120" fill={shade(skin, -0.62)} />
      {f.halo && <ellipse cx="50" cy="18" rx="22" ry="5" fill="none" stroke="#f3d27a" strokeWidth="2.5" />}
      {a.hairStyle === "long" && <path d="M24 45 Q22 100 30 110 L70 110 Q78 100 76 45 Z" fill={hair} />}
      {a.hairStyle === "braided" && <rect x="66" y="50" width="7" height="50" rx="3" fill={hair} />}
      <path d={`M${50 - w} 120 L${50 - w} 100 Q${50 - w} 86 42 84 L58 84 Q${50 + w} 86 ${50 + w} 100 L${50 + w} 120 Z`} fill={shade(skin, -0.25)} />
      <rect x="44" y="70" width="12" height="18" fill={shade(skin, -0.08)} />
      {f.longEars && (<>
        <ellipse cx="38" cy="16" rx="5" ry="18" fill={hair} /><ellipse cx="62" cy="16" rx="5" ry="18" fill={hair} />
      </>)}
      {f.animalEars && !f.longEars && (<>
        <path d="M30 34 L34 12 L44 28 Z" fill={hair} /><path d="M70 34 L66 12 L56 28 Z" fill={hair} />
      </>)}
      {f.pointedEars && (<>
        <path d="M29 50 L16 38 L30 58 Z" fill={skin} /><path d="M71 50 L84 38 L70 58 Z" fill={skin} />
      </>)}
      {!f.pointedEars && !f.animalEars && (<>
        <ellipse cx="29" cy="54" rx="4" ry="6" fill={skin} /><ellipse cx="71" cy="54" rx="4" ry="6" fill={skin} />
      </>)}
      <ellipse cx="50" cy="52" rx="21" ry="25" fill={skin} />
      {f.scales && (<g fill={shade(skin, -0.15)} opacity="0.6">
        <circle cx="34" cy="58" r="2" /><circle cx="37" cy="63" r="2" /><circle cx="66" cy="58" r="2" /><circle cx="63" cy="63" r="2" />
      </g>)}
      {f.horns && (<>
        <path d="M36 32 Q26 18 30 8 Q36 22 42 30 Z" fill="#e8dcc0" /><path d="M64 32 Q74 18 70 8 Q64 22 58 30 Z" fill="#e8dcc0" />
      </>)}
      {a.hairStyle !== "shaved" && (
        <path d={a.hairStyle === "wild"
          ? "M28 48 L26 30 L34 34 L36 22 L44 30 L50 20 L56 30 L64 22 L66 34 L74 30 L72 48 Q50 30 28 48 Z"
          : "M28 50 Q28 26 50 26 Q72 26 72 50 Q62 36 50 36 Q38 36 28 50 Z"} fill={hair} />
      )}
      <ellipse cx="42" cy="53" rx="3.2" ry="2.4" fill="#fff" /><ellipse cx="58" cy="53" rx="3.2" ry="2.4" fill="#fff" />
      <circle cx="42" cy="53" r="1.8" fill={a.eyeColor} /><circle cx="58" cy="53" r="1.8" fill={a.eyeColor} />
      <path d="M38 47 L46 46.5 M54 46.5 L62 47" stroke={shade(hair, -0.1)} strokeWidth="1.5" strokeLinecap="round" />
      <path d="M50 56 L48 63 L51 63" stroke={shade(skin, -0.2)} strokeWidth="1" fill="none" />
      <path d="M44 68 Q50 71 56 68" stroke={shade(skin, -0.35)} strokeWidth="1.4" fill="none" strokeLinecap="round" />
      {f.tusks && (<>
        <path d="M44 69 L43 63 L46 68 Z" fill="#f2ead6" /><path d="M56 69 L57 63 L54 68 Z" fill="#f2ead6" />
      </>)}
    </svg>
  );
}

/** Reads an uploaded image and downscales it to a compact data URL for saving. */
export function fileToPortrait(file: File, size = 320): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const scale = Math.min(1, size / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale);
      c.height = Math.round(img.height * scale);
      c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/jpeg", 0.85));
    };
    img.onerror = reject;
    img.src = url;
  });
}
