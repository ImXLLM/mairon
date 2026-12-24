// Structure builder: every piece creates both visuals and collision, and in the end
// everything is merged per material. The player's building system can use this class too.
import * as THREE from 'three';
import { TAU, rng, lerp, noise2 } from './math.js';

const V = (x, y, z) => [x, y, z];
export class Builder {
  constructor(ctx, name, seed = 1) {
    this.ctx = ctx; this.name = name; this.buf = {}; this.rand = rng(seed); this.colliders = []; this.meshes = [];
  }
  _b(mat) { return (this.buf[mat] ??= { p: [], n: [], u: [], c: [] }); }
  tone(base = 1, vary = 0.1) { const k = base * (1 + (this.rand() - 0.5) * vary); return [k, k, k]; }

  /** Quad; `out` is the approximate outward direction so winding is fixed automatically. */
  quad(mat, a, b, c, d, out, { uv, col = [1, 1, 1], col2 = col, normals } = {}) {
    const e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], e3 = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
    const cr = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]];
    let n = cr(e1, e2); const n2 = cr(e2, e3); n = [n[0] + n2[0], n[1] + n2[1], n[2] + n2[2]];
    const L = Math.hypot(...n) || 1; n = n.map((v) => v / L);
    let P = [a, b, c, d], C = [col, col, col2, col2], N = normals, U = uv;
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    if (flip) n = n.map((v) => -v);
    if (!U) {
      if (Math.abs(n[1]) > 0.75) U = P.map((p) => [p[0], p[2]]);
      else { const h = Math.hypot(n[0], n[2]), tx = -n[2] / h, tz = n[0] / h; U = P.map((p) => [p[0] * tx + p[2] * tz, p[1] / Math.max(h, 0.3)]); }
    }
    if (flip) { P = [a, d, c, b]; U = [U[0], U[3], U[2], U[1]]; C = [C[0], C[3], C[2], C[1]]; if (N) N = [N[0], N[3], N[2], N[1]]; }
    const B = this._b(mat);
    for (const i of [0, 1, 2, 0, 2, 3]) { B.p.push(...P[i]); B.n.push(...(N ? N[i] : n)); B.u.push(...U[i]); B.c.push(...C[i]); }
  }
  tri(mat, a, b, c, out, o) { this.quad(mat, a, b, c, c, out, o); }

  /** Add a ready-made geometry */
  geo(mat, g, m, col = [1, 1, 1]) {
    const q = (g.index ? g.toNonIndexed() : g.clone()); if (m) q.applyMatrix4(m);
    const B = this._b(mat), P = q.attributes.position, N = q.attributes.normal, U = q.attributes.uv;
    for (let i = 0; i < P.count; i++) {
      B.p.push(P.getX(i), P.getY(i), P.getZ(i)); B.n.push(N.getX(i), N.getY(i), N.getZ(i));
      B.u.push(U ? U.getX(i) * 2 : 0, U ? U.getY(i) * 2 : 0); B.c.push(...col);
    }
  }
  solid(c) { this.colliders.push(c); return c; }

  /** Box: y is the bottom. top=[sx,sz] tapers the top of the box. */
  box({ x, y, z, w, h, d, yaw = 0, mat = 'stone', solid = true, col, top = [1, 1], bottom = false, shade = 0 }) {
    col ??= this.tone(); const lo = shade ? col.map((v) => v * (1 - shade)) : col;
    const c = Math.cos(yaw), s = Math.sin(yaw), hw = w / 2, hd = d / 2;
    const W = (lx, ly, lz) => V(x + lx * c + lz * s, y + ly, z - lx * s + lz * c), D = (lx, lz) => V(lx * c + lz * s, 0, -lx * s + lz * c);
    const tw = hw * top[0], td = hd * top[1], o = { col: lo, col2: col };
    const grain = mat === 'wood' && h < Math.max(w, d) * 0.6; // horizontal beam: wood grain runs lengthwise
    const uvs = (ax, len) => (grain ? [[y, ax], [y, ax + len], [y + h, ax + len], [y + h, ax]] : [[ax, y], [ax + len, y], [ax + len, y + h], [ax, y + h]]);
    this.quad(mat, W(-hw, 0, hd), W(hw, 0, hd), W(tw, h, td), W(-tw, h, td), D(0, 1), { ...o, uv: uvs(-hw + x, w) });
    this.quad(mat, W(hw, 0, -hd), W(-hw, 0, -hd), W(-tw, h, -td), W(tw, h, -td), D(0, -1), { ...o, uv: uvs(-hw + z, w) });
    this.quad(mat, W(hw, 0, hd), W(hw, 0, -hd), W(tw, h, -td), W(tw, h, td), D(1, 0), { ...o, uv: uvs(-hd + x, d) });
    this.quad(mat, W(-hw, 0, -hd), W(-hw, 0, hd), W(-tw, h, td), W(-tw, h, -td), D(-1, 0), { ...o, uv: uvs(-hd + z, d) });
    const tuv = d > w && mat === 'wood' ? [[-tw, td], [tw, td], [tw, -td], [-tw, -td]] : mat === 'wood' ? [[td, -tw], [td, tw], [-td, tw], [-td, -tw]] : [[x - tw, z + td], [x + tw, z + td], [x + tw, z - td], [x - tw, z - td]];
    if (tw > 0.01 && td > 0.01) this.quad(mat, W(-tw, h, td), W(tw, h, td), W(tw, h, -td), W(-tw, h, -td), V(0, 1, 0), { col, uv: tuv });
    if (bottom) this.quad(mat, W(-hw, 0, hd), W(hw, 0, hd), W(hw, 0, -hd), W(-hw, 0, -hd), V(0, -1, 0), { col: lo });
    if (solid) return this.solid(this.ctx.collision.addBox({ x, z, w, d, yaw, y0: y, y1: y + h }));
  }
  /** Beam between two points */
  beam(a, b, t, mat = 'wood', col = this.tone(), t2 = t) {
    const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length();
    const g = new THREE.BoxGeometry(t, L, t2), uv = g.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * t * 0.5, uv.getY(i) * L * 0.5);
    const m = new THREE.Matrix4().compose(new THREE.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()), new THREE.Vector3(1, 1, 1));
    this.geo(mat, g, m, col);
  }
  cylinder({ x, y, z, r, rTop = r, h, seg = 14, mat = 'stone', solid = true, cap = true, col = this.tone() }) {
    this._tube(mat, x, z, seg, 0, TAU, [[r, y], [rTop, y + h]], 1, col);
    if (cap) for (let i = 0; i < seg; i++) {
      const a = (i / seg) * TAU, b = ((i + 1) / seg) * TAU, Y = y + h;
      this.tri(mat, V(x, Y, z), V(x + rTop * Math.cos(a), Y, z + rTop * Math.sin(a)), V(x + rTop * Math.cos(b), Y, z + rTop * Math.sin(b)), V(0, 1, 0), { col });
    }
    if (solid) this.solid(this.ctx.collision.addCylinder({ x, z, r: Math.max(r, rTop), y0: y, y1: y + h }));
  }
  /** Surface of revolution from profile [[r,y],...]; sign=1 faces outward */
  _tube(mat, x, z, seg, a0, a1, prof, sign, col, skip) {
    for (let i = 0; i < seg; i++) {
      const a = lerp(a0, a1, i / seg), b = lerp(a0, a1, (i + 1) / seg), ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
      for (let k = 0; k < prof.length - 1; k++) {
        const [r0, y0] = prof[k], [r1, y1] = prof[k + 1];
        if (skip?.(i, y0, y1)) continue;
        const sl = (r0 - r1) / (Math.hypot(y1 - y0, r0 - r1) || 1), hz = Math.sqrt(1 - sl * sl), R = Math.max(r0, r1);
        const na = [ca * hz * sign, sl * sign, sa * hz * sign], nb = [cb * hz * sign, sl * sign, sb * hz * sign];
        this.quad(mat, V(x + ca * r0, y0, z + sa * r0), V(x + cb * r0, y0, z + sb * r0), V(x + cb * r1, y1, z + sb * r1), V(x + ca * r1, y1, z + sa * r1),
          [(ca + cb) * sign, sl * sign * 0.1, (sa + sb) * sign], { uv: [[a * R, y0], [b * R, y0], [b * R, y1], [a * R, y1]], col, normals: [na, nb, nb, na] });
      }
    }
  }
  /** Ring wall with thickness */
  ring({ x, z, r0, r1, a0 = 0, a1 = TAU, y0, y1, mat = 'stone', topMat = mat, batter = 0, seg, solid = true, col = [1, 1, 1], bottom = false }) {
    seg ??= Math.max(4, Math.ceil(((a1 - a0) * r1) / 1.6));
    this._tube(mat, x, z, seg, a0, a1, batter ? [[r1 + batter, y0], [r1, lerp(y0, y1, 0.55)], [r1, y1]] : [[r1, y0], [r1, y1]], 1, col);
    this._tube(mat, x, z, seg, a0, a1, [[r0, y0], [r0, y1]], -1, col);
    const flat = (Y, up, m) => { for (let i = 0; i < seg; i++) {
      const a = lerp(a0, a1, i / seg), b = lerp(a0, a1, (i + 1) / seg), q = (r, t) => V(x + r * Math.cos(t), Y, z + r * Math.sin(t));
      this.quad(m, q(r0, a), q(r1, a), q(r1, b), q(r0, b), V(0, up, 0), { col, uv: [[r0, a * r1], [r1, a * r1], [r1, b * r1], [r0, b * r1]] });
    } };
    flat(y1, 1, topMat); if (bottom) flat(y0, -1, mat);
    if (a1 - a0 < TAU - 1e-3) for (const [t, s] of [[a0, -1], [a1, 1]]) {
      const c = Math.cos(t), k = Math.sin(t);
      this.quad(mat, V(x + c * r0, y0, z + k * r0), V(x + c * (r1 + batter), y0, z + k * (r1 + batter)), V(x + c * r1, y1, z + k * r1), V(x + c * r0, y1, z + k * r0), V(-k * s, 0, c * s), { col });
    }
    if (solid) this.solid(this.ctx.collision.addRing({ x, z, r0, r1, a0, a1, y0, y1 }));
  }
  /** Merlons around a ring */
  ringMerlons({ x, z, r, a0 = 0, a1 = TAU, y, len = 1.6, gap = 0.7, h = 0.7, thick = 0.7, mat = 'stone' }) {
    const n = Math.max(1, Math.round(((a1 - a0) * r) / (len + gap)));
    for (let i = 0; i < n; i++) {
      const a = lerp(a0, a1, (i + 0.5) / n), w = ((a1 - a0) * r) / n - gap;
      this.box({ x: x + r * Math.cos(a), y, z: z + r * Math.sin(a), w, h, d: thick, yaw: Math.PI / 2 - a, mat, solid: false, top: [0.97, 0.8] });
    }
  }
  /** Wall with a semicircular arch. Local z axis is the wall depth. */
  arch({ x, y, z, w, h, d, yaw = 0, open, rise, mat = 'stone', yBase = y, jambs = true, trim = true }) {
    const c = Math.cos(yaw), s = Math.sin(yaw), W = (lx, ly, lz) => V(x + lx * c + lz * s, ly, z - lx * s + lz * c), D = (lx, ly, lz) => V(lx * c + lz * s, ly, -lx * s + lz * c);
    const hw = w / 2, o = open / 2, hd = d / 2, spring = y + rise - o, T = y + h, col = this.tone(1, 0.04), N = 12;
    for (const f of [1, -1]) {
      if (jambs) for (const k of [1, -1]) this.quad(mat, W(o * k, yBase, hd * f), W(hw * k, yBase, hd * f), W(hw * k, T, hd * f), W(o * k, T, hd * f), D(0, 0, f), { col });
      for (let i = 0; i < N; i++) {
        const a = Math.PI * (i / N), b = Math.PI * ((i + 1) / N), A = [Math.cos(a) * o, spring + Math.sin(a) * o], B = [Math.cos(b) * o, spring + Math.sin(b) * o];
        this.quad(mat, W(A[0], A[1], hd * f), W(A[0], T, hd * f), W(B[0], T, hd * f), W(B[0], B[1], hd * f), D(0, 0, f), { col });
        if (f === 1) this.quad(mat, W(A[0], A[1], hd), W(A[0], A[1], -hd), W(B[0], B[1], -hd), W(B[0], B[1], hd), D(-(A[0] + B[0]), -Math.sin((a + b) / 2) * o, 0), { col: col.map((v) => v * 0.8) });
        if (trim) { // arch voussoirs
          const m = (a + b) / 2, R = o + 0.22, g = new THREE.BoxGeometry(((Math.PI * R) / N) * 0.94, 0.44, 0.16), M = new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)
            .multiply(new THREE.Matrix4().makeTranslation(Math.cos(m) * R, spring + Math.sin(m) * R, (hd + 0.05) * f)).multiply(new THREE.Matrix4().makeRotationZ(m - Math.PI / 2));
          this.geo(mat, g, M, this.tone(1.12, 0.14));
        }
      }
    }
    for (const k of [1, -1]) {
      this.quad(mat, W(o * k, yBase, hd), W(o * k, yBase, -hd), W(o * k, spring, -hd), W(o * k, spring, hd), D(-k, 0, 0), { col: col.map((v) => v * 0.85) });
      if (jambs) this.quad(mat, W(hw * k, yBase, hd), W(hw * k, yBase, -hd), W(hw * k, T, -hd), W(hw * k, T, hd), D(k, 0, 0), { col });
      const cx = ((o + hw) / 2) * k; if (jambs) this.solid(this.ctx.collision.addBox({ x: x + cx * c, z: z - cx * s, w: hw - o, d, yaw, y0: yBase, y1: T }));
    }
    this.quad('pave', W(-hw, T, hd), W(hw, T, hd), W(hw, T, -hd), W(-hw, T, -hd), V(0, 1, 0), { col });
    this.solid(this.ctx.collision.addBox({ x, z, w: open, d, yaw, y0: y + rise - 0.25, y1: T }));
  }
  /** Stairs/ramp from a=[x,y,z] to b */
  stairs({ a, b, width, mat = 'pave', side = 'stone', base, steps = true, solid = true }) {
    const dx = b[0] - a[0], dz = b[2] - a[2], L = Math.hypot(dx, dz), yaw = Math.atan2(dx, dz), ux = dx / L, uz = dz / L, H = b[1] - a[1];
    const lx = uz, lz = -ux, hw = width / 2, n = steps ? Math.max(1, Math.round(Math.abs(H) / 0.28)) : 1; base ??= Math.min(a[1], b[1]) - 1;
    const P = (d, o, y) => V(a[0] + ux * d + lx * o, y, a[2] + uz * d + lz * o);
    for (let i = 0; i < n; i++) {
      const d0 = (i / n) * L, d1 = ((i + 1) / n) * L, y0 = a[1] + (H * i) / n, y1 = a[1] + (H * (i + 1)) / n, col = this.tone(1, 0.14);
      const top = steps ? Math.max(y0, y1) - 0.02 : null, ya = steps ? top : a[1], yb = steps ? top : b[1], riser = H > 0 ? d0 : d1;
      this.quad(mat, P(d0, -hw, ya), P(d0, hw, ya), P(d1, hw, yb), P(d1, -hw, yb), V(0, 1, 0), { col, uv: [[-hw, d0], [hw, d0], [hw, d1], [-hw, d1]] });
      if (steps) this.quad(mat, P(riser, -hw, Math.min(y0, y1) - 0.02), P(riser, hw, Math.min(y0, y1) - 0.02), P(riser, hw, top), P(riser, -hw, top), V(-ux * Math.sign(H), 0, -uz * Math.sign(H)), { col: col.map((v) => v * 0.8) });
      for (const k of [1, -1]) this.quad(side, P(d0, hw * k, base), P(d1, hw * k, base), P(d1, hw * k, yb), P(d0, hw * k, ya), V(lx * k, 0, lz * k));
    }
    this.quad(side, P(L, -hw, base), P(L, hw, base), P(L, hw, b[1]), P(L, -hw, b[1]), V(ux, 0, uz));
    this.quad(side, P(0, -hw, base), P(0, hw, base), P(0, hw, a[1]), P(0, -hw, a[1]), V(-ux, 0, -uz));
    if (solid) this.solid(this.ctx.collision.addBox({ x: a[0] + dx / 2, z: a[2] + dz / 2, w: width, d: L, yaw, y0: base, y1: a[1], y1b: b[1] }));
  }
  /**
   * Wall or bridge along a path. top(p) is deck height, soffit(p) is arch underside height or null.
   */
  sweep({ path, half, top, base, soffit = () => null, batter = 0, batterY, mat = 'stone', topMat = 'pave', from = 0 }) {
    const P = path.pts, C = this.ctx.collision;
    const col = (p) => { const k = 0.98 + noise2(p.d * 0.15, 3) * 0.07; return [k, k, k]; };
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], mid = path.at((a.d + b.d) / 2), sa = soffit(mid), arch = sa !== null;
      const at = (p, o, y) => V(p.x + p.nx * o, y, p.z + p.nz * o), ta = top(a), tb = top(b), ba = base(a), bb = base(b), ca = col(a);
      this.quad(topMat, at(a, -half, ta), at(a, half, ta), at(b, half, tb), at(b, -half, tb), V(0, 1, 0), { uv: [[-half, a.d], [half, a.d], [half, b.d], [-half, b.d]], col: ca });
      for (const k of [1, -1]) {
        const out = V(mid.nx * k, 0, mid.nz * k), na = [a.nx * k, 0, a.nz * k], nb = [b.nx * k, 0, b.nz * k], sm = { col: ca, normals: [na, nb, nb, na] };
        if (arch) { const s0 = soffit(a) ?? sa, s1 = soffit(b) ?? sa; this.quad(mat, at(a, half * k, s0), at(b, half * k, s1), at(b, half * k, tb), at(a, half * k, ta), out, { ...sm, uv: [[a.d, s0], [b.d, s1], [b.d, tb], [a.d, ta]] }); }
        else if (batter) {
          const y = batterY;
          this.quad(mat, at(a, (half + batter) * k, ba), at(b, (half + batter) * k, bb), at(b, half * k, y), at(a, half * k, y), out, { ...sm, col: ca.map((v) => v * 0.82), col2: ca, uv: [[a.d, ba], [b.d, bb], [b.d, y], [a.d, y]] });
          this.quad(mat, at(a, half * k, y), at(b, half * k, y), at(b, half * k, tb), at(a, half * k, ta), out, { ...sm, uv: [[a.d, y], [b.d, y], [b.d, tb], [a.d, ta]] });
        } else this.quad(mat, at(a, half * k, ba), at(b, half * k, bb), at(b, half * k, tb), at(a, half * k, ta), out, { ...sm, uv: [[a.d, ba], [b.d, bb], [b.d, tb], [a.d, ta]] });
      }
      const next = i + 2 < P.length ? soffit(path.at((b.d + P[i + 2].d) / 2)) : sa;
      if (arch) { const s0 = soffit(a) ?? sa, s1 = soffit(b) ?? sa; this.quad(mat, at(a, -half, s0), at(a, half, s0), at(b, half, s1), at(b, -half, s1), V(0, -1, 0), { col: [0.7, 0.7, 0.7], uv: [[-half, a.d], [half, a.d], [half, b.d], [-half, b.d]] }); }
      if ((next !== null) !== arch) { const s = arch ? 1 : -1, hh = half + batter; this.quad(mat, at(b, -hh, bb), at(b, hh, bb), at(b, half, tb), at(b, -half, tb), V(-b.tx * s, 0, -b.tz * s), { col: [0.75, 0.75, 0.75] }); }
      const L = b.d - a.d, yaw = Math.atan2(b.x - a.x, b.z - a.z);
      this.solid(C.addBox({ x: mid.x, z: mid.z, w: half * 2, d: L + 0.25, yaw, y0: arch ? sa : Math.min(ba, bb), y1: ta, y1b: tb }));
    }
  }
  /** Parapet and merlons along a path, offset from the centre line */
  parapet({ path, off, top, low = 0.75, h = 0.6, len = 3, gap = 0.7, thick = 0.7, d0 = 0, d1 = path.length }) {
    const strip = (from, to, y0, y1, t, shape) => {
      const a = path.at(from), b = path.at(to), A = [a.x + a.nx * off, a.z + a.nz * off], B = [b.x + b.nx * off, b.z + b.nz * off];
      const yaw = Math.atan2(B[0] - A[0], B[1] - A[1]), px = Math.cos(yaw), pz = -Math.sin(yaw), col = this.tone(1.04, 0.12);
      const p = (e, o, y) => V((e ? B[0] : A[0]) + px * o, y + (e ? top(b) : top(a)), (e ? B[1] : A[1]) + pz * o), h1 = t / 2, h2 = h1 * shape;
      for (const k of [1, -1]) this.quad('stone', p(0, h1 * k, y0), p(1, h1 * k, y0), p(1, h2 * k, y1), p(0, h2 * k, y1), V(px * k, 0, pz * k), { col, uv: [[from, y0], [to, y0], [to, y1], [from, y1]] });
      this.quad('stone', p(0, -h2, y1), p(1, -h2, y1), p(1, h2, y1), p(0, h2, y1), V(0, 1, 0), { col });
      for (const e of [0, 1]) this.quad('stone', p(e, -h1, y0), p(e, h1, y0), p(e, h2, y1), p(e, -h2, y1), V((e ? 1 : -1) * Math.sin(yaw), 0, (e ? 1 : -1) * Math.cos(yaw)), { col });
      return { A, B, yaw, a, b };
    };
    const n = Math.max(1, Math.round((d1 - d0) / (len + gap))), st = (d1 - d0) / n;
    for (let i = 0; i < n; i++) {
      const s = d0 + i * st, q = strip(s, s + st, -0.02, low, thick, 1);
      if (h) strip(s + gap / 2, s + st - gap / 2, low, low + h, thick * 1.12, 0.72);
      this.solid(this.ctx.collision.addBox({ x: (q.A[0] + q.B[0]) / 2, z: (q.A[1] + q.B[1]) / 2, w: thick, d: Math.hypot(q.B[0] - q.A[0], q.B[1] - q.A[1]) + 0.2, yaw: q.yaw, y0: Math.min(top(q.a), top(q.b)) - 0.5, y1: Math.max(top(q.a), top(q.b)) + low + h }));
    }
  }
  /** Gable roof: local z axis is the ridge line */
  gable({ x, y, z, w, d, h, yaw = 0, over = 0.5, thick = 0.3, mat = 'thatch', endMat, col = this.tone(1, 0.16), sag = 0 }) {
    const c = Math.cos(yaw), s = Math.sin(yaw), W = (lx, ly, lz) => V(x + lx * c + lz * s, y + ly, z - lx * s + lz * c), D = (lx, ly, lz) => V(lx * c + lz * s, ly, -lx * s + lz * c);
    const hw = w / 2, sl = h / hw, ox = hw + over, oy = -over * sl, hd = d / 2 + over, SL = Math.hypot(ox, h - oy), N = sag ? 6 : 1;
    const Y = (t) => -sag * Math.sin(Math.PI * t);
    for (const k of [1, -1]) for (let i = 0; i < N; i++) {
      const t0 = i / N, t1 = (i + 1) / N, z0 = lerp(-hd, hd, t0), z1 = lerp(-hd, hd, t1), y0 = Y(t0), y1 = Y(t1);
      this.quad(mat, W(ox * k, oy + thick + y0, z0), W(ox * k, oy + thick + y1, z1), W(0, h + thick + y1, z1), W(0, h + thick + y0, z0), D(k, 1, 0), { col: col.map((v) => v * 0.85), col2: col, uv: [[z0, 0], [z1, 0], [z1, SL], [z0, SL]] });
      this.quad('wood', W(ox * k, oy + y0, z0), W(ox * k, oy + y1, z1), W(0, h + y1, z1), W(0, h + y0, z0), D(-k, -1, 0), { col: [0.55, 0.55, 0.55] });
      this.quad(mat, W(ox * k, oy + y0, z0), W(ox * k, oy + y1, z1), W(ox * k, oy + thick + y1, z1), W(ox * k, oy + thick + y0, z0), D(k, 0, 0), { col: col.map((v) => v * 0.6) });
    }
    for (const f of [1, -1]) for (const k of [1, -1]) this.quad(mat, W(ox * k, oy, hd * f), W(0, h, hd * f), W(0, h + thick, hd * f), W(ox * k, oy + thick, hd * f), D(0, 0, f), { col: col.map((v) => v * 0.7) });
    if (endMat) for (const f of [1, -1]) for (const [e, k] of [[d / 2, 1], [d / 2 - 0.3, -1]]) this.tri(endMat, W(-hw, 0, e * f), W(hw, 0, e * f), W(0, h, e * f), D(0, 0, f * k), { col: this.tone(0.95) });
  }
  /** Pointed dome with drum. y is the base of the drum */
  dome({ x, y, z, r, drum = r * 0.35, h = r * 1.25, seg = 20, mat = 'tile', col = [1, 1, 1], tip = true }) {
    const prof = [[r * 0.97, y], [r * 0.97, y + drum]]; for (let i = 1; i <= 9; i++) { const t = i / 9, a = t * Math.PI / 2; prof.push([r * (Math.cos(a) * 0.94 + 0.09 * Math.sin(2 * a)) * (1 - 0.02 * t) + (i === 9 ? 0.02 : 0), y + drum + h * (Math.sin(a) * 0.86 + 0.14 * t * t)]); }
    this._tube(mat, x, z, seg, 0, TAU, prof, 1, col); this._tube('plaster', x, z, seg, 0, TAU, prof.map(([a, b]) => [Math.max(0.02, a - 0.18), b - 0.15]), -1, [0.8, 0.8, 0.8]);
    if (tip) { this.cylinder({ x, z, y: y + drum + h - 0.05, r: r * 0.05, rTop: 0.01, h: r * 0.4, seg: 6, mat: 'gold', solid: false }); this.geo('gold', new THREE.SphereGeometry(r * 0.075, 8, 6), new THREE.Matrix4().setPosition(x, y + drum + h + r * 0.1, z)); }
  }
  /** Build meshes and add them to the scene */
  commit({ cast = true, receive = true } = {}) {
    const root = new THREE.Group(); root.name = this.name;
    for (const [k, B] of Object.entries(this.buf)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(B.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(B.n, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(B.u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(B.c, 3));
      const m = new THREE.Mesh(g, this.ctx.materials[k]); m.castShadow = cast; m.receiveShadow = receive; m.name = `${this.name}:${k}`;
      m.matrixAutoUpdate = false; root.add(m);
    }
    this.buf = {}; this.root = root; this.ctx.scene.add(root); return root;
  }
  dispose() {
    this.root?.traverse((o) => o.geometry?.dispose()); this.root?.removeFromParent();
    this.colliders.forEach((c) => this.ctx.collision.remove(c)); this.colliders = [];
  }
}
