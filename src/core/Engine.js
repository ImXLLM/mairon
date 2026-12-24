// Mairon engine: module lifecycle  init -> ready -> update -> dispose
// One failing module never stops the rest of the game.
// Lineage: adapted from the author's own dezhban engine, rewritten clean for Mairon (English, trimmed).
import * as THREE from 'three';
import './atmosphere.js';
import { Collision } from './Collision.js';
import { World } from './World.js';
import { createMaterials } from './materials.js';

class EventBus {
  constructor() { this.m = new Map(); }
  on(e, f) { if (!this.m.has(e)) this.m.set(e, new Set()); this.m.get(e).add(f); return () => this.m.get(e).delete(f); }
  emit(e, d) { for (const f of this.m.get(e) || []) { try { f(d); } catch (err) { console.error(`[event:${e}]`, err); } } }
}

// Quality tiers. The owner chose "60fps first": autoQuality steps down if frames are dropped.
export const QUALITY = {
  low:    { pixelRatio: 0.75, shadow: 1024, grass: 8000,  trees: 0.6, lights: 3, msaa: 0, ao: false, env: false },
  medium: { pixelRatio: 1,    shadow: 2048, grass: 30000, trees: 1,   lights: 4, msaa: 4, ao: true,  env: true },
  high:   { pixelRatio: 1.5,  shadow: 4096, grass: 48000, trees: 1,   lights: 6, msaa: 4, ao: true,  env: true },
};

export class Engine {
  constructor({ canvas, modules, layout, quality = 'medium' }) {
    const q = { name: quality, ...QUALITY[quality] };
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: quality !== 'low', powerPreference: 'high-performance' });
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.setPixelRatio(Math.min(globalThis.devicePixelRatio || 1, q.pixelRatio));
    const collision = new Collision();
    this.modules = modules; this.active = []; this.running = false; this.errors = [];
    this.ctx = {
      engine: this, renderer, layout, quality: q, collision,
      scene: new THREE.Scene(),
      camera: new THREE.PerspectiveCamera(72, 1, 0.1, 4000),
      events: new EventBus(),
      world: new World(collision, layout),
      materials: createMaterials(renderer),
      services: {}, state: { paused: true, hours: 9.5, night: 0 }, uniforms: { uTime: { value: 0 } },
    };
    this.ctx.scene.add(this.ctx.camera);
    addEventListener('resize', () => this.resize());
    this.resize();
  }
  resize() {
    const w = innerWidth || 1, h = innerHeight || 1, { renderer, camera } = this.ctx;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  // Each module call is isolated: an error logs and disables that module only.
  _safe(mod, fn, ...a) {
    try { return mod[fn]?.(...a); }
    catch (err) {
      console.error(`[module:${mod.id}] ${fn} failed`, err);
      this.errors.push({ id: mod.id, fn, message: String(err?.message || err) });
      this.active = this.active.filter((m) => m !== mod); // disable only this module
    }
  }
  async load(onProgress = () => {}) {
    const n = this.modules.length, report = (k, label) => { try { onProgress(k, label); } catch (err) { console.error('[engine] progress callback failed', err); } };
    for (let i = 0; i < n; i++) {
      const mod = this.modules[i];
      report(i / n, mod.label || mod.id);
      await new Promise((r) => setTimeout(r));
      this.active.push(mod);
      console.info(`[mairon] init ${mod.id}`);
      await this._safe(mod, 'init', this.ctx);
    }
    for (const m of [...this.active]) await this._safe(m, 'ready', this.ctx);
    this.ctx.events.emit('world:ready');
    report(1, 'ready');
  }
  remove(id) {
    const m = this.active.find((x) => x.id === id); if (!m) return;
    this._safe(m, 'dispose', this.ctx); this.active = this.active.filter((x) => x !== m);
  }
  step(dt) {
    this.ctx.uniforms.uTime.value += dt;
    for (const m of this.active) if (m.update) this._safe(m, 'update', dt, this.ctx);
  }
  render() { this.ctx.renderer.render(this.ctx.scene, this.ctx.camera); }
  start() {
    let last = performance.now(); this.running = true;
    const loop = (now) => {
      if (!this.running) return;
      requestAnimationFrame(loop);
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = now;
      this.step(dt); this.render();
    };
    requestAnimationFrame(loop);
  }
}
