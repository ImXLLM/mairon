// Figure building: loft (skin over elliptical sections) and Fig (merge parts into one geometry)
import * as THREE from 'three';
import { TAU } from './math.js';

let detail = 1;
/** Detail factor for building lighter models */
export const setDetail = (k) => { detail = k; };
const seg_ = (n) => (detail === 1 ? n : Math.max(4, Math.round(n * detail)));
/** pts=[[x,y,z],...], rad=[[rLateral,rOther],...] */
export function loft(pts, rad, seg = 8, cap = true) {
  seg = seg_(seg);
  const v = pts.map((p) => new THREE.Vector3(...p)), p = [], ix = [], X = new THREE.Vector3(1, 0, 0);
  v.forEach((c, i) => {
    const t = new THREE.Vector3().subVectors(v[Math.min(i + 1, v.length - 1)], v[Math.max(i - 1, 0)]).normalize();
    const l = X.clone().addScaledVector(t, -t.x).normalize(), n = new THREE.Vector3().crossVectors(l, t), [a, b] = Array.isArray(rad[i]) ? rad[i] : [rad[i], rad[i]];
    for (let k = 0; k < seg; k++) { const q = (k / seg) * TAU, w = c.clone().addScaledVector(l, Math.cos(q) * a).addScaledVector(n, Math.sin(q) * b); p.push(w.x, w.y, w.z); }
  });
  for (let i = 0; i < v.length - 1; i++) for (let k = 0; k < seg; k++) { const a = i * seg + k, b = i * seg + ((k + 1) % seg), c = a + seg, d = b + seg; ix.push(a, c, b, b, c, d); }
  if (cap) { const e = v.length * seg; p.push(...pts[0], ...pts[pts.length - 1]); for (let k = 0; k < seg; k++) { ix.push(e, k, (k + 1) % seg); ix.push(e + 1, e - seg + ((k + 1) % seg), e - seg + k); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); return g;
}
export class Fig {
  constructor(uv) { this.u = uv ? [] : null; this.p = []; this.n = []; this.c = []; this.l = []; }
  add(g, color, limb = 0, pos, rot, scale, uv) {
    const c = new THREE.Color(color), m = new THREE.Matrix4().compose(new THREE.Vector3(...(pos || [0, 0, 0])), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot || [0, 0, 0]))), new THREE.Vector3(...(scale || [1, 1, 1])));
    const q = (g.index ? g.toNonIndexed() : g.clone()).applyMatrix4(m), P = q.attributes.position, N = q.attributes.normal;
    for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(N.getX(i), N.getY(i), N.getZ(i)); this.c.push(c.r, c.g, c.b); this.l.push(limb); if (this.u) uv ? this.u.push(q.attributes.uv.getX(i), q.attributes.uv.getY(i)) : this.u.push(0, 0); }
    return this;
  }
  build() {
    const g = new THREE.BufferGeometry(), f = (a, k) => new THREE.Float32BufferAttribute(a, k);
    g.setAttribute('position', f(this.p, 3)); g.setAttribute('normal', f(this.n, 3)); g.setAttribute('color', f(this.c, 3)); g.setAttribute('aLimb', f(this.l, 1)); if (this.u) g.setAttribute('uv', f(this.u, 2)); return g;
  }
}
export const sphere = (r, a = 10, b = 7) => new THREE.SphereGeometry(r, seg_(a), Math.max(3, seg_(b)));
export const boxG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
