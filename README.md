# Mairon (مایرون)

An epic immersive-strategy game set in **Third Age Rohan** — block-by-block, on our own engine.

> Project identity is decided **with the owner, block by block**. Nothing about the previous game
> is reused "as the new game" — the existing engine is only a toolbox.

## Design pillars (locked in design phase)

- **Pillar:** immersed army command — you are the commander who also fights.
- **Setting:** Tolkien's Third Age. **V1: Rohan faction vs. Isengard.** Later updates add Mordor, Gondor, Elves.
- **Tone:** epic, cinematic (Peter Jackson scale).
- **Camera:** switchable first-person ⇄ third-person.
- **Title:** Mairon. The player names their own character.

## V1 scope (vertical slice)

- Small map (1–2 km), 5+ biomes, 3–5 interactable sites, ~3–5k trees.
- One central keep + surrounding villages and border outposts.
- Stamina-based combat, weak points + armor, mounted archery (yabusame) as a core skill.
- Named troops with XP, recruitment from villages + camp training, formation menu, contextual + tactical orders.
- Mobile camp + fixed base, full needs loop (sleep/food/night guard), free building, limited fast travel.
- Deep economy (food vital), caravans + markets, capture = taxes + resources.
- Enemies: Isengard orcs (infantry/archer/mounted), dynamic reactions, living neutral world.
- Co-op for 2 players via host+guest P2P invite code; single-file offline HTML build.

## Repository layout

```
mairon/
  src/
    core/      engine kernels (loop, world, realm, sim…)
    modules/   gameplay modules (combat, command, camp, economy…)
    config/    data-driven settings (world, factions, items…)
    assets/    fonts, models
  tools/       build + test scripts
  docs/        design decisions (block log)
```

## Principles

1. Every decision — from the game's name down to the number of trees — is made by the owner through questions.
2. No reskin of the previous game under a new name. New identity, new game, same toolbox.
3. Tolkien-layer stays swappable (names/config in data files) so the theme can switch if ever needed.
4. Every block is committed to git so the progress history lives in GitHub.
