// Shared math helpers: noise, seeded random, paths
export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const TAU = Math.PI * 2;

export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const P = new Uint8Array(512);
{ const r = rng(1937), a = Array.from({ length: 256 }, (_, i) => i);
  for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [a[i], a[j]] = [a[j], a[i]]; }
  for (let i = 0; i < 512; i++) P[i] = a[i & 255]; }
const G = Array.from({ length: 16 }, (_, i) => [Math.cos((i / 16) * TAU), Math.sin((i / 16) * TAU)]);
const mod = (a, n) => ((a % n) + n) % n;

/** 2D gradient noise in [-1,1]; tileable if `per` is given */
export function noise2(x, y, per = 256) {
  const X = Math.floor(x), Y = Math.floor(y), fx = x - X, fy = y - Y;
  const x0 = mod(X, per) & 255, x1 = mod(X + 1, per) & 255, y0 = mod(Y, per) & 255, y1 = mod(Y + 1, per) & 255;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const g = (h, a, b) => { const q = G[h & 15]; return q[0] * a + q[1] * b; };
  const a = g(P[P[x0] + y0], fx, fy), b = g(P[P[x1] + y0], fx - 1, fy);
  const c = g(P[P[x0] + y1], fx, fy - 1), d = g(P[P[x1] + y1], fx - 1, fy - 1);
  return (a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v) * 1.45;
}
export function fbm(x, y, oct = 4, per = 256) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * noise2(x * f, y * f, per * f); f *= 2; a *= 0.5; }
  return s;
}
export function ridged(x, y, oct = 4, per = 256) {
  let s = 0, a = 0.5, f = 1;
  for (let i = 0; i < oct; i++) { s += a * (1 - Math.abs(noise2(x * f, y * f, per * f))); f *= 2; a *= 0.5; }
  return s;
}

/** Smooth path (Catmull-Rom) with evenly spaced samples. n is the left-hand normal. */
export class Path {
  constructor(pts, step = 1) {
    const dense = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[Math.max(0, i - 1)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[Math.min(pts.length - 1, i + 2)];
      for (let k = 0; k < 24; k++) {
        const t = k / 24, t2 = t * t, t3 = t2 * t;
        dense.push([0, 1, 2].map((j) => 0.5 * (2 * p1[j] + (p2[j] - p0[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2 + (3 * p1[j] - p0[j] - 3 * p2[j] + p3[j]) * t3)));
      }
    }
    dense.push([...pts[pts.length - 1]]);
    const D = [0];
    for (let i = 1; i < dense.length; i++) D.push(D[i - 1] + Math.hypot(dense[i][0] - dense[i - 1][0], dense[i][2] - dense[i - 1][2]));
    this.dense = dense; this.D = D; this.length = D[D.length - 1];
    const n = Math.max(1, Math.round(this.length / step));
    this.pts = Array.from({ length: n + 1 }, (_, i) => this.at((i / n) * this.length));
  }
  at(d) {
    d = clamp(d, 0, this.length);
    const { D, dense } = this;
    let lo = 0, hi = D.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (D[m] <= d) lo = m; else hi = m; }
    const a = dense[lo], b = dense[hi], L = D[hi] - D[lo] || 1, t = (d - D[lo]) / L;
    const tx = (b[0] - a[0]) / L, tz = (b[2] - a[2]) / L;
    return { x: lerp(a[0], b[0], t), y: lerp(a[1], b[1], t), z: lerp(a[2], b[2], t), tx, tz, nx: tz, nz: -tx, d };
  }
  /** Nearest point: {dist, y, d, side} */
  nearest(x, z) {
    let best = 1e18, y = 0, d = 0, side = 0;
    const p = this.pts;
    for (let i = 0; i < p.length - 1; i++) {
      const a = p[i], b = p[i + 1], ex = b.x - a.x, ez = b.z - a.z;
      const t = clamp(((x - a.x) * ex + (z - a.z) * ez) / (ex * ex + ez * ez));
      const qx = x - a.x - ex * t, qz = z - a.z - ez * t, q = qx * qx + qz * qz;
      if (q < best) { best = q; y = lerp(a.y, b.y, t); d = lerp(a.d, b.d, t); side = qx * a.nx + qz * a.nz; }
    }
    return { dist: Math.sqrt(best), y, d, side };
  }
}
/** Smooth interpolation of an ascending table [[x,y],...] */
export function table(rows) {
  return (v) => {
    if (v <= rows[0][0]) return rows[0][1];
    for (let i = 1; i < rows.length; i++) if (v <= rows[i][0]) return lerp(rows[i - 1][1], rows[i][1], smooth(rows[i - 1][0], rows[i][0], v) * 0.5 + 0.5 * (v - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]));
    return rows[rows.length - 1][1];
  };
}
