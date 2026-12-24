// Mairon — module list. To add a feature: create a file, add one line here.
// Each module: { id, label, init(ctx)?, ready(ctx)?, update(dt, ctx)?, dispose(ctx)?, save(ctx)?, load(data, ctx)? }
import input from './input.js';
import hud from './hud.js';
import terrain from './terrain.js';
import sky from './sky.js';
import structures from './structures.js';
import vegetation from './vegetation.js';
import fires from './fires.js';
import player from './player.js';
import arms from './arms.js';
import combat from './combat.js';
import enemies from './enemies.js';

export const modules = [input, hud, terrain, sky, structures, vegetation, fires, player, combat, enemies, arms];
