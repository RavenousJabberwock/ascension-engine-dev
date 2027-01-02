# Ascension Forge — mod pack authoring

Open **Mods & scripts** at the title screen or **Mod Workshop** in a household. Download the example, edit its JSON, and import it. Packs are local to the browser; enabled packs travel inside exported saves. Keep a backup save before changing packs.

## Version 1 format

```json
{
  "format": "ascension-forge-mod",
  "formatVersion": 1,
  "id": "village-gifts",
  "name": "Village Gifts",
  "version": "1.0.0",
  "description": "A village rewards its friends.",
  "registries": {
    "items": [{
      "id": "river-charm",
      "name": "River Charm",
      "kind": "trinket",
      "buyPrice": 20,
      "sold": true,
      "description": "A polished stone on a red cord."
    }]
  },
  "scripts": [{
    "id": "morning-gift",
    "event": "onDawn",
    "actions": [
      { "type": "addGold", "amount": 5 },
      { "type": "chronicle", "text": "The village sends its thanks." }
    ]
  }]
}
```

## Content and references

- Mod and entry ids use lowercase letters, numbers and hyphens (up to 40 characters).
- Entry ids gain the pack prefix: `village-gifts:river-charm`. Base entries cannot be replaced through the player-facing importer.
- Other fields remain ordinary game content. References must use a complete mod id (`village-gifts:river-charm`) or an existing base id (`bread-loaf`). References are not automatically rewritten.
- Registry names use the game's existing names, such as `items`, `jobs`, `events`, `adventures`, `quests`, `races`, `classes`, `recipes`, `forging`, `chatter`, `enemies` `travelRegions`, `vessels` and `deeds`. Use the matching bundled JSON as a field-format reference. Import checks field types and common required fields against bundled entries; balance and cross-reference correctness remain the author's responsibility.
- A pack may contain at most 200 entries, with at most 100 in any one registry. Duplicate entry ids within a registry are rejected.
- An imported pack with an existing pack id replaces that pack's definition while retaining its enabled/disabled choice.
- Disabling/removing a pack removes its definitions and script hooks, not existing saved characters, quantities or history. Re-enable/reinstall it before continuing activities dependent on that content.

## Declarative scripting

This is a small interpreted action language, **not JavaScript**. No `eval`, code loading, network access, browser storage access, loops or arbitrary object mutation is available to imported scripts.

| Event | When it runs |
| --- | --- |
| `onDawn` | After the ordinary household dawn chain; a saved day marker prevents re-running the same dawn. |
| `onJobComplete` | After an automatic town job, including failed outcomes, or a settled town-job battle. |
| `onBattleVictory` | During victory settlement for journey, camp, job, manor-defence and caravan battles. Defeat/retreat does not trigger it. |

| Action | Fields and limits |
| --- | --- |
| `addGold` | `amount`: integer −5,000 to 5,000; purse never drops below zero. |
| `addItem` | `itemId`: complete item id; `quantity`: integer 1–20. Unknown items are skipped. Loot may overfill the pack, as with ordinary battle loot. |
| `restoreEnergy` | `amount`: integer 1–100; participating characters gain energy, capped at 100. A town job affects its worker rather than erasing other energy records. |
| `changeStress` | `amount`: integer −50 to 50; participating characters' stress stays within 0–100. |
| `chronicle` | `text`: 1–240 characters; the pack name prefixes the Chronicle message. |

Each pack allows at most 50 scripts, each with 1–20 actions. Packs are limited to 500,000 JSON characters and the library to 50 packs. Actions are applied in pack/script order. Multiple actions can stack; these limits are safety bounds, not balanced rewards.

## Saves and current limits

Household events can set `requiresTerritory` to an owned charter id. Their choices can include `standing` (a map of full faction ids to integer changes), `influence` and `unrest` (integers from −100 to 100). Unrest affects the event's required holding; changes clamp to 0–100, faction standing to −100–100, and influence cannot fall below zero. These effects resolve with ordinary costs/rewards and preserve alliance/delegation markers. Include a free neutral choice for optional petitions; bundled petitions can also expire without penalty. References are not automatically namespaced.

Enabled packs are embedded in exports/autosaves. Importing or continuing a save restores its explicit enabled-pack set before gameplay, keeping unrelated installed packs disabled. Older saves without a pack list use the current browser library. Packs are independent of the generated-frontier restoration system.

There is no dependency resolver, load-order editor, remote mod marketplace, arbitrary JavaScript sandbox, migration engine or graphical content editor in this milestone. Test your pack in a spare household and retain both its JSON and a pre-mod save. Imported content is not sent to an external service.
## Vessels and deeds

Vessel definitions use `kind` (`ship`/`airship`), `price`, `crew`, and `daysSaved`, alongside id/name/description. Positive balance values are the author's responsibility; existing passages automatically use the fastest owned kind.

Deed definitions use `category`, `metric`, and positive `goal`. Supported metrics: `day`, `gold`, `household`, `oldest`, `roomLevels`, `visited`, `cleared`, `quests`, `pets`, `artifacts`, `overseas`, `sanctuaries`, `renown`, `loansRepaid`, `deliveries`, `farmPlots`, `lands`, `vessels`, `successions`. Unknown metrics remain at zero. Deeds reflect current state and pay no rewards.


## Cadet-house appeals

The `cadetAppeals` registry uses `registries/data/cadet-appeals.json` as its format reference. Supported `kind` values are `aid`, `title` and `feud`. Each definition has a name, description (`{founder}` and `{rival}` substitutions), a negative `refuseTies` value, and `grant` / `compromise` offers with `label`, non-negative `ties`, optional integer `gold` / `influence`, and optional `goldRate` between 0 and 1. A gold rate is applied to the branch endowment; `gold` is its minimum, not an added fee.

The kind chooses the full-support extra effect: aid adds half the granted gold to branch capital, title awards arms, and feud gives the saved rival a 10-renown setback. Compromise changes ties only. Costs and text are copied into the pending saved letter, so a later mod toggle cannot change an already offered contract. Definitions are content, not executable scripts; changing eligibility, timing or effect formulas requires a game-code change.


## Connected rival campaigns

Rival definitions may optionally include `maneuver.reckoning` with `name` and `description`; old maneuvers may omit it and receive fallback reckoning text. `rivalStances` definitions use `id`, `name`, `description`, integer `hostility` (0–100) and `severity` (1–3). The highest reached threshold determines the stance and multiplier. New challenges save that multiplier and their text; existing challenges without it keep normal damage. Stance definitions change display and damage, not the fixed diplomacy costs, feud-priority threshold or reckoning-reset rules.

`stewardPolicies` definitions use `id`, `name`, `description`, integer `restStress` (0–100) and a `prefers` list ordered from `gold`, `items` and `recovery`. Optional `spread: true` shares idle hands evenly across duties, and `manual: true` makes the steward change nothing.

## Voyage hazards

`voyageHazards` entries use `kind` (`ship`/`airship`), `description`, `default` and two to four `options`. Each option needs a unique `id`, a `label` and an `outcome` sentence, and may set `gold` (negative is a cost), `delay` (0–5 days), `cargoLoss` (0–100 percent of contracted cargo payment), `stress` and `morale` (−50 to 50, applied to the whole household). `default` must name an option that costs no gold; the crew takes it when the player gives no orders, so a crossing can never strand a household. A hazard is copied onto the voyage when it is rolled, so editing or removing a pack does not change a peril already met.
