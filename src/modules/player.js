// Mairon — the player: walking, sprinting, jumping, collision, slopes, swimming and the hybrid camera
// (first-person ⇄ third-person, owner's choice in block 1).
// Lineage: adapted from the author's dezhban player.js, rewritten for Mairon.
import * as THREE from 'three';
import { clamp, lerp } from '../core/math.js';

export const BODY_H = 1.78, EYE = 1.66, STEP = 0.55;

export default {
  id: 'player', label: 'Waking the rider',
  ready(ctx) {
    const s = ctx.layout.spawn;
    const p = (this.p = { x: s.x, y: ctx.world.groundAt(s.x, s.z), z: s.z, vx: 0, vy: 0, vz: 0, yaw: s.yaw, pitch: 0.05, ground: true, bob: 0, eye: 0, walked: 0, speed: 0, swim: false, radius: 0.34 });
    p.eye = p.y; ctx.player = p; ctx.camera.rotation.order = 'YXZ';
    const S = ctx.state; S.view = S.view || 'fp'; // 'fp' | 'tp'
    ctx.services.player = this;
    ctx.events.on('action:view', () => this.setView(ctx, S.view === 'fp' ? 'tp' : 'fp'));
    ctx.events.on('player:teleport', (q) => {
      // Object.assign would keep the old yaw/pitch whenever the new point does not carry one (bug in the old engine)
      p.x = q.x; p.z = q.z; if (q.y != null) p.y = q.y; p.vy = 0;
      if (q.yaw != null) p.yaw = q.yaw;
      if (q.pitch != null) p.pitch = q.pitch;
      if (q.y == null) p.y = ctx.world.groundAt(q.x, q.z);
      p.eye = p.y; p.vx = p.vz = 0;
    });
    ctx.events.on('ui:play', () => {});
    this.camDist = 3.2;
    this._cam(ctx, 0, true);
  },
  setView(ctx, v) { ctx.state.view = v; ctx.events.emit('view', v); ctx.events.emit('toast', v === 'fp' ? 'First-person view' : 'Third-person view'); },
  update(dt, ctx) {
    const held = ctx.state.paused || ctx.state.hold;
    const p = this.p, I = ctx.input || { x: 0, y: 0, dx: 0, dy: 0 }, W = ctx.world, K = ctx.collision;
    if (!held) { const q = 0.0021 * (I.sens || 1); p.yaw -= I.dx * q; p.pitch = clamp(p.pitch - I.dy * q, -1.45, 1.45); }
    I.dx = I.dy = 0;
    let ix = held ? 0 : I.x, iy = held ? 0 : I.y; const l = Math.hypot(ix, iy); if (l > 1) { ix /= l; iy /= l; }
    const RD = ctx.state.ride;
    // speed: ride > sprint > walk > block (stamina/block system comes in the combat block)
    let sp = RD ? (I.sprint && iy > 0 ? 15.5 : 8) : I.block ? 2.3 : I.walk ? 1.9 : I.sprint && iy > 0 ? 7.4 : 4.3;
    const water = W.waterLevelAt ? W.waterLevelAt(p.x, p.z) : null;
    p.swim = water != null && p.y + 1.0 < water;
    if (p.swim) sp = 2.2;
    const c = Math.cos(p.yaw), s = Math.sin(p.yaw);
    const tx = (ix * c - iy * s) * sp, tz = (-ix * s - iy * c) * sp, acc = p.ground ? 12 : 3;
    const k = 1 - Math.exp(-dt * acc); p.vx += (tx - p.vx) * k; p.vz += (tz - p.vz) * k;
    if (I.jump && p.ground && !held) { p.vy = RD ? 6.4 : 5.6; p.ground = false; ctx.events.emit('player:jump'); }
    I.jump = false;
    // horizontal movement in sub-steps (never tunnel through walls)
    const n = Math.max(1, Math.ceil((Math.hypot(p.vx, p.vz) * dt) / 0.18)), d = dt / n;
    for (let i = 0; i < n; i++) this._move(p, d, W, K);
    // vertical
    const feet = p.y, floor = K.floorAt(p.x, p.z, feet + STEP, W.heightAt(p.x, p.z));
    p.vy -= 17 * dt; let ny = p.y + p.vy * dt;
    if (p.swim) { const surf = water - 1.25; p.vy += (surf - p.y) * 22 * dt; p.vy *= Math.exp(-dt * 5); if (I.jump) p.vy += 0; if (ny < floor) ny = floor; if (ny > water - 0.9) ny = water - 0.9; p.ground = false; }
    else if (p.vy > 0) { const ce = K.ceilingAt(p.x, p.z, feet + BODY_H - 0.2); if (ny + BODY_H > ce) { ny = ce - BODY_H; p.vy = 0; } }
    if (!p.swim && (ny <= floor || (p.ground && p.vy <= 0 && feet - floor < 0.5))) { ny = floor; p.vy = 0; p.ground = true; } else if (!p.swim) p.ground = false;
    p.y = ny;
    const v = Math.hypot(p.vx, p.vz);
    if (p.ground) { p.walked += v * dt; if (v > 0.6) { const b = p.bob; p.bob += v * dt * (RD ? 0.95 : 1.55); if (Math.floor(b / Math.PI) !== Math.floor(p.bob / Math.PI)) ctx.events.emit('player:step', { run: v > 6, hoof: !!RD }); } }
    p.speed = v;
    p.eye += (p.y - p.eye) * (p.ground ? 1 - Math.exp(-dt * 16) : 1);
    if (Math.abs(p.eye - p.y) > 3) p.eye = p.y;
    this._cam(ctx, dt);
  },
  _move(p, d, W, K) {
    const ox = p.x, oz = p.z, h0 = W.heightAt(ox, oz), MAXS = 1.05; // ~46° max walkable slope
    const ok = (x, z) => {
      const h = W.heightAt(x, z);
      if (h <= p.y + 0.02) { if (p.ground && h0 - h < 0.3 && W.slopeAt(x, z) > MAXS && h < h0 - 0.01 && !p.swim) return false; return true; }
      if (h - p.y > STEP) return false;
      if (p.ground && W.slopeAt(x, z) > MAXS) return false;
      const fl = K.floorAt(x, z, p.y + STEP, -1e9);
      return fl >= h - 0.01 || fl > p.y + 0.02;
    };
    const q = { x: ox + p.vx * d, z: oz + p.vz * d }, R = p.radius;
    K.resolve(q, R, p.y, BODY_H, STEP);
    if (!ok(q.x, q.z)) {
      if (ok(q.x, oz)) q.z = oz; else if (ok(ox, q.z)) q.x = ox;
      else { q.x = ox; q.z = oz; }
      K.resolve(q, R, p.y, BODY_H, STEP);
      if (!ok(q.x, q.z)) { q.x = ox; q.z = oz; p.vx *= 0.5; p.vz *= 0.5; }
    }
    const B = W.bound || 1e9; p.x = clamp(q.x, -B, B); p.z = clamp(q.z, -B, B);
  },
  _cam(ctx, dt, snap) {
    const p = this.p, c = ctx.camera, RD = ctx.state.ride, fp = ctx.state.view === 'fp';
    this.lift = lerp(this.lift || 0, RD ? 0.92 : 0, dt ? 1 - Math.exp(-dt * 7) : 1);
    const k = Math.min(1, (p.speed || 0) / 4) * (RD ? 1 + Math.min(2.2, (p.speed || 0) / 6) : 1);
    const bobY = Math.sin(p.bob * 2) * 0.028 * k * (fp ? 1 : 0.3), bobX = Math.cos(p.bob) * 0.02 * k * (fp ? 1 : 0.3);
    if (fp) {
      const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw);
      c.position.set(p.x + Math.cos(p.yaw) * bobX + fx * 0.0, p.eye + EYE + this.lift + bobY, p.z - Math.sin(p.yaw) * bobX + fz * 0.0);
      c.rotation.set(p.pitch, p.yaw, 0, 'YXZ');
    } else {
      // third person: orbit behind the shoulder, pulled in if a wall is between camera and player
      const tx = p.x, ty = p.eye + EYE * 0.92 + this.lift, tz = p.z;
      const dir = new THREE.Vector3(Math.sin(p.yaw) * Math.cos(p.pitch), Math.sin(p.pitch), Math.cos(p.yaw) * Math.cos(p.pitch));
      let dist = this.camDist + (RD ? 1.4 : 0);
      const K = ctx.collision, W = ctx.world;
      for (let t = 0.5; t < dist; t += 0.25) {
        const x = tx + dir.x * t + Math.cos(p.yaw) * 0.45, y = ty + dir.y * t + 0.25, z = tz + dir.z * t - Math.sin(p.yaw) * 0.45;
        if (y < W.heightAt(x, z) + 0.2 || K.occupied(x, z, 0.1, y - 0.15, y + 0.15)) { dist = Math.max(0.4, t - 0.25); break; }
      }
      this.curDist = snap ? dist : lerp(this.curDist ?? dist, dist, 1 - Math.exp(-(dt || 1) * (dist < (this.curDist ?? dist) ? 30 : 6)));
      const sh = 0.45;
      c.position.set(tx + dir.x * this.curDist + Math.cos(p.yaw) * sh, ty + dir.y * this.curDist + 0.25, tz + dir.z * this.curDist - Math.sin(p.yaw) * sh);
      c.rotation.set(p.pitch - 0.06, p.yaw, 0, 'YXZ');
    }
  },
  save() { const p = this.p; return { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), yaw: +p.yaw.toFixed(3), pitch: +p.pitch.toFixed(3) }; },
  load(d, ctx) { ctx.events.emit('player:teleport', d ? { ...d, y: d.y + 0.05 } : { ...ctx.layout.spawn, y: undefined, pitch: 0.05 }); },
};
