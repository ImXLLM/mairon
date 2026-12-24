// Mairon — first structures of the V1 slice: Edras on its hill (palisade, hall, tower), the two villages,
// the East-watch outpost, the bridge over the Snowbourn, fields and a few props. Block B = first visible scene.
// (Interiors, full village life and building come in their own blocks.)
import * as THREE from 'three';
import { Builder } from '../core/Builder.js';
import { TAU, rng, lerp } from '../core/math.js';
import { fields, riverX, riverY } from '../config/layout.js';

const DARK = [0.95, 0.82, 0.6], GOLD = [1.6, 1.35, 0.8];

export default {
  id: 'structures', label: 'Raising Edras',
  init(ctx) {
    const L = ctx.layout, W = ctx.world, b = (this.b = new Builder(ctx, 'structures', 17));
    this._keep(ctx, b, W, L.keep);
    for (const v of L.villages) this._village(ctx, b, W, v);
    this._outpost(ctx, b, W, L.outpost);
    for (const g of L.bridges) this._bridge(ctx, b, g);
    this._roads(ctx, b, W, L);
    b.commit();
    this._river(ctx);
    for (const s of L.sites) W.addSite({ ...s, r: s.kind === 'keep' ? 50 : s.r });
  },
  _frame(x, z, yaw) { const c = Math.cos(yaw), s = Math.sin(yaw); return (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c]; },
  /** A Rohan house: timber walls, tall thatched roof, crossed horse-head gables. */
  house(b, W, x, y, z, yaw, w, l, hall = false) {
    const L = this._frame(x, z, yaw), H = hall ? 4.2 : 2.4, rh = w * (hall ? 0.6 : 0.7), r = b.rand, plank = hall || r() < 0.75, wall = plank ? 'wood' : 'plaster';
    const col = plank ? b.tone(hall ? 1.7 : 1.35, 0.24) : b.tone(1, 0.12), y0 = y + 0.35, y1 = y0 + H;
    const at = (lx, lz, yy) => { const [a, c] = L(lx, lz); return [a, yy, c]; };
    b.box({ x, z, y: y - 0.8, w: w + 0.6, h: 1.15, d: l + 0.6, yaw }); b.box({ x, z, y: y0, w, h: H, d: l, yaw, mat: wall, col, shade: 0.2 });
    b.gable({ x, z, y: y1, w, d: l, h: rh, yaw, endMat: wall, over: hall ? 1.2 : 0.9, thick: 0.5, sag: hall ? 0.12 : 0.22, col: b.tone(1.25, 0.14) });
    const post = (lx, lz, t = 0.28, h = H + 0.05) => { const [a, d] = L(lx, lz); b.box({ x: a, z: d, y: y0, w: t, h, d: t, yaw, mat: 'wood', col: DARK, solid: false }); };
    const n = hall ? 6 : 3;
    for (const s of [1, -1]) { for (let i = 0; i <= n; i++) post((s * w) / 2, l * (i / n - 0.5), hall ? 0.42 : 0.28); b.beam(at((s * w) / 2 + s * 0.06, -l / 2, y1 - 0.12), at((s * w) / 2 + s * 0.06, l / 2, y1 - 0.12), 0.2, 'wood', DARK); }
    for (const f of [1, -1]) {
      const zf = f * (l / 2 + 0.05);
      b.beam(at(-w / 2, zf, y1), at(w / 2, zf, y1), 0.26, 'wood', DARK); b.beam(at(-w / 2, zf + f * 0.1, y1 + 0.02), at(w / 2, zf + f * 0.1, y1 + 0.02), 0.12, 'gold', GOLD);
      b.beam(at(0, zf, y1), at(0, zf, y1 + rh - 0.2), 0.22, 'wood', DARK);
      // crossed horse-head finials at the ridge ends
      const ze = f * (l / 2 + (hall ? 1.2 : 0.9) + 0.06), sl = rh / (w / 2);
      for (const s of [1, -1]) b.beam(at(s * (w / 2 + 0.9), ze, y1 - 0.9 * sl + 0.25), at(0, ze, y1 + rh + 0.3), 0.13, 'wood', DARK, 0.4);
      for (const s of [1, -1]) b.beam(at(0, ze, y1 + rh + 0.3), at(s * 0.55, ze, y1 + rh + 0.62), 0.14, 'gold', GOLD, 0.2);
    }
    const face = (lx, lz, ww, hh, yy, mat, t = 0.12, c) => { const [a, d] = L(lx, lz); b.box({ x: a, z: d, y: yy, w: ww, h: hh, d: t, yaw, mat, solid: false, col: c }); };
    const dw = hall ? 2.6 : 1.1, dh = hall ? 3.0 : 1.95;
    face(0, l / 2 + 0.03, dw + 0.34, dh + 0.2, y0, 'wood', 0.14, [0.55, 0.45, 0.35]); face(0, l / 2 + 0.1, dw, dh, y0, 'wood', 0.1, [0.42, 0.33, 0.25]);
    for (const s of [1, -1]) face(s * (w / 2 + 0.02), l * 0.22, 0.7, 0.6, y0 + H * 0.45, 'window', 0.1);
    // stone chimney / ridge vent
    if (!hall) { const [cx, cz] = L(w * 0.18, -l * 0.2); b.box({ x: cx, z: cz, y: y1 + rh * 0.35, w: 0.9, h: rh * 0.75, d: 0.9, yaw, mat: 'stone', top: [0.85, 0.85] }); }
    W.addFire({ x: L(0, l / 2 + 1.2)[0], y: y + 2.2, z: L(0, l / 2 + 1.2)[1], size: 0.55, bracket: true });
  },
  /** Palisade of sharpened stakes along a circle, with a gate gap at `gateA` (angle). */
  palisade(ctx, b, W, x, z, R, y, gateA, gateW = 7) {
    const n = Math.round((TAU * R) / 0.42), gap = gateW / R;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU, d = Math.abs(((a - gateA + Math.PI * 3) % TAU) - Math.PI); if (d < gap / 2) continue;
      const px = x + Math.cos(a) * R, pz = z + Math.sin(a) * R, h = W.heightAt(px, pz), hh = 3.2 + b.rand() * 0.5;
      b.cylinder({ x: px, z: pz, y: h - 0.4, r: 0.2, rTop: 0.13, h: hh, seg: 6, mat: 'wood', solid: false, col: b.tone(1.05, 0.3) });
    }
    // low solid ring for collision (cheap: arc segments), tall enough to stop a man, thin
    const segs = 40; for (let i = 0; i < segs; i++) { const a0 = (i / segs) * TAU, a1 = ((i + 1) / segs) * TAU, am = (a0 + a1) / 2, d = Math.abs(((am - gateA + Math.PI * 3) % TAU) - Math.PI); if (d < gap / 2 + 0.02) continue;
      const px = x + Math.cos(am) * R, pz = z + Math.sin(am) * R, h = W.heightAt(px, pz); b.solid(ctx.collision.addBox({ x: px, z: pz, w: (TAU * R) / segs + 0.3, d: 0.45, yaw: Math.PI / 2 - am, y0: h - 1, y1: h + 3.4 })); }
    // gate: two heavy posts, a lintel and an arching beam
    const gx = x + Math.cos(gateA) * R, gz = z + Math.sin(gateA) * R, gy = W.heightAt(gx, gz), yaw = Math.PI / 2 - gateA, c = Math.cos(yaw), s = Math.sin(yaw);
    for (const k of [-1, 1]) b.box({ x: gx + k * (gateW / 2) * c, z: gz - k * (gateW / 2) * s, y: gy - 0.5, w: 0.7, h: 5.6, d: 0.7, yaw, mat: 'wood', col: DARK });
    // gatehouse: thick twin posts, heavy lintel beam, small thatched roof, gold band and two green-gold banners
    for (const k of [-1, 1]) {
      const px = gx + k * (gateW / 2) * c, pz = gz - k * (gateW / 2) * s;
      b.box({ x: px, z: pz, y: gy - 0.5, w: 1.1, h: 6.2, d: 1.1, yaw, mat: 'wood', col: DARK, top: [0.92, 0.92] });
      b.box({ x: px, z: pz, y: gy + 2.2, w: 1.16, h: 0.22, d: 1.16, yaw, mat: 'gold', col: GOLD, solid: false });
      // hanging banner of the Mark: green cloth with a gold stripe
      const bx = px + k * 0.9 * c, bz = pz - k * 0.9 * s;
      b.quad('cloth', [bx - 0.5 * c, gy + 2.4, bz + 0.5 * s], [bx + 0.5 * c, gy + 2.4, bz - 0.5 * s], [bx + 0.5 * c, gy + 4.4, bz - 0.5 * s], [bx - 0.5 * c, gy + 4.4, bz + 0.5 * s], [s, 0, c], { col: [0.32, 0.5, 0.3] });
      b.quad('cloth', [bx - 0.5 * c, gy + 3.3, bz + 0.5 * s], [bx + 0.5 * c, gy + 3.3, bz - 0.5 * s], [bx + 0.5 * c, gy + 3.6, bz - 0.5 * s], [bx - 0.5 * c, gy + 3.6, bz + 0.5 * s], [s, 0, c], { col: [1.5, 1.2, 0.6] });
      W.addFire({ x: gx + k * (gateW / 2 + 1.2) * c, y: gy + 2.9, z: gz - k * (gateW / 2 + 1.2) * s, size: 0.6, bracket: true });
    }
    b.box({ x: gx, z: gz, y: gy + 5.3, w: gateW + 2.4, h: 0.7, d: 1.3, yaw, mat: 'wood', col: DARK, bottom: true });
    b.box({ x: gx, z: gz, y: gy + 6.0, w: gateW + 2.6, h: 0.22, d: 1.4, yaw, mat: 'gold', col: GOLD, solid: false });
    b.gable({ x: gx, z: gz, y: gy + 6.2, w: 2.6, d: gateW + 3.2, h: 1.1, yaw: yaw + Math.PI / 2, over: 0.3, thick: 0.3, col: [1.2, 1.05, 0.8] });
  },
  /** Edras: palisade fort on the hilltop with the Golden Hall of the Eastfold and a watch tower. */
  _keep(ctx, b, W, K) {
    const y = K.y;
    // gate faces south (towards the spawn on the approach road): angle +90° in x/z
    this.palisade(ctx, b, W, K.x, K.z, K.r1 - 3, y, Math.PI / 2, 7);
    // great hall in the middle, facing south
    this.house(b, W, K.x, y, K.z - 6, 0, 13, 24, true);
    // round timber watch tower on the north-east side
    const tx = K.x + 22, tz = K.z - 18, ty = W.heightAt(tx, tz);
    b.cylinder({ x: tx, z: tz, y: ty - 0.5, r: 3.2, rTop: 2.8, h: 11, seg: 16, mat: 'wood', col: b.tone(1.15, 0.2) });
    b.cylinder({ x: tx, z: tz, y: ty + 10.5, r: 3.6, h: 0.4, seg: 16, mat: 'wood', col: DARK });
    b.cylinder({ x: tx, z: tz, y: ty + 12.6, r: 3.2, rTop: 0.05, h: 3.6, seg: 16, mat: 'thatch' });
    for (let i = 0; i < 8; i++) { const a = (i / 8) * TAU; b.box({ x: tx + Math.cos(a) * 3.35, z: tz + Math.sin(a) * 3.35, y: ty + 10.9, w: 1.4, h: 0.9, d: 0.3, yaw: Math.PI / 2 - a, mat: 'wood', col: DARK, solid: false }); }
    W.addFire({ x: tx, y: ty + 11.4, z: tz, size: 0.9, power: 2 });
    // banner pole with the white horse banner of Rohan (gold field, green) in front of the hall
    const bx = K.x - 9, bz = K.z + 13, by = W.heightAt(bx, bz);
    b.cylinder({ x: bx, z: bz, y: by - 0.3, r: 0.12, rTop: 0.1, h: 9, seg: 6, mat: 'wood', col: DARK });
    b.quad('cloth', [bx, by + 5.2, bz], [bx + 0.05, by + 5.2, bz + 3.2], [bx + 0.05, by + 8.6, bz + 3.2], [bx, by + 8.6, bz], [1, 0, 0], { col: [1.25, 1.0, 0.45] });
    b.cylinder({ x: K.x + 10, z: K.z + 14, y: y - 0.1, r: 1.4, rTop: 1.1, h: 0.6, seg: 10 }); W.addFire({ x: K.x + 10, y: y + 0.2, z: K.z + 14, size: 1.3, power: 2, smoke: true });
  },
  _village(ctx, b, W, v) {
    const r = rng(v.x * 13 + 7), houses = v.id === 'underharrow' ? 7 : 5;
    for (let i = 0; i < houses; i++) {
      const a = (i / houses) * TAU + 0.4, R = v.r * (0.42 + r() * 0.22), x = v.x + Math.cos(a) * R, z = v.z + Math.sin(a) * R;
      if (W.heightAt(x, z) < ctx.layout.river.level + 1) continue;
      this.house(b, W, x, W.heightAt(x, z), z, Math.PI / 2 - a + (r() - 0.5) * 0.4, 5.5 + r() * 1.5, 7.5 + r() * 2);
    }
    // well in the middle
    const y = W.heightAt(v.x, v.z);
    b.ring({ x: v.x, z: v.z, r0: 0.75, r1: 1.1, y0: y - 0.4, y1: y + 0.85, seg: 14 }); b.solid(ctx.collision.addCylinder({ x: v.x, z: v.z, r: 1.1, y0: y, y1: y + 0.85 }));
    for (const s of [1, -1]) b.box({ x: v.x + s, z: v.z, y, w: 0.16, h: 2.5, d: 0.16, mat: 'wood', solid: false });
    b.beam([v.x - 1.1, y + 2.4, v.z], [v.x + 1.1, y + 2.4, v.z], 0.14); b.gable({ x: v.x, z: v.z, y: y + 2.4, w: 1.6, d: 2.2, h: 0.7, yaw: Math.PI / 2, over: 0.2, thick: 0.14 });
    // haystacks and a cart
    for (let i = 0; i < 2; i++) { const a = r() * TAU, x = v.x + Math.cos(a) * v.r * 0.8, z = v.z + Math.sin(a) * v.r * 0.8, yy = W.heightAt(x, z); b.cylinder({ x, z, y: yy - 0.1, r: 1.15, rTop: 0.75, h: 1.1, seg: 12, mat: 'thatch' }); b.cylinder({ x, z, y: yy + 1, r: 0.75, rTop: 0.1, h: 0.55, seg: 12, mat: 'thatch', solid: false }); }
    W.addFire({ x: v.x + 3, y: y + 0.1, z: v.z + 3, size: 1.1, power: 1.5, smoke: true });
  },
  _outpost(ctx, b, W, o) {
    // East-watch: a small earthen ring with a watchtower and a beacon (QRF / beacon system comes in its own block)
    const y = o.y;
    b.cylinder({ x: o.x, z: o.z, y: y - 0.5, r: 3, rTop: 2.6, h: 9, seg: 14, mat: 'wood', col: b.tone(1.1, 0.2) });
    b.cylinder({ x: o.x, z: o.z, y: y + 8.5, r: 3.4, h: 0.4, seg: 14, mat: 'wood', col: DARK });
    b.cylinder({ x: o.x, z: o.z, y: y + 10.4, r: 3, rTop: 0.05, h: 3.2, seg: 14, mat: 'thatch' });
    b.cylinder({ x: o.x - 9, z: o.z + 4, y: y - 0.2, r: 1.6, rTop: 1.4, h: 1.2, seg: 10, mat: 'stone' });
    W.addFire({ x: o.x - 9, y: y + 1.0, z: o.z + 4, size: 1.6, power: 2.5, smoke: true }); // beacon
    this.house(b, W, o.x + 9, W.heightAt(o.x + 9, o.z - 3), o.z - 3, 0.3, 5, 7);
  },
  /** Arched timber-and-stone bridge over the river. */
  _bridge(ctx, b, g) {
    const yaw = g.yaw ?? 0, c = Math.cos(yaw), s = Math.sin(yaw), L = (a, d) => [g.x + a * c + d * s, g.z - a * s + d * c], y = g.y, n = Math.max(2, Math.round(g.len / 4));
    b.box({ x: g.x, z: g.z, y: y - 0.6, w: 5, h: 0.6, d: g.len, yaw, mat: 'wood', bottom: true });
    for (const k of [1, -1]) { let [x, z] = L(2.4 * k, 0); b.box({ x, z, y, w: 0.35, h: 0.9, d: g.len, yaw, mat: 'wood', solid: false, col: DARK }); [x, z] = L(0, k * (g.len / 2 + 0.4)); b.box({ x, z, y: y - 4.5, w: 5.6, h: 4.5, d: 2.6, yaw, mat: 'stone' }); }
    for (let i = 0; i <= n; i++) { const [x, z] = L(0, (i / n - 0.5) * g.len); b.box({ x, z, y: g.water - 2, w: 4.2, h: y - 0.6 - g.water + 2, d: 1.4, yaw, mat: 'stone', top: [1, 0.8] }); }
    b.solid(ctx.collision.addBox({ x: g.x, z: g.z, w: 5, d: g.len, yaw, y0: y - 0.6, y1: y }));
  },
  _roads(ctx, b, W, L) {
    // Roads are drawn by the terrain shader (dirt channel) so they hug the ground; here we only add field detail.
    // fields: ploughed strips, some with golden wheat
    const r = rng(5);
    for (const f of fields) {
      const y = W.heightAt(f.x, f.z);
      if (!f.crop) { b.box({ x: f.x, z: f.z, y: y - 0.25, w: f.w, h: 0.35, d: f.d, mat: 'mud', solid: false, col: [0.8, 0.7, 0.6] }); continue; }
      const rows = Math.floor(f.d / 1.4);
      for (let i = 0; i < rows; i++) { const z = f.z - f.d / 2 + (i + 0.5) * (f.d / rows); b.box({ x: f.x, z, y: W.heightAt(f.x, z) - 0.2, w: f.w, h: 0.45, d: f.d / rows * 0.6, mat: 'thatch', solid: false, col: [1.35, 1.12, 0.62] }); }
      // low wattle fence around the field
      for (const [ox, oz, w, d] of [[0, -f.d / 2, f.w, 0.1], [0, f.d / 2, f.w, 0.1], [-f.w / 2, 0, 0.1, f.d], [f.w / 2, 0, 0.1, f.d]]) b.box({ x: f.x + ox, z: f.z + oz, y: y - 0.1, w: w || 0.15, h: 0.9, d: d || 0.15, mat: 'wood', solid: false, col: b.tone(1, 0.2) });
      void r;
    }
  },
  _river(ctx) {
    // water ribbon of the Snowbourn, following the terrain's carved bed
    const L = ctx.layout, T = ctx.services.terrain, m = T.model, K = 6, half = L.river.w * 0.5 + 1.4, p = [], u = [], ix = [];
    const z0 = -L.half, z1 = L.half, step = 6;
    let i = 0;
    for (let z = z0; z <= z1 + 1e-6; z += step, i++) {
      const x = riverX(z), y = riverY(z);
      for (let k = 0; k <= K; k++) { const o = (k / K) * 2 - 1; p.push(x + o * half, y + 0.04, z); u.push(o * half * 0.5, z * 0.5); if (k < K && z + step <= z1 + 1e-6) { const a = i * (K + 1) + k; ix.push(a, a + K + 1, a + 1, a + 1, a + K + 1, a + K + 2); } }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(ix); g.computeVertexNormals();
    const mesh = (this.river = new THREE.Mesh(g, waterMaterial(ctx)));
    mesh.receiveShadow = true; mesh.name = 'snowbourn'; mesh.userData.global = true; ctx.scene.add(mesh);
    ctx.world.waterLevelAt = (x, z) => { const d = m.riverDist(x, z); return d < half + 1 ? riverY(z) : null; };
    ctx.world.bound = L.half - 12;
  },
  dispose(ctx) { this.b.dispose(); this.river.geometry.dispose(); this.river.removeFromParent(); },
};

import { waterMaterial } from '../core/water.js';
