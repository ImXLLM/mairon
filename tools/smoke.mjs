// Headless smoke test without GPU: boots the game in software WebGL and checks the first scene.  npm test
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port = 8199, srv = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 500));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 960, height: 540 } });
let bad = 0; const ok = (n, c, x = '') => { console.log(c ? 'ok  ' : 'FAIL', n, typeof x === 'string' ? x : JSON.stringify(x)); if (!c) bad++; };
const errs = []; p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 300)); }); p.on('pageerror', (e) => errs.push(e.message));
await p.goto(`http://localhost:${port}/index.html?test=1&q=low`);
await p.waitForFunction('window.ready', null, { timeout: 240000 });
await p.evaluate(() => { const c = game.ctx; c.state.paused = false; window.step = (n, dt = 1 / 30) => { for (let i = 0; i < n; i++) game.step(dt); }; window.draw = () => game.render(); });
await p.evaluate(() => { step(30); draw(); });
const s = await p.evaluate(() => { const c = game.ctx, P = c.player; return { modules: game.active.map((m) => m.id), y: +P.y.toFixed(2), h: +c.world.heightAt(P.x, P.z).toFixed(2), cam: [c.camera.position.x | 0, c.camera.position.y | 0, c.camera.position.z | 0], sites: c.world.sites.map((s) => s.id), trees: c.state.treeCount, hours: +c.state.hours.toFixed(2), view: c.state.view }; });
ok('boots with all modules', s.modules.length >= 9 && (await p.evaluate(() => game.errors.length)) === 0, s.modules);
ok('player stands on the ground', Math.abs(s.y - s.h) < 0.6, s);
ok('four sites exist', s.sites.length === 4, s.sites);
ok('tree count in the chosen range (3-5k)', s.trees >= 2500 && s.trees <= 5200, s.trees);
// walk forward for 2 seconds: the player moves and never falls through the ground
const w = await p.evaluate(() => { const c = game.ctx, P = c.player, x0 = P.x, z0 = P.z; game.ctx.state.paused = false; game.ctx.state.hold = false; c.input.y = 1; let drop = 0; for (let i = 0; i < 60; i++) { step(1); drop = Math.max(drop, Math.abs(P.y - c.world.groundAt(P.x, P.z, P.y + 0.6))); } c.input.y = 0; return { moved: +Math.hypot(P.x - x0, P.z - z0).toFixed(2), drop: +drop.toFixed(3) }; });
ok('walks forward', w.moved > 4, w);
ok('never falls through the terrain', w.drop < 0.3, w);
// switch camera (owner's hybrid view) and render
const v = await p.evaluate(() => { game.ctx.events.emit('action:view'); step(2); draw(); const c = game.ctx; return { view: c.state.view, arms: c.scene.getObjectByName('fp-arms').visible }; });
ok('third-person view toggles', v.view === 'tp' && v.arms === false, v);
ok('no console errors', errs.length === 0, errs.slice(0, 3));
await p.screenshot({ path: '/tmp/mairon_first.png' });
await b.close(); srv.kill();
console.log(bad ? `${bad} FAIL` : 'SMOKE PASS'); process.exit(bad ? 1 : 0);
