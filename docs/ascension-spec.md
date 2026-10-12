### PROJECT TITLE: Ascension Engine (Working Title)
### TECH STACK: Open-source HTML5 / TypeScript / React or Vue / Tailwind CSS (Vite-backed setup optimized for performance).

#### 1. CORE CONCEPT & THE TWO-CHARACTER START
Create an expansive, hybrid map-and-dashboard sandbox RPG inspired by the deep management loops and mechanical freedom of systemic text-management simulators. 
- **The Awakening Setup:** During character creation, the player designs two distinct characters: their main avatar and an "impossibly loyal" starting servant/companion. 
- **Procedural Advancement:** Avoid hardcoded class locks. The procedural world, random events, and completed actions organically unlock unique role paths (e.g., Monarch, Dictator, Holy Figure, Merchant Baron, or Street Thief) dynamically over time.

#### 2. DUAL-PARADIGM VISUAL INTERFACE
Design a modern, responsive layout blending textual depth with spatial tracking:
- **Global Layout:** A persistent right-hand sidebar dashboard tracking the player party's core attributes, currencies, inventory, and status effects. A central viewport changes based on environment.
- **The Central Viewport (Buildings & Interiors):** Clean, menu-driven interface with contextual narrative descriptions, available actions, and NPC rosters.
- **The Central Viewport (Towns & Wilderness):** Interactive, lightweight 2D grid/tile map. The player navigates nodes via click or keyboard inputs to discover resources or encounter parties.

#### 3. BIOMANCY, ALCHEMY, & EXISTENTIAL CRAFTING SYSTEM
Implement a multi-tier crafting, alchemy, and magic engine that supports standard reagent brewing and item enchanting, alongside high-level existential manipulation of the game's entity engine:
- **Character Rewriting Dashboard:** Advanced magic and alchemical operations allow the player to directly alter the raw data nodes of themselves and their followers.
- **Statistical Engineering:** Systems must support raising/lowering base ability scores, adding or removing skills, and increasing or decreasing a character's maximum biological lifespan.
- **Attribute & Identity Modification:** Players can fundamentally reconstruct a target's physical and psychological profile. This includes changing species/race, gender, sexual orientation, core personality traits, moral alignment, and altering metrics like loyalty and obedience.
- **Anatomical & Unique Trait Grafting:** Implement an additive trait system that modifies a creature's physical structure to grant completely unique gameplay abilities—such as grafting extra arms (extra equipment/weapon slots), wings (flight/increased map traversal speed), or hardened skin (passive armor scaling).

#### 4. LINEAGE, GENETICS, & KINSHIP MATRIX
- **Kinship Tracking:** Implement a biological family tree and relationship tracker for all characters. The engine must handle complex, convoluted family structures, political marriages, and close-kin unions seamlessly.
- **Trait Inheritance Engine:** Characters possess inheritable physical, mental, and magical traits (including the biomantic modifications engineered via Section 3). When offspring are produced, the engine executes a genetic cross-over algorithm to pass down these traits, mutations, and structural features.
- **Dynamic Dynastic Succession:** Tie the lineage system into the political dashboard. If a player or NPC Ruler dies, their titles, territory, and vaults pass down to their designated heir according to regional succession laws.

#### 5. PSYCHOLOGICAL COMBAT, MORALE, & DECENTRALIZED RECALL
- **Morale & Escape System:** Combat features a dynamic Morale system. When morale drops below a threshold, entities attempt to break formation and escape. Escapes can be actively interrupted or blocked by the opposing side.
- **The Teleportation Recall Item:** Implement an expensive-to-buy but cheap-to-craft "Recall Nexus" item. Using it instantly teleports the user out of any situation (mid-combat, deep wilderness, or hostile dungeons).
- **Independent Recall Anchors:** Characters set their recall coordinates completely independently of one another. The player may set theirs to a private manor, a main companion might anchor to a distant Mage Academy, and a hired thief NPC might keep their anchor bound to a local street gang hideout. Anchors can be set anywhere—including deep within hostile or restricted territory.
- **Consequence & Cooldown Loop:** Using a Recall Nexus inflicts a 1–3 day "Severe Strain/Exhaustion" status effect. During this time, they cannot perform strenuous activities (such as combat or long-distance travel), but can still be assigned to passive, location-appropriate tasks (e.g., laboratory research, basic crafting, or passing local laws).

#### 6. PERFORMANCE-FIRST SIMULATION TICKER
- **World Generation:** A procedural map generator constructs distinct regions, towns, dungeons, and market nodes populated by independent NPCs with natural daily cycles.
- **Background Simulation Engine:** All off-screen NPC activity cycles, trade routes, faction alignments, lineage successions, and macroeconomic shifts calculate via an asynchronous mathematical "delta-ticker" to prevent UI thread blocking.
- **Dynamic Interface Updates:** Background calculations reveal themselves organically via UI updates—such as fluctuating market item valuations or unexpected regional news alerts.

#### 7. STORAGE, MODDING, & SCRIPTING ENGINE
- **Dual-Method Saving:** Supports browser Web Storage (LocalStorage/IndexedDB) and an unencrypted "Export to JSON / Import from JSON" file system, allowing players to easily edit saves using a standard text editor.
- **Extensible Mod Architecture:** Build the game state entirely around raw, external JSON registries (Races, Classes, Items, Random Events, Map Tiles). Provide an explicit loading hook that lets users inject custom JSON data or raw JavaScript/TypeScript script snippets to alter game logic dynamically without needing to recompile the main project code.

#### 8. CONTENT POLICY CONSTRAINTS (SAFE-FOR-WORK HOOKS)
To ensure compatibility with AI safety filters, model adult or extreme interactions strictly via abstract resource values and event hooks. When these events trigger, the interface executes a narrative "Fade-to-Black" screen, updating relevant statistical effects (stamina, stress, relationships) behind the scenes without rendering explicit text or graphics.
