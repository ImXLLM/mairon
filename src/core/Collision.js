// Collision service. Shapes can be added or removed at runtime (needed for building).
// Shapes: box (optional slope along local z), ring (arc sector), helix (spiral stair)
import { clamp, TAU } from './math.js';
const CELL = 8;
const wrap = (a) => ((a % TAU) + TAU) % TAU;

export class Collision {
  constructor() { this.grid = new Map(); this.list = new Set(); this.stamp = 0; }

  addBox({ x, z, w, d, yaw = 0, y0, y1, y1b = y1 }) {
    const c = Math.cos(yaw), s = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const ex = Math.abs(c) * hw + Math.abs(s) * hd, ez = Math.abs(s) * hw + Math.abs(c) * hd;
    return this._insert({ t: 0, x, z, hw, hd, c, s, y0, y1, y1b, ex, ez });
  }
  addCylinder({ x, z, r, y0, y1 }) { return this.addRing({ x, z, r0: 0, r1: r, a0: 0, a1: TAU, y0, y1 }); }
  addRing({ x, z, r0, r1, a0 = 0, a1 = TAU, y0, y1 }) {
    return this._insert({ t: 1, x, z, r0, r1, a0: wrap(a0), span: a1 - a0, y0, y1, ex: r1, ez: r1 });
  }
  addHelix({ x, z, r0, r1, a0, y0, y1, pitch, thick = 0.35 }) {
    return this._insert({ t: 2, x, z, r0, r1, a0, y0, y1, pitch, thick, ex: r1, ez: r1 });
  }
  remove(col) {
    this.list.delete(col);
    for (const k of col.cells) { const a = this.grid.get(k); a.splice(a.indexOf(col), 1); }
  }
  _insert(col) {
    col.cells = []; col.stamp = 0;
    const m = 0.6;
    for (let i = Math.floor((col.x - col.ex - m) / CELL); i <= Math.floor((col.x + col.ex + m) / CELL); i++)
      for (let j = Math.floor((col.z - col.ez - m) / CELL); j <= Math.floor((col.z + col.ez + m) / CELL); j++) {
        const k = i * 32768 + j; // wide key: cells never collide at continent scale (cells up to ±10k)
        if (!this.grid.has(k)) this.grid.set(k, []);
        this.grid.get(k).push(col); col.cells.push(k);
      }
    this.list.add(col);
    return col;
  }
  near(x, z) { return this.grid.get(Math.floor(x / CELL) * 32768 + Math.floor(z / CELL)) || []; }

  /** Height of a shape's top surface at a point, or null if the point is not on it */
  _top(o, x, z, m, limit) {
    const dx = x - o.x, dz = z - o.z;
    if (o.t === 0) {
      const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      if (Math.abs(lx) > o.hw + m || Math.abs(lz) > o.hd + m) return null;
      return o.y1 === o.y1b ? o.y1 : o.y1 + (o.y1b - o.y1) * clamp((lz + o.hd) / (2 * o.hd));
    }
    const r = Math.hypot(dx, dz);
    if (r > o.r1 + m || r < o.r0 - m) return null;
    const a = Math.atan2(dz, dx);
    if (o.t === 1) {
      if (o.span < TAU - 1e-3) { const e = m / Math.max(r, 0.5); if (wrap(a - o.a0 + e) > o.span + 2 * e) return null; }
      return o.y1;
    }
    const base = o.y0 + (wrap(a - o.a0) / TAU) * o.pitch;
    const k = Math.floor((Math.min(limit, o.y1 + 0.2) - base) / o.pitch);
    if (k < 0) return null;
    const y = base + k * o.pitch;
    return y > o.y1 + 0.2 ? null : y;
  }
  /** Highest standable surface not above `limit` */
  floorAt(x, z, limit, terrainY = -1e9) {
    let best = terrainY;
    for (const o of this.near(x, z)) {
      const t = this._top(o, x, z, 0.18, limit);
      if (t !== null && t <= limit && t > best) best = t;
    }
    return best;
  }
  ceilingAt(x, z, from) {
    let best = 1e9;
    for (const o of this.near(x, z)) {
      if (o.t === 2) {
        const t = this._top(o, x, z, 0, from + o.pitch);
        if (t !== null && t - o.thick >= from - 0.1) best = Math.min(best, t - o.thick);
      } else if (o.y0 >= from - 0.3 && this._top(o, x, z, 0, 1e9) !== null) best = Math.min(best, o.y0);
    }
    return best;
  }
  /** Is anything occupying this point in [ya,yb]? (for placement) */
  occupied(x, z, m = 0, ya = -1e9, yb = 1e9) {
    for (const o of this.near(x, z)) {
      const t = this._top(o, x, z, m, 1e9);
      if (t !== null && t > ya && o.y0 < yb) return true;
    }
    return false;
  }
  /** Push a circle out of solids. p is modified. */
  resolve(p, R, feet, height, step) {
    for (let it = 0; it < 3; it++) {
      let hit = false;
      for (const o of this.near(p.x, p.z)) {
        if (o.t === 2 || o.y0 > feet + height || Math.max(o.y1, o.y1b ?? -1e9) <= feet + step) continue;
        const dx = p.x - o.x, dz = p.z - o.z;
        if (o.t === 0) {
          const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
          const qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hd, o.hd);
          if (o.y1 !== o.y1b && o.y1 + (o.y1b - o.y1) * ((qz + o.hd) / (2 * o.hd)) <= feet + step) continue;
          let ox = lx - qx, oz = lz - qz; const d2 = ox * ox + oz * oz;
          if (d2 >= R * R) continue;
          let mx, mz;
          if (d2 > 1e-8) { const d = Math.sqrt(d2), k = (R - d) / d; mx = ox * k; mz = oz * k; }
          else { const px = o.hw - Math.abs(lx), pz = o.hd - Math.abs(lz);
            if (px < pz) { mx = (px + R) * (lx < 0 ? -1 : 1); mz = 0; } else { mx = 0; mz = (pz + R) * (lz < 0 ? -1 : 1); } }
          p.x += mx * o.c + mz * o.s; p.z += -mx * o.s + mz * o.c; hit = true;
        } else {
          const r = Math.hypot(dx, dz) || 1e-4;
          if (r >= o.r1 + R || r <= o.r0 - R) continue;
          const ux = dx / r, uz = dz / r;
          if (o.span < TAU - 1e-3) {
            const a = wrap(Math.atan2(dz, dx) - o.a0);
            if (a > o.span) {
              const toEnd = (a - o.span) * r, toStart = (TAU - a) * r, g = Math.min(toEnd, toStart);
              if (g >= R) continue;
              const sg = toEnd < toStart ? 1 : -1, k = (R - g) * sg;
              p.x += -uz * k; p.z += ux * k; hit = true; continue;
            }
          }
          const out = o.r1 + R - r, inn = r - (o.r0 - R);
          const k = o.r0 <= 0 || out < inn ? out : -inn;
          p.x += ux * k; p.z += uz * k; hit = true;
        }
      }
      if (!hit) break;
    }
  }
}
