// Mairon — the orcs of Isengard (V1 enemy, owner: 5 orcs, intelligent AI with fleeing).
// Each orc is built from separate limb meshes so weak points (head / torso / arm / leg) can actually be hit.
import * as THREE from 'three';
import { lerp, clamp, smooth, TAU, rng } from '../core/math.js';
import { ZONES, zoneAt, ARMOUR, WEAPONS } from '../config/items.js';
import { Stamina, applyArmour } from '../core/stamina.js';

const M = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, ...o });
const SKIN = [0x5f6b4a, 0x66704d, 0x556043], RAG = [0x3a2f24, 0x4a3b2a, 0x2f271f];

/** Build one orc. Returns {group, parts:{head,torso,armL,armR,legL,legR}, weaponMesh}. */
function makeOrc(r, big = false) {
  const g = new THREE.Group(), k = big ? 1.15 : 1;
  const skin = M(SKIN[(r() * 3) | 0], { roughness: 0.9 }), rag = M(RAG[(r() * 3) | 0]), iron = M(0x4a4744, { roughness: 0.55, metalness: 0.5 }), eye = M(0xff5a1e, { emissive: 0xff3a00, emissiveIntensity: 1.6 });
  const P = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x * k, y * k, z * k); m.rotation.set(rx, ry, rz); m.castShadow = true; g.add(m); return m; };
  const parts = {};
  parts.legL = P(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), rag, -0.14, 0.38, 0);
  parts.legR = P(new THREE.CapsuleGeometry(0.1, 0.5, 4, 8), rag, 0.14, 0.38, 0);
  parts.torso = P(new THREE.CapsuleGeometry(0.24, 0.42, 4, 10), skin, 0, 1.06, 0); parts.torso.scale.set(1.15, 1, 0.8);
  P(new THREE.CylinderGeometry(0.27, 0.29, 0.3, 10), iron, 0, 1.3, 0).scale.set(1.1, 1, 0.85); // crude chest plate
  P(new THREE.CylinderGeometry(0.26, 0.26, 0.12, 10), rag, 0, 0.92, 0);
  parts.head = P(new THREE.BoxGeometry(0.24, 0.28, 0.24), skin, 0, 1.6, 0.02);
  P(new THREE.BoxGeometry(0.28, 0.1, 0.28), iron, 0, 1.74, 0.02); // iron cap
  for (const s of [-1, 1]) P(new THREE.SphereGeometry(0.03, 6, 5), eye, s * 0.06, 1.63, 0.14); // burning eyes
  parts.armL = P(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8), skin, -0.34, 1.15, 0, 0, 0, 0.25);
  parts.armR = P(new THREE.CapsuleGeometry(0.085, 0.5, 4, 8), skin, 0.34, 1.15, 0, 0, 0, -0.25);
  // crude cleaver in the right hand
  const wpn = new THREE.Group();
  const blade = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.62, 0.03), M(0x5a554f, { roughness: 0.5, metalness: 0.55 })); blade.position.y = 0.34; wpn.add(blade);
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.028, 0.28, 6), M(0x2a2019)); grip.position.y = -0.06; wpn.add(grip);
  wpn.position.set(0.4 * k, 0.85 * k, 0.1); wpn.rotation.set(0.2, 0, -0.35); g.add(wpn);
  parts.weapon = wpn;
  return { group: g, parts, scale: k };
}

/** Which limb a ray/segment hits, in the orc's local space. Returns {zone, mesh}. */
function zoneOfHit(orc, point) {
  const p = point.clone().sub(orc.group.position);
  const relY = p.y / orc.scale;
  const local = p.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), -orc.group.rotation.y);
  let side = local.x;
  if (relY > 1.45) return { zone: ZONES.head, mesh: 'head' };
  if (relY > 0.85) return Math.abs(side) > 0.28 ? (side > 0 ? { zone: ZONES.arm, mesh: 'armR' } : { zone: ZONES.arm, mesh: 'armL' }) : { zone: ZONES.torso, mesh: 'torso' };
  return side < 0 ? { zone: ZONES.leg, mesh: 'legL' } : { zone: ZONES.leg, mesh: 'legR' };
}

export default {
  id: 'enemies', label: 'The orcs of Isengard',
  ready(ctx) {
    this.ctx = ctx; this.list = []; this.rand = rng(90210);
    const L = ctx.layout;
    // the warband camps near the eastern rise, on the road to the gap (Isengard's direction)
    const camp = { x: L.outpost.x + 150, z: L.outpost.z + 110 };
    this.camp = camp;
    this._campProps(ctx, camp);
    this.spawnBand(ctx, 5);
    ctx.services.enemies = this;
    ctx.events.on('player:teleport', () => {});
  },
  _campProps(ctx, c) {
    const W = ctx.world, b = ctx.services.structures ? null : null; void b;
    const y = W.heightAt(c.x, c.z);
    // a rough orc fire and stakes so the camp is readable from a distance
    W.addFire({ x: c.x, y: y + 0.1, z: c.z, size: 1.6, power: 2.2, smoke: true, color: 0xff7a30 });
    ctx.events.emit('fires:change');
  },
  spawnBand(ctx, n) {
    const W = ctx.world, c = this.camp;
    for (let i = 0; i < n; i++) {
      const big = i === 0, r = this.rand, o = makeOrc(r, big);
      const a = (i / n) * TAU + r(), R = 6 + r() * 5, x = c.x + Math.cos(a) * R, z = c.z + Math.sin(a) * R;
      const orc = {
        ...o, id: i, name: big ? 'اوروکِ بزرگ (Orc captain)' : `اوروک ${['یکم', 'دوم', 'سوم', 'چهارم'][i - 1] || ''}`,
        x, y: W.heightAt(x, z), z, yaw: r() * TAU, hp: big ? 140 : 90, maxHp: big ? 140 : 90,
        armour: ARMOUR.orc, stam: new Stamina(big ? 110 : 90),
        state: 'idle', t: 0, cd: 1 + r() * 2, strafe: r() < 0.5 ? 1 : -1, swing: 0, hitFlash: 0, flee: false, dead: false, deadT: 0,
        home: { x, z }, speed: 2.6 + r() * 0.5, alert: 0, big,
      };
      o.group.position.set(x, orc.y, z); o.group.rotation.y = orc.yaw;
      orc.traverseParts = Object.values(o.parts).filter((p) => p.isMesh);
      ctx.scene.add(o.group);
      this.list.push(orc);
    }
    ctx.events.emit('enemies:spawned', n);
  },
  /** World-space hit test used by the combat module. Returns {orc, zone, mesh} or null. */
  pick(from, dir, reach) {
    let best = null, bestT = reach;
    for (const o of this.list) {
      if (o.dead) continue;
      const c = new THREE.Vector3(o.x, o.y + 1.0 * o.scale, o.z), v = c.clone().sub(from), t = v.dot(dir);
      if (t < 0 || t > bestT) continue;
      const perp = v.clone().addScaledVector(dir, -t).length();
      if (perp > 0.55 * o.scale + 0.25) continue;
      best = { orc: o, point: from.clone().addScaledVector(dir, t), t }; bestT = t;
    }
    if (!best) return null;
    return { orc: best.orc, ...zoneOfHit(best.orc, best.point), point: best.point };
  },
  /** Apply a blow. Returns damage dealt and whether the limb was a weak point. */
  damage(orc, base, zone, dir) {
    if (orc.dead) return null;
    const dmg = applyArmour(base, zone, orc.armour);
    orc.hp -= dmg; orc.hitFlash = 0.25;
    if (dir) { orc.x += dir.x * 0.25; orc.z += dir.z * 0.25; } // knockback
    if (zone.limb) { orc.stam.drain(15); orc.speed = Math.max(1.8, orc.speed - 0.2); } // a maimed limb slows them
    if (orc.hp <= 0) { orc.dead = true; orc.deadT = 0; orc.state = 'dead'; }
    else if (orc.hp < orc.maxHp * 0.28 && !orc.flee) { orc.flee = true; orc.state = 'flee'; }
    return { dmg, weak: !!zone.limb && !(orc.armour.zones[zone.id] > 0), killed: orc.dead, fled: orc.flee };
  },
  update(dt, ctx) {
    const p = ctx.player, W = ctx.world, S = ctx.state, combat = ctx.services.combat;
    for (const o of this.list) {
      if (o.dead) { // fall over and stay
        o.deadT += dt; o.group.rotation.x = lerp(o.group.rotation.x, -Math.PI / 2, 1 - Math.exp(-dt * 6));
        o.group.position.y = lerp(o.group.position.y, o.y + 0.15, 1 - Math.exp(-dt * 6));
        if (o.deadT > 12) o.group.visible = false;
        continue;
      }
      const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), canFight = S.hp > 0 && !S.paused;
      // perception: notice the player within 26 m (or when struck)
      if (canFight && d < 26) o.alert = Math.min(1, o.alert + dt * 1.5); else o.alert = Math.max(0, o.alert - dt * 0.25);
      if (o.alert > 0.3 && o.state === 'idle') o.state = 'approach';
      o.cd -= dt; o.hitFlash = Math.max(0, o.hitFlash - dt);
      o.stam.update(dt, { regen: o.state !== 'attack' });
      let mvx = 0, mvz = 0, turnTo = null;
      const nx = dx / (d || 1), nz = dz / (d || 1);
      if (o.state === 'flee' || o.flee) {
        // owner: they flee when the fight turns against them
        mvx = -nx * 3.4; mvz = -nz * 3.4; turnTo = Math.atan2(-nx, -nz) + Math.PI;
        if (d > 60) { o.state = 'gone'; o.dead = true; o.deadT = 99; o.group.visible = false; }
      } else if (o.alert > 0.3 && canFight) {
        turnTo = Math.atan2(dx, dz) + Math.PI;
        if (d > 2.2) { o.state = 'approach'; mvx = nx * o.speed; mvz = nz * o.speed; }
        else if (o.state === 'attack') {
          o.swing += dt;
          if (o.swing > 0.22 && !o.struck) { o.struck = true; combat?.enemyStrike?.(o, 1.9 + (o.big ? 0.4 : 0), o.big ? 26 : 17); }
          if (o.swing > 0.62) { o.state = 'circle'; o.swing = 0; o.struck = false; o.cd = 0.6 + this.rand() * 1.1; }
        } else if (o.state === 'block') {
          if (o.cd <= 0) o.state = 'circle';
        } else {
          // circling, waiting for an opening; blocks now and then; respects its own stamina
          o.state = 'circle';
          const sx = -nz * o.strafe, sz = nx * o.strafe;
          mvx = sx * 1.1 + nx * clamp((d - 1.8) * 2, -1, 1); mvz = sz * 1.1 + nz * clamp((d - 1.8) * 2, -1, 1);
          if (this.rand() < dt * 0.4) o.strafe = -o.strafe;
          if (o.cd <= 0 && d < 2.4) {
            const canAttack = o.stam.spend(12);
            if (!canAttack) { o.state = 'circle'; o.cd = 1.2; }   // exhausted orc backs off
            else if (this.rand() < 0.22 && o.stam.v > 30) { o.state = 'block'; o.cd = 0.7; }
            else { o.state = 'attack'; o.swing = 0; o.struck = false; }
          }
        }
      } else {
        // idle: drift around the camp
        o.state = 'idle';
        const hx = o.home.x - o.x, hz = o.home.z - o.z, hd = Math.hypot(hx, hz);
        if (hd > 3) { mvx = (hx / hd) * 0.8; mvz = (hz / hd) * 0.8; turnTo = Math.atan2(hx, hz) + Math.PI; }
      }
      o.x += mvx * dt; o.z += mvz * dt;
      const B = W.bound || 1e9; o.x = clamp(o.x, -B, B); o.z = clamp(o.z, -B, B);
      o.y = W.heightAt(o.x, o.z);
      if (turnTo != null) { let dy = ((turnTo - o.yaw + Math.PI * 3) % TAU) - Math.PI; o.yaw += dy * Math.min(1, dt * 8); }
      // animate
      o.group.position.set(o.x, o.y, o.z); o.group.rotation.y = o.yaw;
      const walk = Math.hypot(mvx, mvz), T = ctx.uniforms.uTime.value * (walk > 0.2 ? 6 : 1) + o.id;
      const P = o.parts;
      if (P.legL) {
        P.legL.rotation.x = Math.sin(T) * 0.5 * Math.min(1, walk); P.legR.rotation.x = -Math.sin(T) * 0.5 * Math.min(1, walk);
        P.armL.rotation.x = -Math.sin(T) * 0.35 * Math.min(1, walk);
        P.armR.rotation.x = o.state === 'attack' ? -Math.sin(clamp(o.swing / 0.62) * Math.PI) * 2.0 : o.state === 'block' ? -1.2 : Math.sin(T) * 0.3 * Math.min(1, walk);
        P.weapon.rotation.x = o.state === 'attack' ? -Math.sin(clamp(o.swing / 0.62) * Math.PI) * 1.6 : 0.2;
        o.group.position.y = o.y + Math.abs(Math.sin(T)) * 0.04 * Math.min(1, walk);
      }
      if (o.hitFlash > 0) for (const m of o.traverseParts) m.material.emissive?.setHex(0x551a0a), (m.material.emissiveIntensity = o.hitFlash * 4);
      else for (const m of o.traverseParts) if (m.material.emissive && m.material.emissiveIntensity > 0 && m.material.color.getHex() !== 0xff5a1e) m.material.emissiveIntensity = 0;
    }
  },
};
