// Headless test of Block C (combat): stamina, directional swings, guard, parry -> counter-thrust, weak points, orc AI.
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port = 8195, srv = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, typeof x === 'string' ? x : JSON.stringify(x)); if (!c) bad++; };
const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${port}/index.html?test=1&q=low`);
await p.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
await p.evaluate(() => { const c = game.ctx; c.state.paused = false; c.state.hold = false; document.getElementById('ui').style.display = 'none'; window.go = (t) => { for (let i = 0; i < t * 30; i++) game.step(1 / 30); }; window.ev = []; for (const e of ['hit:confirm', 'block:parry', 'weapon:dropped', 'enemy:killed', 'player:died']) c.events.on(e, (d) => ev.push([e, d && (d.zone || d.id || true)])); });
ok('combat modules loaded', await p.evaluate(() => !!game.ctx.services.combat && !!game.ctx.services.enemies));
ok('five orcs spawned (owner choice)', await p.evaluate(() => game.ctx.services.enemies.list.length === 5));
// --- stamina: 12 swings then the weapon falls (owner: medium numbers, zero = drop)
const st = await p.evaluate(() => { const c = game.ctx, C = c.services.combat; let n = 0; while (!c.state.dropped && n < 40) { C.playerSwing(c, 'right'); go(0.5); n++; } return { swings: n, dropped: c.state.dropped, stam: +c.state.stamina.toFixed(1), ev: ev.filter((e) => e[0] === 'weapon:dropped').length }; });
ok('about 12 swings from full stamina, then the weapon falls (owner: ~12)', st.swings >= 11 && st.swings <= 13 && st.dropped && st.ev === 1, st);
const rise = await p.evaluate(() => { const c = game.ctx, C = c.services.combat; C.autoRise = false; c.services.enemies.list.forEach((o) => (o.alert = 0)); go(4); const before = C.stam.v; c.events.emit('action:sheathe'); return { rose: !c.state.dropped, before: +before.toFixed(1), after: +C.stam.v.toFixed(1) }; });
ok('R takes the weapon back once stamina is back (and it costs stamina)', rise.rose && rise.after < rise.before, rise);
// --- directional swings from mouse movement
const dirs = await p.evaluate(() => { const c = game.ctx, C = c.services.combat; const out = []; for (const [dx, dy] of [[60, 0], [-60, 0], [0, 60]]) { C.dx = dx; C.dy = dy; go(0.05); out.push(c.state.dir); } return out; });
ok('mouse movement sets the swing direction', dirs.join(',') === 'right,left,up', dirs);
// --- guard and parry -> counter-thrust (owner's choice)
const parry = await p.evaluate(() => { const c = game.ctx, C = c.services.combat, S = c.state, orc = c.services.enemies.list[1];
  // stand the orc right in front of the player, facing it
  const P = c.player; orc.x = P.x - Math.sin(P.yaw) * 1.6; orc.z = P.z - Math.cos(P.yaw) * 1.6;
  c.services.enemies.list.forEach((o) => (o.alert = 0)); S.hp = 100; c.state.stamina = 100; C.stam.v = 100; c.input.block = true; go(0.05); const guarding = S.block;
  C.enemyStrike(orc, 20); const ready = S.thrustReady, hpAfter = S.hp;
  c.input.block = false; go(0.05); C.playerSwing(c, 'thrust'); const thrust = C.swingDir;
  return { guarding, ready: +ready.toFixed(2), hpAfter: +hpAfter.toFixed(1), thrust, parryEv: ev.some((e) => e[0] === 'block:parry') }; });
ok('a timed guard is a parry and opens a counter-thrust', parry.guarding && parry.ready > 0 && parry.hpAfter === 100 && parry.thrust === 'thrust' && parry.parryEv, parry);
// --- weak points: hitting an unarmoured limb does double damage; armour reduces the rest
const dmg = await p.evaluate(async () => { const { ZONES, ARMOUR } = await import('/src/config/items.js'); const { applyArmour } = await import('/src/core/stamina.js');
  return { leg: +applyArmour(30, ZONES.leg, ARMOUR.orc).toFixed(1), torso: +applyArmour(30, ZONES.torso, ARMOUR.orc).toFixed(1), head: +applyArmour(30, ZONES.head, ARMOUR.orc).toFixed(1) }; });
ok('weak points: unarmoured limb hits hardest', dmg.leg > dmg.torso && dmg.head > dmg.torso, dmg);
// --- kill an orc by hand and check it dies / flees (owner: AI with fleeing)
const fight = await p.evaluate(() => { const c = game.ctx, EN = c.services.enemies, orc = EN.list[1]; const r1 = EN.damage(orc, 40, { id: 'torso', mult: 1, name: 'تنه' }); orc.hp = orc.maxHp * 0.2; const r2 = EN.damage(orc, 5, { id: 'torso', mult: 1, name: 'تنه' }); orc.hp = 1; const r3 = EN.damage(orc, 50, { id: 'head', mult: 1.6, name: 'سر' }); return { dmg: +r1.dmg.toFixed(1), fled: r2.fled, killed: r3.killed, dead: orc.dead }; });
ok('orcs take damage, flee when hurt badly, and die', fight.dmg > 0 && fight.fled && fight.killed && fight.dead, fight);
// --- the orc AI notices the player and closes in
const ai = await p.evaluate(() => { const c = game.ctx, EN = c.services.enemies, P = c.player, o = EN.list[2];
  c.events.emit('player:teleport', { x: o.x + 12, z: o.z, yaw: 0, pitch: 0 }); const d0 = Math.hypot(P.x - o.x, P.z - o.z); go(4); const d1 = Math.hypot(P.x - o.x, P.z - o.z);
  return { d0: +d0.toFixed(1), d1: +d1.toFixed(1), state: o.state, hp: +c.state.hp.toFixed(1), alert: +o.alert.toFixed(2) }; });
ok('orcs notice the player and close in', ai.d1 < ai.d0 - 2 && ai.alert > 0.3, ai);
// --- death and revival with a penalty (owner's block 4 decision)
const dead = await p.evaluate(() => { const c = game.ctx; c.state.hp = 1; c.events.emit('player:hurt', { d: 500 }); go(0.3); const down = c.state.hp <= 0; go(4); return { down, up: c.state.hp > 0, hp: +c.state.hp.toFixed(1), max: c.state.maxHp }; });
ok('player falls and gets back up weaker', dead.down && dead.up && dead.hp < dead.max, dead);
ok('no console errors', errs.length === 0, errs.slice(0, 3));
await b.close(); srv.kill();
console.log(bad ? `${bad} FAIL` : 'COMBAT PASS'); process.exit(bad ? 1 : 0);
