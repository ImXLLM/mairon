// Branches and leaves: one texture atlas (bark, leaf cluster, needle spray) and trees made of leaf cards.
// The atlas' bottom-left quarter is white, so geometry without uv still renders correctly.
import * as THREE from 'three';
import { Fig } from './shapes.js';
import { rng, TAU, lerp, clamp, fbm } from './math.js';
const S = 512, V = (x, y, z) => new THREE.Vector3(x, y, z), C = (h, s, l) => new THREE.Color().setHSL(h, s, l);
export function foliageTexture() {
  const c = document.createElement('canvas'); c.width = c.height = S * 2; const g = c.getContext('2d', { willReadFrequently: true }), r = rng(77); g.fillStyle = '#fff'; g.fillRect(0, 0, S, S);
  const clip = (x, y, f) => { g.save(); g.beginPath(); g.rect(x, y, S, S); g.clip(); g.translate(x, y); f(); g.restore(); };
  const leaf = (x, y, a, l, w, k) => { g.save(); g.translate(x, y); g.rotate(a); const G = g.createLinearGradient(0, -w, 0, w); const q = (v) => `rgb(${v * 0.98 | 0},${v | 0},${v * 0.84 | 0})`; G.addColorStop(0, q(k)); G.addColorStop(0.49, q(k * 0.9)); G.addColorStop(0.52, q(k * 0.72)); G.addColorStop(1, q(k * 0.84)); g.fillStyle = G; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.4, -w, l, 0); g.quadraticCurveTo(l * 0.4, w, 0, 0); g.fill(); g.restore(); };
  clip(S, S, () => { // leaf cluster
    g.lineCap = 'round'; const tw = []; for (let i = 0; i < 9; i++) { const a = (i / 9) * TAU + r() * 0.5, L = 120 + r() * 85; tw.push([a, L]); g.strokeStyle = '#6a5a44'; g.lineWidth = 4; g.beginPath(); g.moveTo(256, 256); g.lineTo(256 + Math.cos(a) * L, 256 + Math.sin(a) * L); g.stroke(); }
    for (let k = 0; k < 330; k++) { const [a, L] = tw[k % 9], t = Math.pow(r(), 0.7) * 1.06, x = 256 + Math.cos(a) * L * t + (r() - 0.5) * 46, y = 256 + Math.sin(a) * L * t + (r() - 0.5) * 46; if (Math.hypot(x - 256, y - 256) > 226) continue; leaf(x, y, a + (r() - 0.5) * 2.4, 24 + r() * 15, 9 + r() * 5, 115 + (k / 330) * 90 + r() * 45); } });
  clip(S, 0, () => { // needle spray: trunk at x=0
    const needles = (x0, y0, a, L, n, nl) => { g.strokeStyle = '#7a6448'; g.lineWidth = 4.5; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0 + Math.cos(a) * L, y0 + Math.sin(a) * L); g.stroke(); for (let i = 0; i < n; i++) { const t = i / n, s = i % 2 ? 1 : -1, x = x0 + Math.cos(a) * L * t, y = y0 + Math.sin(a) * L * t, q = a + s * (0.62 + r() * 0.4), l = nl * (1 - t * 0.45) * (0.8 + r() * 0.35), k = 120 + r() * 120; g.strokeStyle = `rgb(${k * 0.9 | 0},${k | 0},${k * 0.88 | 0})`; g.lineWidth = 3.1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(q) * l, y + Math.sin(q) * l); g.stroke(); } };
    for (let i = 0; i < 26; i++) { const t = i / 26, s = i % 2 ? 1 : -1, x = 10 + t * 430; needles(x, 256, s * (0.85 - t * 0.35), lerp(205, 50, Math.pow(t, 0.9)) * (0.85 + r() * 0.25), 64, 25); } needles(2, 256, 0, 490, 120, 30); });
  const im = g.getImageData(0, 0, S * 2, S * 2), d = im.data; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = ((y + S) * S * 2 + x) * 4, n = fbm(u * 18, v * 4, 5, 72) + 0.5, cr = Math.pow(1 - Math.abs(fbm(u * 12 + 5, v * 3, 4, 48)), 6), k = clamp(0.5 + n * 0.55 - cr * 0.55, 0.2, 1) * 235; d[i] = k; d[i + 1] = k * 0.97; d[i + 2] = k * 0.92; d[i + 3] = 255; }
  for (let y = 0; y < S * 2; y++) for (let x = S; x < S * 2; x++) { const i = (y * S * 2 + x) * 4; if (d[i + 3] < 24) { d[i] = 150; d[i + 1] = 158; d[i + 2] = 130; } }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), S * 2, S * 2); t.colorSpace = THREE.SRGBColorSpace; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
/** Material shared by all plants */
export function foliageMaterial(ctx) {
  const m = new THREE.MeshStandardMaterial({ map: foliageTexture(), vertexColors: true, roughness: 0.82, side: THREE.DoubleSide, alphaTest: 0.42, alphaToCoverage: true, envMapIntensity: 0.7 });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = ctx.uniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aLimb;uniform float uTime;varying float vLimb;varying float vLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec3 ip=vec3(instanceMatrix[3]);float ph=ip.x*.3+ip.z*.23;float wk=aLimb*position.y*.011;transformed.x+=sin(uTime*1.3+ph+position.y*.4)*wk+sin(uTime*4.1+position.x*3.+position.z*2.+ph)*aLimb*.025;vLimb=aLimb*step(.72,position.y);vLeaf=step(.501,uv.x);transformed.z+=cos(uTime*1.1+ph+position.x)*wk;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLimb;varying float vLeaf;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nif(vLeaf>.5){vec2 dx=dFdx(vMapUv*1024.),dy=dFdy(vMapUv*1024.);float mip=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));diffuseColor.a*=1.+mip*.28;}')
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(vLimb>.5&&smoothstep(2.3,3.8,length(vViewPosition))<fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))+.001)discard;')
      .replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nif(vLeaf>.5)normal=normalize(vNormal);')
      .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n#if NUM_DIR_LIGHTS>0\nif(vLimb>.5)reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.15,1.1,.5)*directionalLights[0].color*pow(max(dot(-geometryViewDir,directionalLights[0].direction),0.),3.)*.14;\n#endif');
  };
  m.customProgramCacheKey = () => 'foliage'; return m;
}
const bark = (u, v) => [u * 0.48 + 0.005, 0.51 + (v * 0.48) % 0.48];
/** Leaf card: corners, soft normals and atlas region (leaf top-right, pine bottom-right) */
function card(f, P, N, col, pine) { const o = pine ? 0 : 0.5, q = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([a, b]) => [0.504 + a * 0.492, o + 0.004 + b * 0.492]), g = new THREE.BufferGeometry(), t = [0, 1, 2, 0, 2, 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap((i) => P[i].toArray()), 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(t.flatMap((i) => N[i].toArray()), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(t.flatMap((i) => q[i]), 2)); f.add(g, col, 1, undefined, undefined, undefined, true); }
const wood = (f, g, col, ...a) => { const u = g.attributes.uv; for (let i = 0; i < u.count; i++) u.setXY(i, ...bark(u.getX(i), u.getY(i))); f.add(g, col, 0, ...a, ...Array(3 - a.length).fill(undefined), true); };
function clump(f, c, R, n, size, r, cen, hue, dark = 1) { for (let i = 0; i < n; i++) { const d = V(r() - 0.5, r() * 0.9 - 0.36, r() - 0.5).normalize(), p = c.clone().addScaledVector(d, R * (0.55 + r() * 0.5)), x = V(r() - 0.5, r() - 0.5, r() - 0.5).cross(d).normalize(), y = d.clone().cross(x).lerp(V(r() - 0.5, r() - 0.5, r() - 0.5), 0.35).normalize(), h = size * (0.75 + r() * 0.5), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => p.clone().addScaledVector(x, a * h).addScaledVector(y, b * h)), N = P.map((q) => q.clone().sub(cen).normalize().multiplyScalar(0.8).add(d).add(V(0, 0.35, 0)).normalize()), up = clamp(0.5 + (p.y - cen.y) * 0.28); card(f, P, N, C(hue + (r() - 0.5) * 0.035, 0.42, lerp(0.13, 0.25, up) * dark * (0.88 + r() * 0.24))); } }
export function oakTree(seed, lod = 0) {
  const r = rng(seed), f = new Fig(true), cen = V(0, 4.9, 0), tr = 0x8a7258; wood(f, new THREE.CylinderGeometry(0.17, 0.3, 2.9, lod ? 4 : 9, 1, true).translate(0, 1.45, 0), tr); if (!lod) wood(f, new THREE.CylinderGeometry(0.29, 0.52, 0.5, 9, 1, true).translate(0, 0.2, 0), tr);
  const n = 6; for (let i = 0; i < n; i++) { const a = (i / n) * TAU + r() * 0.7, k = 0.55 + r() * 0.22; if (!lod) wood(f, new THREE.CylinderGeometry(0.045, 0.13, 3, 5, 1, true).translate(0, 1.5, 0), tr, [0, 2.6, 0], [Math.cos(a) * k, 0, -Math.sin(a) * k]); const c = V(Math.sin(a) * 1.75, 3.9 + r() * 0.9, Math.cos(a) * 1.75); clump(f, c, 1.15, lod ? 4 : 16, lod ? 1.35 : 0.82, r, cen, 0.235); }
  for (let i = 0; i < 3; i++) clump(f, V((r() - 0.5) * 1.6, 5.6 + r() * 0.7, (r() - 0.5) * 1.6), 1.15, lod ? 4 : 16, lod ? 1.35 : 0.82, r, cen, 0.225); return f.build();
}
export function pineTree(seed, lod = 0) {
  const r = rng(seed), f = new Fig(true), H = 7.5 + r() * 2.5, n = lod ? 6 : 14; wood(f, new THREE.CylinderGeometry(0.035, 0.23, H * 0.97, lod ? 4 : 8, 1, true).translate(0, H * 0.485, 0), 0x86684c);
  for (let i = 0; i < n; i++) { const t = i / (n - 1), y = lerp(1.25, H * 0.93, Math.pow(t, 0.92)), R = lerp(2.35, 0.55, Math.pow(t, 0.9)), m = lod ? 4 : Math.round(lerp(7, 4, t)), off = r() * 6; for (let j = 0; j < m; j++) { const a = off + (j / m) * TAU + (r() - 0.5) * 0.4, L = R * (0.82 + r() * 0.33) * (lod ? 1.1 : 1), dr = lerp(0.42, -0.35, t) + r() * 0.12, o = V(Math.cos(a), 0, Math.sin(a)), sd = V(-o.z, 0, o.x), w = L * (lod ? 0.75 : 0.5), up = V(0, 1, 0), base = V(0, y + 0.15, 0), tip = o.clone().multiplyScalar(L).add(V(0, y - L * dr, 0)); for (const k of lod ? [j % 2 ? 0.5 : -0.5] : [0.55, -0.55]) { const s = sd.clone().multiplyScalar(Math.cos(k)).addScaledVector(up, Math.sin(k)).multiplyScalar(w), P = [base.clone().sub(s), tip.clone().sub(s), tip.clone().add(s), base.clone().add(s)], N = P.map((p, q) => V(p.x, 0, p.z).normalize().multiplyScalar(q === 1 || q === 2 ? 0.9 : 0.3).add(V(0, 0.75, 0)).normalize()); card(f, P, N, C(0.27 + (r() - 0.5) * 0.04, 0.32, lerp(0.12, 0.19, t) * (0.9 + r() * 0.2)), true); } } }
  return f.build();
}
export function shrub(seed) { const r = rng(seed), f = new Fig(true), cen = V(0, 0, 0); for (let i = 0; i < 4; i++) { const a = r() * TAU, k = 0.3 * r(); clump(f, V(Math.cos(a) * k, 0.28 + r() * 0.16, Math.sin(a) * k), 0.26, 6, 0.27, r, cen, 0.2, 1.05); } return f.build(); }
