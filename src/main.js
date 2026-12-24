// Mairon — entry point. Block B: engine kernel + Rohan slice + first-person rider with sword.
import { Engine, QUALITY } from './core/Engine.js';
import { layout } from './config/layout.js';
import { modules } from './modules/index.js';

window.ready = false; // boot progress marker for tools/tests
const q = new URLSearchParams(location.search), off = (q.get('off') || '').split(','); // ?off=vegetation,fires disables modules
const list = modules.filter((m) => !off.includes(m.id)), hud = list.find((m) => m.id === 'hud');
const quality = QUALITY[q.get('q')] ? q.get('q') : 'medium';
const engine = new Engine({ canvas: document.getElementById('view'), modules: list, layout, quality });
const { ctx } = engine; window.game = engine;
ctx.autoQuality = !q.get('q'); // owner: 60fps first -> auto quality steps down when frames are dropped
ctx.setQuality = (name) => {
  Object.assign(ctx.quality, QUALITY[name], { name });
  ctx.renderer.setPixelRatio(Math.min(devicePixelRatio || 1, ctx.quality.pixelRatio)); engine.resize();
  const s = list.find((m) => m.id === 'sky')?.sun?.shadow; if (s) { s.mapSize.set(ctx.quality.shadow, ctx.quality.shadow); s.map?.dispose(); s.map = null; }
  ctx.events.emit('quality', ctx.quality);
};
await Promise.all([document.fonts?.load('700 32px "Markazi Text"'), document.fonts?.load('400 16px Vazirmatn')].map((p) => p?.catch(() => {})));
await engine.load((k, l) => { const h = engine.active.find((m) => m.id === 'hud'); if (h?.el) h.progress(k, l); }); // hud is undefined until it is initialised
window.readyPhase = 'loading'; // set before load finishes; tools must wait for window.ready === true
ctx.state.paused = !q.has('test');
if (q.has('test') || q.has('autoplay')) ctx.state.hold = false;
if (!q.has('test')) {
  let n = 0, t = 0;
  engine.active.push({ id: 'autoQuality', update(dt) {
    if (!ctx.autoQuality || ctx.state.paused || document.hidden) return;
    n++; t += dt;
    if (t > 4) { if (n / t < 27 && ctx.quality.name !== 'low') { ctx.setQuality(ctx.quality.name === 'high' ? 'medium' : 'low'); ctx.events.emit('toast', 'کیفیت برای روانی بازی کمتر شد'); } n = t = 0; }
  } });
  engine.start();
}
window.readyPhase = 'ready';
window.ready = true;
window.bootErrors = engine.errors;
window.debug = (id) => { const m = engine.modules.find((x) => x.id === id); const o = {}; for (const k of Object.keys(m)) if (typeof m[k] !== 'function' && k !== 'el') o[k] = m[k]; return JSON.parse(JSON.stringify(o)); };
