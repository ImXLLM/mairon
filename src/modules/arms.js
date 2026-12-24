// Mairon — first-person arms and a Rohan sword (herugrim-like, Block B visual only; combat rules come in the combat block).
// Arms are drawn in first person; in third person a simple rider figure stands in (until the character block).
// Lineage: adapted from the author's dezhban hand.js / weapon.js visuals.
import * as THREE from 'three';
import { lerp, smooth, clamp } from '../core/math.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.6, ...o });
const SKIN = 0xc99873, SLEEVE = 0x2f4a2b, LEATHER = 0x4a3220;

function part(parent, geo, mat, p = [0, 0, 0], r = [0, 0, 0]) { const m = new THREE.Mesh(geo, mat); m.position.set(...p); m.rotation.set(...r); parent.add(m); return m; }

/** Right hand + forearm, gripping. Origin = where the grip sits in the fist. */
export function makeHand(side = 1) {
  const skin = M(SKIN, { roughness: 0.85 }), sleeve = M(SLEEVE, { roughness: 0.95 }), leather = M(LEATHER, { roughness: 0.9 }), steel = M(0x9aa0a2, { roughness: 0.35, metalness: 0.6 });
  const g = new THREE.Group(), s = side;
  part(g, new THREE.SphereGeometry(0.036, 12, 9), skin, [0.02 * s, -0.02, 0.022]).scale.set(0.8, 1.15, 0.85);
  for (let i = 0; i < 4; i++) part(g, new THREE.CapsuleGeometry(0.0105, 0.034, 3, 7), skin, [-0.006 * s, 0.016 - i * 0.021, -0.018], [0, 0.35 * s, Math.PI / 2]);
  part(g, new THREE.CapsuleGeometry(0.011, 0.03, 3, 7), skin, [-0.018 * s, 0.028, 0.012], [0.4, 0, 0.7 * s]);
  part(g, new THREE.CylinderGeometry(0.034, 0.045, 0.13, 10), leather, [0.05 * s, -0.105, 0.07], [-0.65, 0, 0.35 * s]);
  part(g, new THREE.CylinderGeometry(0.037, 0.04, 0.03, 10), steel, [0.045 * s, -0.075, 0.052], [-0.65, 0, 0.35 * s]); // steel wrist ring
  part(g, new THREE.CylinderGeometry(0.047, 0.072, 0.34, 10), sleeve, [0.13 * s, -0.255, 0.2], [-0.65, 0, 0.35 * s]);
  return g;
}

/** A Rohan sword: long double-edged blade, horse-head-like gold pommel. Blade points +y from the grip. */
export function makeSword() {
  const g = new THREE.Group();
  const steel = M(0xd4d8d6, { roughness: 0.25, metalness: 0.75 }), gold = M(0xc79a45, { roughness: 0.38, metalness: 0.6 }), grip = M(0x3b2618, { roughness: 0.9 });
  // narrow double-edged blade: diamond cross-section tapering to a point (a real sword, not a slab)
  const pts = [[0.024, 0.075], [0.019, 0.3], [0.016, 0.62], [0.012, 0.74], [0, 0.82]], v = [], ix = [];
  for (const [w, y] of pts) v.push(-w, y, 0, 0, y, 0.0045, w, y, 0, 0, y, -0.0045);
  for (let i = 0; i < pts.length - 1; i++) for (let k = 0; k < 4; k++) { const a = i * 4 + k, b = i * 4 + ((k + 1) % 4), c = a + 4, d = b + 4; ix.push(a, c, b, b, c, d); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); bg.setIndex(ix); bg.computeVertexNormals();
  part(g, bg, steel);
  part(g, new THREE.BoxGeometry(0.15, 0.022, 0.036), gold, [0, 0.066, 0], [0, 0, 0.05]); // crossguard
  for (const s of [1, -1]) part(g, new THREE.SphereGeometry(0.017, 8, 6), gold, [s * 0.078, 0.062, 0]); // guard ends
  part(g, new THREE.CylinderGeometry(0.0145, 0.0165, 0.2, 8), grip, [0, -0.045, 0]);
  for (let i = 0; i < 5; i++) part(g, new THREE.TorusGeometry(0.0165, 0.0032, 4, 10), M(0x5a3d26), [0, 0.035 - i * 0.04, 0], [Math.PI / 2, 0, 0]);
  // horse-head pommel (abstract): a small gold block with a sloping neck
  part(g, new THREE.BoxGeometry(0.045, 0.062, 0.034), gold, [0, -0.175, 0], [0, 0, 0.14]);
  part(g, new THREE.BoxGeometry(0.028, 0.036, 0.03), gold, [0.008, -0.148, 0], [0, 0, -0.5]);
  return g;
}

/** Simple third-person rider placeholder (replaced by the full character creator in its own block). */
function makeRider() {
  const g = new THREE.Group();
  const tunic = M(0x35502f, { roughness: 0.95 }), mail = M(0x8d9496, { roughness: 0.4, metalness: 0.6 }), skin = M(SKIN), hair = M(0x5a3d22), boot = M(0x3a2a1c);
  part(g, new THREE.CapsuleGeometry(0.2, 0.5, 4, 10), tunic, [0, 1.05, 0]).scale.set(1.25, 1, 0.8);
  part(g, new THREE.CylinderGeometry(0.23, 0.25, 0.35, 12), mail, [0, 1.38, 0]);
  part(g, new THREE.SphereGeometry(0.13, 12, 10), skin, [0, 1.66, 0]);
  part(g, new THREE.SphereGeometry(0.135, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), hair, [0, 1.68, 0.02]);
  for (const s of [1, -1]) { part(g, new THREE.CapsuleGeometry(0.075, 0.6, 4, 8), tunic, [0.12 * s, 0.42, 0]); part(g, new THREE.BoxGeometry(0.15, 0.22, 0.3), boot, [0.12 * s, 0.1, -0.05]); part(g, new THREE.CapsuleGeometry(0.06, 0.5, 4, 8), tunic, [0.3 * s, 1.12, 0], [0, 0, 0.1 * s]); }
  // gold belt — the Mark's colour
  part(g, new THREE.CylinderGeometry(0.245, 0.245, 0.07, 14), M(0xb88a3a, { roughness: 0.5, metalness: 0.4 }), [0, 0.98, 0]);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return g;
}

export default {
  id: 'arms', label: 'Bearing a sword',
  ready(ctx) {
    this.ctx = ctx;
    const rig = (this.rig = new THREE.Group()); rig.name = 'fp-arms';
    const swordHand = (this.swordHand = new THREE.Group());
    swordHand.add(makeHand(1));
    const sw = (this.sword = makeSword()); sw.position.set(0.0, -0.01, -0.01); sw.rotation.set(-0.12, 0, 0.05); swordHand.add(sw);
    // held low at the right, the blade angled forward and up so it reads as a sword and not as a pillar
    swordHand.position.set(0.33, -0.36, -0.46); swordHand.rotation.set(-0.5, 0.12, 0.34);
    this.leftHand = makeHand(-1); this.leftHand.position.set(-0.36, -0.42, -0.5); this.leftHand.rotation.set(0.1, 0.25, 0.05);
    this.restPos = swordHand.position.clone(); this.restRot = swordHand.rotation.clone();
    rig.add(swordHand, this.leftHand);
    rig.traverse((o) => { if (o.isMesh) { o.castShadow = false; o.receiveShadow = false; o.renderOrder = 4; o.material.depthTest = true; } });
    ctx.camera.add(rig);
    const rider = (this.rider = makeRider()); rider.visible = false; ctx.scene.add(rider);
    this.sw = 0; this.side = 1; this.raise = 1; this.guard = 0;
    ctx.state.armed = 'sword';
    // directional swing animation, driven by the combat module (owner: directional swings from mouse movement)
    this.swDir = 'right'; this.swDur = 0.4; this.guard = 0;
    ctx.events.on('swing:anim', ({ dir, dur }) => { this.sw = dur; this.swDur = dur; this.swDir = dir; });
    ctx.events.on('weapon:dropped', () => { this.raise = 0; });
  },
  update(dt, ctx) {
    const p = ctx.player, fp = ctx.state.view === 'fp', rig = this.rig;
    rig.visible = fp && !ctx.state.hideArms;
        // swing animation — left / right / up (overhead) / thrust, plus a raised guard stance
    const S = ctx.state, dir = this.swDir;
    let sw = 0, ax = 0, ay = 0, az = 0, px = 0, py = 0, pz = 0;
    if (this.sw > 0) {
      const t = 1 - this.sw / this.swDur, e = Math.sin(clamp(t) * Math.PI); this.sw -= dt; if (this.sw < 0) this.sw = 0;
      sw = e;
      if (dir === 'right') { ay = -1.6 * e; az = -0.5 * e; px = -0.22 * e; pz = -0.16 * e; }
      else if (dir === 'left') { ay = 1.7 * e; az = 0.7 * e; px = 0.14 * e; pz = -0.16 * e; }
      else if (dir === 'up') { ax = -1.9 * e; py = 0.22 * e; pz = -0.14 * e; }
      else { ax = -0.5 * e; pz = -0.42 * e; px = -0.1 * e; } // thrust: straight forward
    }
    this.guard = lerp(this.guard, S.block ? 1 : 0, 1 - Math.exp(-dt * 14));
    const g = this.guard, gd = S.dir === 'left' ? -1 : 1;
    if (S.block && this.sw <= 0) { ay += gd * 0.5 * g; az += gd * 0.9 * g; px += -0.16 * g; py += 0.16 * g; ax += 0.35 * g; }
    const sp = Math.min(1, (p.speed || 0) / 4.3), T = ctx.uniforms.uTime.value;
    const bob = Math.sin(p.bob) * 0.012 * sp, breathe = Math.sin(T * 1.7) * 0.004;
    const run = smooth(0.55, 1, (p.speed || 0) / 7.4) * (1 - g) * (1 - sw);
    const show = ctx.state.armed && !S.dropped ? 1 : 0;
    this.raise = lerp(this.raise, show, 1 - Math.exp(-dt * 8));
    const H = this.swordHand, R = this.restPos, Q = this.restRot;
    H.position.set(R.x + px, R.y + (1 - this.raise) * -0.45 + bob + breathe + py - run * 0.1, R.z + pz + run * 0.05);
    H.rotation.set(Q.x + ax - run * 0.45, Q.y + ay, Q.z + az - run * 0.2);
    this.sword.visible = !!ctx.state.armed && !S.dropped;
    this.leftHand.position.set(-0.36, -0.42 + bob * 0.8 + breathe + run * 0.1, -0.5 + run * 0.1);
    this.leftHand.rotation.set(0.1 - run * 0.8, 0.25, 0.05);
    // third-person placeholder figure
    const r = this.rider; r.visible = !fp;
    if (!fp) { r.position.set(p.x, p.y, p.z); r.rotation.y = p.yaw + Math.PI; r.userData.t = (r.userData.t || 0) + dt * (p.speed || 0) * 2.2; }
  },
};
