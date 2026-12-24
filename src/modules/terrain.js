// Mairon — hand-shaped terrain of the V1 slice: height grid from the height model, one vertex-coloured
// mesh per chunk, biome attributes (grass / forest / rock / snow / dirt) driving a tri-planar shader.
// Lineage: adapted from the author's dezhban terrain.js, rewritten for Mairon.
import * as THREE from 'three';
import { clamp } from '../core/math.js';
import { createHeightModel } from '../core/height.js';
import { patchWorld } from '../core/materials.js';

const N = 384; // grid cells per side (1600 m -> ~4.2 m cells)

export function terrainMaterial(ctx) {
  const { rock, grass, dirt } = ctx.materials.tex;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.97 });
  return patchWorld(m, {
    key: 'mairon-terrain',
    uniforms: { tRock: { value: rock.map }, tGrass: { value: grass.map }, tDirt: { value: dirt.map } },
    vertPars: 'attribute vec3 aSurf; attribute vec3 aBio; varying vec3 vSurf; varying vec3 vBio;',
    vert: 'vSurf=aSurf;vBio=aBio;',
    extraFrag: `varying vec3 vSurf; varying vec3 vBio; uniform sampler2D tRock,tGrass,tDirt; float gH;
      vec3 tri(sampler2D t,vec3 p,vec3 n,float s){vec3 w=pow(abs(n),vec3(5.));w/=w.x+w.y+w.z;return texture2D(t,p.zy*s).rgb*w.x+texture2D(t,p.xz*s).rgb*w.y+texture2D(t,p.xy*s).rgb*w.z;}`,
    // aSurf = (dirt, rock, 1)   aBio = (forest, snow, grass)
    fragColor: `
      vec3 N=normalize(vWN); float big=vn3(vWP*.012), mid=vn3(vWP*.11), fine=vn3(vWP*.6), sl=1.-N.y;
      float rk=clamp(smoothstep(.16,.34,sl+(mid-.5)*.2)+vSurf.y+(fine-.5)*vSurf.y*.3,0.,1.);
      vec3 cR=mix(tri(tRock,vWP,N,.11),tri(tRock,vWP+7.,N,.031),.45);
      float str=vn3(vec3(vWP.x*.03,vWP.y*.55,vWP.z*.03)); cR*=mix(vec3(.60,.60,.64),vec3(.97,.94,.88),str)*(.75+.5*big);
      float moss=smoothstep(.55,.82,N.y+(mid-.5)*.4)*smoothstep(.3,.6,big); cR=mix(cR,cR*vec3(.70,.78,.46),moss*.7);
      // Rohan green: golden-green plains, warmer in sunlight, darker in hollows
      vec3 cG=mix(texture2D(tGrass,vWP.xz*.2).rgb,texture2D(tGrass,vWP.zx*.053).rgb,.4);
      cG*=mix(vec3(1.16,1.10,.72),vec3(.74,.98,.52),smoothstep(.2,.7,big))*(.8+.45*mid);
      cG=mix(cG,cG*vec3(1.12,1.04,.80),smoothstep(.6,.85,mid)*.3);
      cG*=mix(vec3(1.),vec3(.86,.9,.78),smoothstep(.62,.8,fine)*.5); // fine mottling so the sward is not flat
      // forest floor: darker, mossy
      vec3 cF=cG*vec3(.62,.70,.55)*(.8+.4*fine);
      // trodden dirt / river bank / fields
      vec3 cD=texture2D(tDirt,vWP.xz*.2).rgb*(.8+.35*mid);
      float dt=clamp(vSurf.x+(mid-.5)*.35*vSurf.x,0.,1.);
      vec3 col=mix(cG,cF,vBio.x);
      col=mix(col,cD,dt);
      col=mix(col,cR,rk);
      float sn=clamp(vBio.y+(big-.5)*.2*vBio.y,0.,1.)*smoothstep(.45,.75,N.y+(mid-.5)*.15);
      col=mix(col,vec3(.86,.9,.95)*(.9+.12*mid),sn);
      gH=dot(col,vec3(.4)); diffuseColor.rgb=col;`,
    normalFrag: `
      vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition); float fade=1.-smoothstep(30.,160.,length(vViewPosition));
      vec2 dH=vec2(dFdx(gH),dFdy(gH))*(rk*.85+.25)*fade; vec3 R1=cross(sy,normal),R2=cross(normal,sx); float dt2=dot(sx,R1);
      normal=normalize(abs(dt2)*normal-sign(dt2)*(dH.x*R1+dH.y*R2));`,
  });
}

export default {
  id: 'terrain', label: 'Shaping the land of Rohan',
  init(ctx) {
    const L = ctx.layout, S = L.size, C = S / N, W = N + 1;
    const model = (this.model = createHeightModel(L));
    const h = (this.h = new Float32Array(W * W)), surf = new Float32Array(W * W * 3), bio = new Float32Array(W * W * 3);
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) h[j * W + i] = model.height(i * C - S / 2, j * C - S / 2);
    const at = (i, j) => h[clamp(j, 0, N) * W + clamp(i, 0, N)];
    // physics and queries use exactly the triangles that are drawn -> nobody falls through anywhere
    ctx.world.setHeightProvider((x, z) => {
      const fx = clamp((x + S / 2) / C, 0, N - 1e-4), fz = clamp((z + S / 2) / C, 0, N - 1e-4), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
      const a = h[j * W + i], b = h[j * W + i + 1], c = h[(j + 1) * W + i], d = h[(j + 1) * W + i + 1];
      return u + v <= 1 ? a + (b - a) * u + (c - a) * v : d + (c - d) * (1 - u) + (b - d) * (1 - v);
    });
    for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
      const x = i * C - S / 2, z = j * C - S / 2, k = (j * W + i) * 3, y = h[j * W + i];
      const b = model.biome(x, z, y);
      // roads are rasterised into the dirt channel, so trodden paths follow the ground exactly (no floating strips)
      let road = 0;
      for (const r of L.roads) road = Math.max(road, 1 - r.nearest(x, z).dist / 3.2);
      surf[k] = Math.max(b.dirt, road > 0 ? Math.min(1, 0.75 + road * 0.25) : 0); surf[k + 1] = b.rock; surf[k + 2] = 1;
      bio[k] = b.forest; bio[k + 1] = b.snow; bio[k + 2] = b.grass;
    }
    this.surf = surf; this.bio = bio;
    ctx.services.terrain = {
      surf, bio, h, N, W, C, S, model,
      /** biome weights at any point (bilinear from the grid) */
      biomeAt: (x, z) => {
        const i = clamp(Math.round((x + S / 2) / C), 0, N), j = clamp(Math.round((z + S / 2) / C), 0, N), k = (j * W + i) * 3;
        return { forest: bio[k], snow: bio[k + 1], grass: bio[k + 2], dirt: surf[k], rock: surf[k + 1] };
      },
    };
    const mat = (this.mat = terrainMaterial(ctx)), root = (this.root = new THREE.Group());
    root.name = 'terrain'; root.userData.global = true;
    const Q = 48;
    for (let cj = 0; cj < N; cj += Q) for (let ci = 0; ci < N; ci += Q) {
      const p = [], n = [], s = [], b = [], ix = [];
      for (let j = 0; j <= Q; j++) for (let i = 0; i <= Q; i++) {
        const I = ci + i, J = cj + j; p.push(I * C - S / 2, at(I, J), J * C - S / 2);
        const nx = at(I - 1, J) - at(I + 1, J), nz = at(I, J - 1) - at(I, J + 1), l = Math.hypot(nx, 2 * C, nz); n.push(nx / l, (2 * C) / l, nz / l);
        const k = (J * W + I) * 3; s.push(surf[k], surf[k + 1], surf[k + 2]); b.push(bio[k], bio[k + 1], bio[k + 2]);
        if (i < Q && j < Q) { const a = j * (Q + 1) + i, c = a + Q + 1; ix.push(a, c, a + 1, a + 1, c, c + 1); }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      g.setAttribute('aSurf', new THREE.Float32BufferAttribute(s, 3)); g.setAttribute('aBio', new THREE.Float32BufferAttribute(b, 3)); g.setIndex(ix);
      const m = new THREE.Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.name = `terrain:${ci}:${cj}`;
      root.add(m);
    }
    ctx.scene.add(root);
  },
  dispose(ctx) { this.root.traverse((o) => o.geometry?.dispose()); this.root.removeFromParent(); ctx.world.setHeightProvider(() => 0); },
};
