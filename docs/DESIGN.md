# Mairon — Design Decision Log (دفتر تصمیم‌ها)

Every decision below was made by the owner through questions. Nothing was assumed.
Language: Persian questions → owner's choice recorded verbatim.

## Phase 1 — Identity (بلوک ۱)

| Question | Decision |
|---|---|
| Core pillar | Immersed army command — commander who also fights |
| Setting | Tolkien, Third Age, **Rohan**. V1 = Rohan faction vs Isengard. Later: Mordor, Gondor, Elves (whole world playable) |
| Tone | Epic, grand |
| Camera | Switchable first-person ⇄ third-person |
| Game name | **مایرون / Mairon** — player names their own character |

## Phase 2 — Structure & scope (بلوک ۲)

| Question | Decision |
|---|---|
| Players | Co-op (multiplayer) |
| V1 scope | Vertical slice — one central keep + surrounding villages |
| Target length | Long / open world (40h+) — for the final game; V1 is the slice |
| Save system | Both autosave + manual |
| Grand goal | Gradual conquest of the world |

## Phase 3 — World & map (بلوک ۳)

| Question | Decision |
|---|---|
| V1 map size | Small (1–2 km) |
| Biomes | 5+ types |
| V1 sites | 3–5 interactable (keep/village/border post) |
| Tree density | Medium (natural) |
| Final map scale | Rohan only (tens of km) — expandable later |

## Phase 4 — Player character (بلوک ۴)

| Question | Decision |
|---|---|
| Story role | Survivor of a raid — motive: revenge & reclamation |
| Customization | Full — name + gender + appearance |
| Progression | All three: XP/rank + skill-by-use + skill tree |
| Horse | Horse is core identity (Rohan rider) |
| Death | Penalty and continue |

## Phase 5 — Combat (بلوک ۵)

| Question | Decision |
|---|---|
| Combat style | Balanced hybrid (personal skill + command equally important) |
| Stamina | Harsh — zero stamina = drop weapon |
| Weak points | Both weak-point targeting + general armor |
| Yabusame | Yes, core skill (mounted archery) |
| Weapons | "All the weapons of Rohan according to the books" |

## Phase 6 — Companions & army (بلوک ۶)

| Question | Decision |
|---|---|
| Army organization | Named soldiers with XP |
| Recruitment | Both: levy from villages + training in camp |
| Formations | Formation menu (presets) |
| Orders | Both contextual + deep tactical layer |

## Phase 7 — Camp & base (بلوک ۷)

| Question | Decision |
|---|---|
| Camp role | Both mobile war camp + fixed central base |
| Daily needs | Full loop: sleep + food + night guard |
| Building | Free building + upgrades |
| Fast travel | Limited — only between controlled keeps |

## Phase 8 — Economy & resources (بلوک ۸)

| Question | Decision |
|---|---|
| Economy depth | Deep and complete |
| Food role | Vital — army fuel |
| Trade | Both caravans + local markets |
| Capture reward | Both taxes + control of local resources |

## Phase 9 — Enemies & factions (بلوک ۹)

| Question | Decision |
|---|---|
| Main enemy V1 | Isengard (orcs) |
| Factions in V1 | Rohan + Isengard only |
| Enemy reaction | Dynamic & intelligent (counterattack, alliance, siege) |
| Neutral elements | Yes — living world (bandits, free caravans, neutral villages) |

## Phase 10 — Campaign & progress (بلوک ۱۰)

| Question | Decision |
|---|---|
| Campaign structure | Both: sequential regions + freedom inside |
| Victory condition | Both: capture key points + defeat enemy |
| Endgame | Expand with updates (V1 Rohan → Isengard → Mordor/Gondor/Elves) |
| Difficulty | Multiple levels |

## Phase 11 — Art direction (بلوک ۱۱)

| Question | Decision |
|---|---|
| Visual style | Realistic, high detail |
| Palette | Rohan green & gold, big skies |
| Visual reference | Cinematic (Peter Jackson) |
| Characters/soldiers | Realistic |

## Phase 12 — Audio & music (بلوک ۱۲)

| Question | Decision |
|---|---|
| Music | Epic orchestral (Rohan themes — horn/fiddle) |
| Adaptivity | Yes, dynamic (combat/exploration) |
| SFX | Rich and realistic |
| Voice | Battle shouts/commands + Persian subtitles |

## Phase 13 — UI (بلوک ۱۳)

| Question | Decision |
|---|---|
| UI language | Multi-language (fa + en + more in updates) |
| HUD | Player-configurable |
| Map | Both: parchment-style + modern minimap |
| Menus | Mixed — clean with ornamental accents |

## Phase 14 — Platform & build (بلوک ۱۴)

| Question | Decision |
|---|---|
| Platform | Web browser |
| Build type | Single offline HTML file |
| Co-op model | Friends-only for now; public later |

## Phase 15 — Performance (بلوک ۱۵)

| Question | Decision |
|---|---|
| Perf/quality balance | 60fps first; quality scales down when needed |
| Target devices | Desktop + mobile/tablet (touch) |
| Minimum spec | Player-configurable |

## Phase 16 — Networking (بلوک ۱۶)

| Question | Decision |
|---|---|
| Connection model | Host + guest (P2P, no server) |
| Player count | 2 |
| Co-op roles | Each commands their own army, allied |
| Join method | Invite code/link |

## Phase 17 — World details (بلوک ۱۷)

| Question | Decision |
|---|---|
| V1 tree count | Low (~3–5 thousand) |
| Time & weather | Full day/night cycle + weather (rain/wind/fog) |
| Wildlife | Both hunting + ambient animals |
| Water | Small rivers for now |

## Phase 18 — Characters & enemies (بلوک ۱۸)

| Question | Decision |
|---|---|
| Character name | Asked at game start |
| Appearance | Precise sliders |
| Gender | Selectable, minor story differences |
| Orc variety V1 | Infantry + archer + mounted |

## Phase 19 — Narrative & interaction (بلوک ۱۹)

| Question | Decision |
|---|---|
| Story | Clear main line with defined missions |
| Side quests | None for now |
| Dialogue | Text with choices (Persian RTL) |
| World events | Dynamic (raids, storms, feasts, betrayal) |

## Build Block A — Project skeleton (بلوک ساخت A)

| Question | Decision |
|---|---|
| Repository | New repo: `https://github.com/ImXLLM/mairon.git` |
| Engine reuse | Decided block by block (which part from existing engine, which rewritten) |
| Code language | English |
| git setup | git init + commit every step to GitHub (owner's priority) |
| Stack | Same as existing engine: Three.js + vanilla JS + ES modules + single-file HTML build |
| Test/CI | Yes, from the start |
