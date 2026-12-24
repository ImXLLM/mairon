// Mairon — vegetation of the V1 slice: Rohan grass following the camera, oak woods and mountain pines
// (owner: ~3–5 thousand trees, medium density), shrubs and boulders. Seeded: the same world every time.
// Lineage: adapted from the author's dezhban vegetation.js (instancing, camera-following grass).
import * as THREE from 'three';
import { rng, TAU, smooth, noise2, clamp, lerp } from '../core/math.js';
import { foliageMaterial, pineTree, oakTree, shrub } from '../core/foliage.js';

export const pine = pineTree, oak = oakTree, bush = shrub;

export function boulder(seed) {
  const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, o = seed * 13.7, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const k = 0.82 + noise2(v.x * 1.3 + o, v.y * 1.3 + v.z * 1.7 + o) * 0.34 + noise2(v.x * 3 + o, v.z * 3 - v.y * 2.4) * 0.12;
    v.multiplyScalar(k); v.y = Math.max(v.y * 0.78, -0.45);
    for (const [a, b, c, d] of [[0.8, 0.5, 0.33, 0.62], [-0.6, 0.62, 0.5, 0.6], [0.1, 0.35, -0.93, 0.66]]) { const q = v.x * a + v.y * b + v.z * c - d; if (q > 0) v.addScaledVector(new THREE.Vector3(a, b, c), -q * 0.85); }
    p.setXYZ(i, v.x, v.y, v.z);
  }
  g.computeVertexNormals();
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.count * 3).fill(1), 3));
  const uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * 2.6 + p.getY(i), p.getZ(i) * 2.6 + p.getY(i) * 1.4);
  return g;
}

export default {
  id: 'vegetation', label: 'Growing the grass of the Mark',
  ready(ctx) {
    const { world: W, layout: L, scene, quality } = ctx, r = rng(2718), root = (this.root = new THREE.Group()), O = new THREE.Object3D();
    root.name = 'vegetation'; scene.add(root);
    const wind = (ctx.services.windMat = foliageMaterial(ctx));
    const T = ctx.services.terrain;
    // split instanced props into 120 m cells so off-screen cells are culled
    const place = (list, geos, mat, cast = true, cell = 120) => {
      const cells = new Map();
      for (const it of list) { const k = `${it.v}|${Math.floor(it.x / cell)}|${Math.floor(it.z / cell)}`; cells.has(k) ? cells.get(k).push(it) : cells.set(k, [it]); }
      for (const [k, a] of cells) {
        const m = new THREE.InstancedMesh(geos[+k.split('|')[0]], mat, a.length);
        a.forEach((it, i) => { if (it.node) it.node.parts = [{ mesh: m, i }]; O.position.set(it.x, it.y, it.z); O.rotation.set(it.tx || 0, it.a, it.tz || 0); O.scale.set(it.s, it.s * (it.sy || 1), it.s * (it.sz || 1)); O.updateMatrix(); m.setMatrixAt(i, O.matrix); m.setColorAt(i, new THREE.Color(it.c, it.c * (it.g || 1), it.c * (it.b || 1))); });
        m.castShadow = cast; m.receiveShadow = true; m.computeBoundingSphere(); m.matrixAutoUpdate = false; root.add(m);
      }
    };
    const S = L.size;
    // ---- trees: oaks in the woods and along the river, pines on the mountain spur.
    // Rejection sampling with a few spacing passes so the target count (owner: ~3-5k) is actually reached.
    // The count is the owner's decision, so low quality thins the grass/shadows first and only trims trees a little.
    const trees = [], target = Math.max(3000, Math.round(L.treeTarget * (0.75 + 0.25 * quality.trees))), grid = new Map();
    const key = (x, z) => Math.floor(x / 2.5) * 4096 + Math.floor(z / 2.5);
    const canPlant = (x, z) => {
      const h = W.heightAt(x, z), b = T.biomeAt(x, z);
      if (b.snow > 0.2 || b.rock > 0.4 || W.slopeAt(x, z, 1.2) > 0.8 || h < L.river.level + 0.6) return null;
      if (!L.isFree(x, z, 2.5) || ctx.collision.occupied(x, z, 1.5, h, h + 9)) return null;
      const mtn = T.model.mountain(x, z);
      const pine = mtn > 10 || h > 48;
      const bank = T.model.riverDist(x, z) < L.river.w * 0.5 + 16 ? 0.22 : 0;
      this.zc = (this.zc || 0) + 1; return { h, mtn, pine, want: pine ? smooth(6, 22, mtn) * 0.75 * (1 - smooth(60, 110, mtn)) : clamp(b.forest * 1.2 + bank + L.plainTrees) };
    };
    for (const relax of [1, 0.25]) {
      const tries = target * 20;
      for (let i = 0; i < tries && trees.length < target; i++) {
        const x = (r() - 0.5) * (S - 20), z = (r() - 0.5) * (S - 20);
        const c = canPlant(x, z); if (!c || r() > c.want * relax) continue;
        const k = key(x, z); if (grid.has(k)) continue; grid.set(k, 1);
        const s = c.pine ? 0.9 + r() * 0.7 : 0.85 + r() * 0.6;
        const it = { x, y: c.h - 0.15, z, s, sy: c.pine ? 0.95 + r() * 0.35 : 0.95 + r() * 0.3, a: r() * TAU, v: c.pine ? 3 + ((r() * 2) | 0) : (r() * 3) | 0, c: c.pine ? 0.72 + r() * 0.3 : 0.85 + r() * 0.4, g: 0.98 + r() * 0.1, b: 0.9 + r() * 0.15 };
        const collider = ctx.collision.addCylinder({ x, z, r: (c.pine ? 0.28 : 0.4) * s, y0: c.h - 1, y1: c.h + (c.pine ? 6 : 3) * s });
        it.node = W.addResource({ type: 'tree', kind: c.pine ? 'pine' : 'oak', x, y: c.h, z, s, amount: Math.round((c.pine ? 12 : 16) * s), source: 'vegetation', collider });
        trees.push(it);
      }
      this.passes = (this.passes || []).concat([[relax, trees.length, this.zc]]);
    }
    const counts = { oak: trees.filter((t) => t.v < 3).length, pine: trees.filter((t) => t.v >= 3).length };
    place(trees, [oak(11), oak(23), oak(37), pine(5), pine(9)], wind);
    this.counts = counts; ctx.state.treeCount = trees.length;
    // ---- boulders: mostly on the mountain foot and along the river
    const rocks = [], rockT = Math.round(420 * (0.6 + 0.4 * quality.trees));
    for (let i = 0; i < rockT * 12 && rocks.length < rockT; i++) {
      const x = (r() - 0.5) * S, z = (r() - 0.5) * S, h = W.heightAt(x, z), b = T.biomeAt(x, z);
      if (!L.isFree(x, z, 1) || ctx.collision.occupied(x, z, 1, h, h + 2)) continue;
      const bank = T.model.riverDist(x, z) < L.river.w * 0.5 + 9, mtn = T.model.mountain(x, z) > 4;
      if (r() > (mtn ? 0.5 : bank ? 0.25 : 0.012) * (1 - b.snow)) continue;
      const s = 0.35 + Math.pow(r(), 3) * (mtn ? 2.8 : 1.3);
      const it = { x, y: h + s * 0.08, z, s, sy: 0.6 + r() * 0.5, sz: 0.75 + r() * 0.5, a: r() * TAU, tx: (r() - 0.5) * 0.5, tz: (r() - 0.5) * 0.5, v: (r() * 3) | 0, c: 0.9 + r() * 0.25 };
      if (s > 0.6) { const collider = ctx.collision.addCylinder({ x, z, r: s * 0.78, y0: h - 1, y1: h + s * 0.62 }); it.node = W.addResource({ type: 'stone', x, y: h, z, s, amount: Math.round(4 + s * 9), source: 'vegetation', collider }); }
      rocks.push(it);
    }
    place(rocks, [boulder(1), boulder(2), boulder(3)], ctx.materials.rock);
    // ---- shrubs and low bushes on the plains
    const bushes = [], bushT = Math.round(520 * (0.6 + 0.4 * quality.trees));
    for (let i = 0; i < bushT * 10 && bushes.length < bushT; i++) {
      const x = (r() - 0.5) * S, z = (r() - 0.5) * S, h = W.heightAt(x, z), b = T.biomeAt(x, z);
      if (b.rock > 0.2 || b.snow > 0.1 || b.forest > 0.5 || h < L.river.level + 0.4 || W.slopeAt(x, z) > 0.7) continue;
      if (!L.isFree(x, z, -0.5) || ctx.collision.occupied(x, z, 0.5, h, h + 1.5)) continue;
      const n = noise2(x * 0.02 + 7, z * 0.02); if (n < 0.1) continue;
      bushes.push({ x, y: h - 0.05, z, s: 0.6 + r() * 1.0, a: r() * TAU, v: (r() * 2) | 0, c: 0.9 + r() * 0.4, g: 1.0, b: 0.85 });
    }
    place(bushes, [bush(3), bush(4)], wind, false);
    this._grass(ctx);
  },
  // ---- grass: instanced blades in a ring around the camera, placed by a small height/density texture
  _grass(ctx) {
    const { h, surf, bio, N, W: n, C, S } = ctx.services.terrain, half = THREE.DataUtils.toHalfFloat, data = new Uint16Array(n * n * 4), R = (this.R = 44);
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const k = j * n + i, x = i * C - S / 2, z = j * C - S / 2;
      const sl = Math.hypot(h[j * n + Math.min(i + 1, N)] - h[j * n + Math.max(i - 1, 0)], h[Math.min(j + 1, N) * n + i] - h[Math.max(j - 1, 0) * n + i]) / (2 * C);
      // density: grows on grass, thins in forest, none on dirt/rock/snow, none in water or under buildings
      const d = clamp(1 - surf[k * 3] * 1.4) * (1 - surf[k * 3 + 1] * 1.6) * (1 - bio[k + 1] * 1.5) * (1 - bio[k] * 0.75) * (1 - smooth(0.35, 0.7, sl))
        * (h[k] < ctx.layout.river.level - 0.4 ? 0 : 1) * (ctx.collision.occupied(x, z, 0.5, h[k] - 0.2, h[k] + 2.5) ? 0 : 1) * smooth(-0.55, 0.15, noise2(x * 0.06, z * 0.06));
      data[k * 4] = half(h[k]); data[k * 4 + 1] = half(Math.max(0, d)); data[k * 4 + 2] = half(surf[k * 3 + 2] ? 0 : 0); data[k * 4 + 3] = half(1);
    }
    const tex = new THREE.DataTexture(data, n, n, THREE.RGBAFormat, THREE.HalfFloatType); tex.minFilter = tex.magFilter = THREE.LinearFilter; tex.needsUpdate = true;
    const r = rng(9), p = [], t = [], ix = [];
    for (let b = 0; b < 8; b++) { const a = r() * TAU, ox = (r() - 0.5) * 0.7, oz = (r() - 0.5) * 0.7, w = 0.013 + r() * 0.011, Hh = 0.22 + r() * 0.32, l = 0.08 + r() * 0.2, c = Math.cos(a), s = Math.sin(a), e = p.length / 3;
      p.push(ox - c * w, 0, oz - s * w, ox + c * w, 0, oz + s * w, ox + c * w * 0.7 - s * l * 0.35, Hh * 0.55, oz + s * w * 0.7 + c * l * 0.35, ox - c * w * 0.7 - s * l * 0.35, Hh * 0.55, oz - s * w * 0.7 + c * l * 0.35, ox - s * l, Hh, oz + c * l);
      t.push(0, 0, 0.55, 0.55, 1); ix.push(e, e + 1, e + 2, e, e + 2, e + 3, e + 3, e + 2, e + 4); }
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(t, 1)); g.setIndex(ix);
    const max = 48000, o = new Float32Array(max * 4); for (let i = 0; i < max * 4; i++) o[i] = r();
    g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.instanceCount = Math.min(max, ctx.quality.grass);
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 1 });
    const u = (this.gu = { uCam: { value: new THREE.Vector3() }, tH: { value: tex }, uWin: { value: new THREE.Vector4(-S / 2 - C / 2, -S / 2 - C / 2, C * n, 0) } });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, u, { uTime: ctx.uniforms.uTime });
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT;attribute vec4 aO;uniform vec3 uCam;uniform float uTime;uniform sampler2D tH;uniform vec4 uWin;varying vec3 vG;')
        .replace('#include <begin_vertex>', `const float D=${(2 * R).toFixed(1)}; vec2 q=mod(aO.xy*D-uCam.xz,D)-D*.5; vec2 wp=uCam.xz+q; float an=aO.z*6.283,ca=cos(an),sa=sin(an);
        vec4 hh=texture2D(tH,(wp-uWin.xy)/uWin.z); float ds=length(q)/${R.toFixed(1)}; float k=step(aO.w*.85+.05,hh.g)*(1.-smoothstep(.72,1.,ds))*(.65+aO.z*.75);
        vec3 b=vec3(position.x*ca-position.z*sa,position.y,position.x*sa+position.z*ca)*k; b.xz*=1.+ds*1.1; float wv=sin(uTime*1.9+wp.x*.22+wp.y*.17)+.5*sin(uTime*3.7+wp.x*.9); b.x+=wv*.09*aT*aT*k; b.z+=wv*.045*aT*aT*k;
        vec3 transformed=vec3(wp.x,hh.r-.03,wp.y)+b; float mm=fract(aO.w*7.3);
        // Rohan: green-gold blades, dry straw tips, the occasional small white flower
        vG=mix(vec3(.10,.11,.035),mix(vec3(.46,.40,.16),vec3(.22,.33,.09),mm),aT*.9+.05); vG=mix(vG,vG*vec3(1.25,1.08,.85),step(.6,mm)*.5); if(mm>.968&&aT>.9) vG=mix(vec3(.82,.8,.7),vec3(.85,.66,.2),step(.988,mm));`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vG;').replace('#include <color_fragment>', 'diffuseColor.rgb=vG;')
        .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal=normalize((viewMatrix*vec4(0.,1.,0.,0.)).xyz);')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\nreflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),3.)*.18;\n#endif');
    };
    m.customProgramCacheKey = () => 'mairon-grass';
    this.grass = new THREE.Mesh(g, m); this.grass.frustumCulled = false; this.grass.receiveShadow = true; this.grass.userData.global = true; this.grass.name = 'grass';
    ctx.scene.add(this.grass);
    ctx.events.on('quality', (q) => { g.instanceCount = Math.min(max, q.grass); });
  },
  update(dt, ctx) { this.gu?.uCam.value.copy(ctx.camera.position); },
  dispose() { this.root.removeFromParent(); this.grass?.removeFromParent(); },
};
