// Screenshots of the game for visual review:  node tools/shot.mjs [outDir]
import { chromium } from 'playwright';
import { spawn } from 'node:child_process';
const port = 8197, out = process.argv[2] || '/tmp/mairon';
const srv = spawn(process.execPath, ['tools/serve.mjs'], { env: { ...process.env, PORT: port }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
p.on('pageerror', (e) => console.log('PAGEERR', e.message));
p.on('console', (m) => { if (m.type() === 'error') console.log('ERR', m.text().slice(0, 300)); });
await p.goto(`http://localhost:${port}/index.html?test=1&q=low`);
await p.waitForFunction(() => window.ready === true, null, { timeout: 90000 });
await p.evaluate(() => { const c = game.ctx, keep = c.layout.keep; window.keep = keep; window.bx = c.layout.bridges[0].x; window.bz = c.layout.bridges[0].z; c.state.paused = false; c.state.hold = false; c.services.hud ? 0 : 0; document.getElementById('ui').style.display = 'none'; window.go = (n) => { for (let i = 0; i < n; i++) game.step(1 / 30); }; });
const K = await p.evaluate(() => ({ x: window.keep.x, z: window.keep.z, bx: window.bx, bz: window.bz }));
const keep = { x: K.x, z: K.z }, bridgeX = K.bx, bridgeZ = K.bz;
const views = [
  ['01_spawn_fp', null],
  ['02_inside_yard', { x: keep.x + 2, z: keep.z + 26, yaw: 0, pitch: 0.08 }],
  ['03_overlook', { x: 30, z: 330, yaw: 0.5, pitch: -0.04 }],
  ['04_tp', null, 'tp'],
  ['05_river_bridge', { x: bridgeX - 22, z: bridgeZ + 6, yaw: -Math.PI / 2 + 0.25, pitch: -0.02 }],
  ['06_mountain_view', { x: -200, z: 200, yaw: Math.PI / 2, pitch: 0.12 }],
  ['07_evening', { x: -60, z: 250, yaw: 0.35, pitch: 0.02 }, null, 18.6],
  ['08_night_keep', { x: keep.x + 4, z: keep.z + 58, yaw: 0, pitch: 0.12 }, null, 22.5],
];
for (const [name, tp, view, hours] of views) {
  await p.evaluate(([tp, view, hours]) => {
    const c = game.ctx, S = c.state;
    if (hours != null) S.hours = hours;
    if (tp) c.events.emit('player:teleport', tp); S.view = view || 'fp';
    
    window.go(20); game.render();
  }, [tp || null, view || null, hours ?? null]);
  await p.screenshot({ path: `${out}/${name}.png` });
  console.log('shot', name);
}
await b.close(); srv.kill();
