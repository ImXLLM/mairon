// Shared materials with procedurally generated textures (no external files). UVs are in metres.
import * as THREE from 'three';
import { fbm, noise2, ridged, rng, clamp, lerp, smooth } from './math.js';

const S = 512;
function makeTexture(renderer, metres, fn, { strength = 2, srgb = true } = {}) {
  const c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), im = g.createImageData(S, S), H = new Float32Array(S * S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = fn(x / S, 1 - y / S), i = y * S + x;
    H[i] = o[3]; im.data[i * 4] = o[0]; im.data[i * 4 + 1] = o[1]; im.data[i * 4 + 2] = o[2]; im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const nc = document.createElement('canvas'); nc.width = nc.height = S;
  const ng = nc.getContext('2d'), nm = ng.createImageData(S, S);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const l = H[y * S + ((x + S - 1) % S)], r = H[y * S + ((x + 1) % S)], u = H[((y + S - 1) % S) * S + x], d = H[((y + 1) % S) * S + x];
    const nx = (l - r) * strength, ny = (d - u) * strength, k = 1 / Math.hypot(nx, ny, 1), i = (y * S + x) * 4;
    nm.data[i] = (nx * k * 0.5 + 0.5) * 255; nm.data[i + 1] = (ny * k * 0.5 + 0.5) * 255; nm.data[i + 2] = (k * 0.5 + 0.5) * 255; nm.data[i + 3] = 255;
  }
  ng.putImageData(nm, 0, 0);
  const wrap = (cv, col) => {
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(1 / metres, 1 / metres);
    t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); if (col) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  return { map: wrap(c, srgb), normalMap: wrap(nc, false) };
}
const tint = (c, k) => [c[0] * k, c[1] * k, c[2] * k];

/** Stone blocks: `rows` courses per tile */
function blocks(rows, avg, base, vary, mortar) {
  const r = rng(rows * 77 + avg * 13), R = [];
  for (let i = 0; i < rows; i++) {
    const cuts = [0]; let x = 0;
    while (x < 1 - avg * 1.4) { x += avg * (0.7 + r() * 0.6); if (x < 1 - avg * 0.5) cuts.push(x); }
    const off = r(); R.push({ off, cuts, tone: cuts.map(() => 1 + (r() - 0.5) * vary), hue: cuts.map(() => r()) });
  }
  return (u, v) => {
    const wob = noise2(u * 16, v * 16, 16) * 0.0035;
    const fy = ((v + wob + 1) % 1) * rows, row = Math.floor(fy) % rows, o = R[row], fu = (u + wob + o.off + 1) % 1;
    let k = o.cuts.length - 1; while (k > 0 && o.cuts[k] > fu) k--;
    const x0 = o.cuts[k], x1 = k + 1 < o.cuts.length ? o.cuts[k + 1] : 1, yy = fy - Math.floor(fy);
    const e = Math.min(fu - x0, x1 - fu, Math.min(yy, 1 - yy) / rows);
    const n = fbm(u * 8, v * 8, 5, 8), f = noise2(u * 64, v * 64, 64), m = smooth(0.0012, 0.006, e + f * 0.0008), h = o.hue[k];
    let t = o.tone[k] * (0.94 + n * 0.32 + f * 0.05);
    const pit = smooth(0.35, 0.6, noise2(u * 28 + 3, v * 28, 28)); t *= 1 - pit * 0.16;
    const c = tint([base[0] + h * 7 - 3, base[1] + h * 3 - 1, base[2] - h * 7 + 3], t), q = tint(mortar, 0.9 + n * 0.3);
    return [lerp(q[0], c[0], m), lerp(q[1], c[1], m), lerp(q[2], c[2], m), m * 1.6 + smooth(0, 0.02, e) * 0.5 + n * 0.9 + f * 0.18 - pit * 0.4 + (o.tone[k] - 1) * 1.6];
  };
}
function planks(n, base) {
  const r = rng(n * 31), T = Array.from({ length: n }, () => [0.8 + r() * 0.4, r() * 9]);
  return (u, v) => {
    const f = u * n, i = Math.floor(f) % n, e = Math.min(f - Math.floor(f), 1 - f + Math.floor(f));
    const g = fbm(u * n * 8, v * 3 + T[i][1], 4, 256), l = noise2(u * n * 24, v * 4 + T[i][1] * 3, 256);
    const m = smooth(0.0, 0.06, e), t = T[i][0] * (0.88 + g * 0.45 + l * 0.12) * (0.4 + 0.6 * m);
    return [...tint(base, t), m * 1.2 + g * 0.8 + l * 0.3];
  };
}

/** Low-frequency world-space noise so texture repetition is not visible */
export const GLSL_NOISE = `
float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),
 mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}`;

export function patchWorld(mat, { fragColor = '', extraFrag = '', uniforms = {}, vertPars = '', vert = '', normalFrag = '', lightsFrag = '', key }) {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;\n${vertPars}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 _w=vec4(transformed,1.); vec3 _n=objectNormal;
        #ifdef USE_INSTANCING
          _w=instanceMatrix*_w; _n=mat3(instanceMatrix)*_n;
        #endif
        vWP=(modelMatrix*_w).xyz; vWN=mat3(modelMatrix)*_n; ${vert}`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP;varying vec3 vWN;\n${GLSL_NOISE}\n${extraFrag}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\n${fragColor}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${normalFrag}`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${lightsFrag}`);
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}
const MACRO = `
 float _m=vn3(vWP*.22)*.6+vn3(vWP*.9)*.4; diffuseColor.rgb*=.80+.38*_m;
 float _s=smoothstep(.45,.9,vn3(vec3(vWP.x*1.3,vWP.y*.12,vWP.z*1.3))); diffuseColor.rgb*=1.-.28*_s*(1.-abs(normalize(vWN).y));`;

export function createMaterials(renderer) {
  const tx = (m, f, o) => makeTexture(renderer, m, f, o);
  const std = (name, t, o = {}, macro = true) => {
    const m = new THREE.MeshStandardMaterial({ ...t, vertexColors: true, roughness: 0.92, metalness: 0, ...o });
    m.name = name; if (macro) patchWorld(m, { fragColor: MACRO, key: 'macro' }); return m;
  };
  const wall = tx(5, blocks(9, 0.2, [186, 180, 166], 0.24, [104, 99, 90]), { strength: 2.6 });
  const pave = tx(4, blocks(5, 0.24, [152, 147, 136], 0.3, [84, 80, 70]), { strength: 2.4 });
  const wood = tx(2, planks(8, [106, 84, 60]), { strength: 2 });
  const thatch = tx(3, (u, v) => {
    const a = noise2(u * 90, v * 7, 90) * 0.5 + noise2(u * 160 + 4, v * 14, 160) * 0.4, l = (v * 5) % 1, b = fbm(u * 6, v * 6, 3, 6);
    const t = 0.86 + a * 0.42 + b * 0.35 - smooth(0.12, 0, l) * 0.42;
    return [150 * t, 124 * t, 74 * t, a * 1.3 + l * 1.4];
  }, { strength: 2.2 });
  const plaster = tx(3, (u, v) => { const n = fbm(u * 6, v * 6, 5, 6), f = noise2(u * 70, v * 70, 70), t = 0.95 + n * 0.26 + f * 0.04; return [186 * t, 170 * t, 138 * t, n * 1.4 + f * 0.25]; });
  const slate = tx(3, (u, v) => {
    const f = v * 10, r = Math.floor(f), x = (u * 9 + (r % 2) * 0.5) % 9, i = Math.floor(x), e = Math.min(x - i, 1 - x + i), y = f - r;
    const t = 0.8 + (((i * 37 + r * 91) % 17) / 17) * 0.36 + fbm(u * 12, v * 12, 3, 12) * 0.25, m = smooth(0, 0.07, e) * smooth(0, 0.1, y);
    return [...tint([92, 94, 90], t * (0.45 + 0.55 * m)), m * 1.4 + (1 - y) * 1.3];
  });
  const rock = tx(9, (u, v) => {
    const wx = fbm(u * 4 + 9, v * 4, 3, 4) * 0.35, a = ridged(u * 5 + wx, v * 5 + wx, 5, 5), b = fbm(u * 14, v * 14, 4, 14), c = Math.pow(1 - Math.abs(noise2(u * 7 + wx * 3, v * 7, 7)), 14);
    const t = 0.38 + a * 0.62 + b * 0.32 - c * 0.3; return [126 * t, 126 * t, 124 * t, a * 3.2 + b * 1.6 - c * 1.6];
  }, { strength: 2.6 });
  const grass = tx(5, (u, v) => {
    const a = fbm(u * 10, v * 10, 5, 10), b = noise2(u * 80, v * 50, 40) * 0.5 + noise2(u * 50 + 7, v * 90, 50) * 0.5, t = 0.86 + a * 0.4 + b * 0.24, k = clamp(0.5 + a * 1.1);
    return [lerp(104, 142, k) * t, lerp(106, 124, k) * t, lerp(54, 68, k) * t, a + b * 0.8];
  });
  // painted enamel banner tile: dark green with a golden border
  const tile = tx(1.6, (u, v) => { const x = (u * 4) % 1 - 0.5, y = (v * 4) % 1 - 0.5, a = Math.max(Math.abs(x), Math.abs(y)), b = (Math.abs(x) + Math.abs(y)) * 0.72, s = Math.min(a, b), k = Math.floor(u * 4) * 7 + Math.floor(v * 4) * 13, t = 0.86 + ((k * 37) % 17) / 60; if (s > 0.33 && s < 0.36) return [206 * t, 170 * t, 92 * t, 0.6]; return s < 0.33 ? [44 * t, 84 * t, 52 * t, 1.2 + (s < 0.12 ? 0.3 : 0)] : [30 * t, 52 * t, 36 * t, 0.9]; }, { strength: 1.2 });
  const mud = tx(4, (u, v) => { const n = fbm(u * 6, v * 6, 5, 6), f = noise2(u * 80, v * 40, 40), t = 0.95 + n * 0.28 + f * 0.05; return [198 * t, 164 * t, 118 * t, n * 1.2 + f * 0.4]; });
  const dirt = tx(5, (u, v) => {
    const a = fbm(u * 7, v * 7, 5, 7), p = smooth(0.35, 0.55, noise2(u * 26, v * 26, 26)), t = 0.88 + a * 0.4 + p * 0.22;
    return [128 * t, 106 * t, 78 * t, a * 1.2 + p * 0.9];
  });
  // for the terrain shader, the metre scale is applied inside the shader
  return {
    tex: { rock, grass, dirt },
    stone: std('stone', wall), pave: std('pave', pave), wood: std('wood', wood, { roughness: 0.85 }),
    thatch: std('thatch', thatch, { roughness: 1 }), plaster: std('plaster', plaster), slate: std('slate', slate, { roughness: 0.7 }),
    rock: std('rock', rock), tile: std('tile', tile, { roughness: 0.32 }), mud: std('mud', mud, { roughness: 1 }),
    iron: std('iron', {}, { color: 0x4b4a48, roughness: 0.5, metalness: 0.55 }, false),
    gold: std('gold', {}, { color: 0xb98a3c, roughness: 0.42, metalness: 0.5 }, false),
    cloth: std('cloth', {}, { side: THREE.DoubleSide, roughness: 1 }, false),
    window: std('window', {}, { color: 0x1c1712, emissive: 0xffa040, emissiveIntensity: 0, roughness: 0.35 }, false),
    ember: std('ember', {}, { color: 0x1a0e08, emissive: 0xff4a0c, emissiveMap: rock.map, emissiveIntensity: 1.5 }, false),
  };
}
