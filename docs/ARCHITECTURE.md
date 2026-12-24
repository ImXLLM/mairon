# Mairon — Architecture

Built block by block; each block is one commit in GitHub so the progress history is permanent.

## Module system
A module is a plain object:

```js
{ id, label, init(ctx)?, ready(ctx)?, update(dt, ctx)?, dispose(ctx)?, save(ctx)?, load(data, ctx)? }
```

`Engine` (src/core/Engine.js) runs `init` → `ready` → `update` → `dispose` for every module.
A module that throws is disabled on its own and the error is recorded in `engine.errors` —
one broken feature never takes the game down.

Modules talk to each other through:
- `ctx.world` — shared world service (heights, fires, resources, markers, sites, interactables)
- `ctx.events` — small event bus (`player:teleport`, `action:view`, `toast`, `quality`, …)
- `ctx.services` — named services (`ctx.services.terrain`, `ctx.services.player`, …)

## V1 slice ("Eastfold of Rohan")
- `src/config/layout.js` — **all world data**: size, keep, villages, outpost, river, roads, bridge, fields, tree count.
  Change names here (or in a future `config/names.js`) to swap the Tolkien layer.
- `src/core/height.js` — pure-math height model (plains, western mountain spur, eastern rise, river valley, keep hill).
- `src/modules/terrain.js` — builds the height grid + one mesh per chunk; physics uses the same triangles as the render.
- `src/modules/structures.js` — Edras (palisade, hall, tower, banner), 2 villages, East-watch outpost, bridge, fields, the Snowbourn water ribbon.
- `src/modules/vegetation.js` — 3.6k trees (owner: 3–5k), boulders, shrubs, camera-following Rohan grass.
- `src/modules/sky.js` — day/night (30-min cycle), big skies, sun/moon, fog.
- `src/modules/player.js` — walking, sprint, jump, collision, slopes, swimming, **first/third-person toggle (V)**.
- `src/modules/arms.js` — first-person hands + Rohan sword; third-person rider placeholder.
- `src/config/items.js` — **all combat data**: weapons (sword/spear/axe/bow), hit zones, armour, stamina and combat numbers.
- `src/core/stamina.js` — pure stamina + armour/zone damage rules (no rendering, unit-testable).
- `src/modules/combat.js` — directional swings from mouse movement, guard (right mouse / C), parry → counter-thrust window, weak-point hits, weapon drop at zero stamina (R to take it up), death → revive with a penalty, hurt overlay + health/stamina bars.
- `src/modules/enemies.js` — 5 Isengard orcs built from separate limb meshes (so weak points are real), each with its own stamina and an AI state machine: idle → approach → circle → block/attack → flee → die. `pick()` does the hit test and returns the zone.
- `src/modules/hud.js` — title/pause, hints, toasts, clock, touch controls (fa, RTL).
- `src/core/i18n.js` — language switch + Persian digits (UI is multi-language by owner's decision).

## Tools
| command | what it does |
|---|---|
| `npm run serve` | dev server (port 8125) |
| `npm test` | headless smoke test (software WebGL, no GPU) |
| `npm run build` | one offline HTML file `mairon.html` |
| `node tools/shot.mjs` | 8 screenshots for visual review |
| `node tools/combat.mjs` | 10 headless checks of the combat block (stamina, parry, weak points, orc AI, death) |
| `node tools/shot_combat.mjs` | 4 screenshots of a fight |

## Decisions that shaped the code
- 60fps first → `autoQuality` steps quality down when frames drop; tree count is a hard floor (owner's decision wins over performance).
- Single offline HTML build → three.js is vendored, fonts are inlined by the build.
- English code and comments (owner's choice), Persian UI text.
