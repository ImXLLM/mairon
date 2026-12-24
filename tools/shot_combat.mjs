import { chromium } from 'playwright'; import { spawn } from 'node:child_process';
const port = 8193, srv = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERR', e.message)); p.on('console', (m) => m.type() === 'error' && console.log('ERR', m.text().slice(0, 300)));
await p.goto(`http://localhost:${port}/index.html?test=1&q=low`);
await p.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
await p.evaluate(() => { const c = game.ctx; c.state.paused = false; c.state.hold = false; c.services.hud?.el?.scr && c.services.hud.el.scr.classList.remove('on'); window.go = (t) => { for (let i = 0; i < t * 30; i++) game.step(1 / 30); }; });
const shots = [
  ['10_orcs_camp', () => { const c = game.ctx, EN = c.services.enemies, o = EN.list[1]; c.events.emit('player:teleport', { x: o.x + 7, z: o.z + 3, yaw: -Math.PI / 2 + 0.4, pitch: 0.0 }); go(0.2); }],
  ['11_fight', () => { const c = game.ctx, EN = c.services.enemies, P = c.player, o = EN.list[1]; c.events.emit('player:teleport', { x: o.x + 1.9, z: o.z, yaw: -Math.PI / 2, pitch: -0.05 }); EN.list.forEach((x) => (x.alert = 1)); go(0.6); c.input.block = true; go(0.25); }],
  ['12_swing', () => { const c = game.ctx; c.input.block = false; c.services.combat.playerSwing(c, 'left'); go(0.16); }],
  ['13_hurt', () => { const c = game.ctx; c.events.emit('player:hurt', { d: 30, by: c.services.enemies.list[1] }); go(0.05); }],
];
for (const [name, fn] of shots) { await p.evaluate(fn); await p.evaluate(() => game.render()); await p.screenshot({ path: `/tmp/mairon/${name}.png` }); console.log('shot', name); }
await b.close(); srv.kill();
