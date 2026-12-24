// Mairon — fires: flames, smoke and pooled point lights near the camera (torches, campfires, windows).
// Lineage: adapted from the author's dezhban fires.js.
import * as THREE from 'three';
import { smooth, lerp } from '../core/math.js';
import { GLSL_NOISE } from '../core/materials.js';
import { GLSL_FLAME } from '../core/flame.js';
import { Builder } from '../core/Builder.js';

export default {
  id: 'fires', label: 'Lighting the hearths',
  ready(ctx) {
    const W = ctx.world, quad = new THREE.PlaneGeometry(1, 1);
    const bill = `attribute vec4 aP;attribute float aS;varying vec2 vU;varying float vS;uniform float uTime;`;
    this.fm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: ctx.uniforms.uTime },
      vertexShader: `${bill}void main(){vU=uv;vS=aS;vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]);vec3 p=aP.xyz+r*position.x*aP.w*1.05+vec3(0.,(position.y+.42)*aP.w*1.35,0.);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 vU;varying float vS;uniform float uTime;${GLSL_FLAME}void main(){gl_FragColor=flame(vU,vS,uTime);
        #include <colorspace_fragment>
      }`,
    });
    const inst = (list, mat) => {
      const g = new THREE.InstancedBufferGeometry().copy(quad); g.instanceCount = list.length; const p = [], s = [];
      list.forEach((f, i) => { p.push(f.x, f.y, f.z, f.lit === false ? 0 : f.size); s.push((i * 0.618) % 1); });
      g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(p), 4)); g.setAttribute('aS', new THREE.InstancedBufferAttribute(new Float32Array(s), 1));
      const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.userData.global = true; ctx.scene.add(m); return m;
    };
    this.sm = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: ctx.uniforms.uTime, c: { value: new THREE.Color() } },
      vertexShader: `${bill}varying float vA;void main(){vU=uv;vS=aS;float t=fract(uTime*.055+aS*7.31);vA=smoothstep(0.,.12,t)*(1.-t);vec3 r=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),q=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);float s=.7+t*4.2;vec3 p=aP.xyz+vec3(t*t*4.+sin(aS*40.+t*4.)*.4,t*9.,t*1.5)+(r*position.x+q*position.y)*s;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
      fragmentShader: `varying vec2 vU;varying float vS,vA;uniform vec3 c;uniform float uTime;${GLSL_NOISE}void main(){vec2 u=vU*2.-1.;float n=vn3(vec3(u*1.7+vS*20.,uTime*.2+vS*9.));float a=smoothstep(1.,.1,length(u)+(n-.5)*.9)*vA*.34;gl_FragColor=vec4(c,a);
        #include <colorspace_fragment>
      }`,
    });
    const build = (this.build = () => {
      const all = W.fires, fires = (this.list = all.filter((f) => f.flame !== false)), puffs = all.filter((f) => f.smoke).flatMap((f) => Array.from({ length: 7 }, () => f));
      this.b?.dispose(); for (const m of [this.flames, this.smoke]) if (m) { m.removeFromParent(); m.geometry.dispose(); }
      const b = (this.b = new Builder(ctx, 'torches', 3));
      for (const f of fires) if (f.bracket) { b.cylinder({ x: f.x, z: f.z, y: f.y - 0.75 * f.size - 0.25, r: 0.04, rTop: 0.075, h: 0.75 * f.size + 0.2, seg: 6, mat: 'wood', solid: false }); b.cylinder({ x: f.x, z: f.z, y: f.y - 0.16, r: 0.09, rTop: 0.14, h: 0.16, seg: 7, mat: 'iron', solid: false }); }
      b.commit({ cast: false }).userData.global = true; this.flames = inst(fires, this.fm); this.smoke = inst(puffs, this.sm);
    });
    build();
    ctx.events.on('fires:change', build);
    ctx.events.on('fire:set', (f) => { const i = this.list.indexOf(f); if (i < 0) return; const a = this.flames.geometry.attributes.aP; a.setW(i, f.lit === false ? 0 : f.size); a.needsUpdate = true; });
    this.lights = Array.from({ length: ctx.quality.lights }, () => { const l = new THREE.PointLight(0xffffff, 0, 30, 1.6); l.userData = {}; ctx.scene.add(l); return l; });
    this.t = 0;
  },
  update(dt, ctx) {
    const st = ctx.state, c = ctx.camera.position, W = ctx.world, glow = lerp(0, 1.5, smooth(0.25, 0.9, st.night)); ctx.materials.window.emissiveIntensity = glow;
    this.sm.uniforms.c.value.copy(ctx.scene.fog?.color ?? { r: 0.5, g: 0.5, b: 0.5 }).multiplyScalar(0.8);
    if ((this.t -= dt) <= 0) {
      this.t = 0.25;
      const near = W.fires.filter((f) => f.power > 0 && f.lit !== false).map((f) => [(f.x - c.x) ** 2 + ((f.y - c.y) * 1.6) ** 2 + (f.z - c.z) ** 2, f]).sort((a, b) => a[0] - b[0]).slice(0, this.lights.length).map((n) => n[1]);
      for (const l of this.lights) if (!near.includes(l.userData.f)) l.userData.next = near.find((f) => !this.lights.some((o) => o.userData.f === f || o.userData.next === f));
    }
    const T = ctx.uniforms.uTime.value;
    this.lights.forEach((l, i) => {
      const u = l.userData;
      if (u.next) { l.intensity -= dt * 140; if (l.intensity <= 0 || !u.f) { u.f = u.next; u.next = null; l.intensity = 0; l.position.set(u.f.x, u.f.y + 0.35, u.f.z); l.color.set(u.f.color); } }
      else if (u.f) { const k = u.f.flame ? 0.86 + 0.14 * Math.sin(T * 11 + i * 9) * Math.sin(T * 7.3 + i) : 1; l.intensity = Math.min(l.intensity + dt * 90, 20 * u.f.power * Math.sqrt(u.f.size) * lerp(0.25, 1, st.night) * k); }
    });
  },
  dispose() { this.b.dispose(); this.flames.removeFromParent(); this.smoke.removeFromParent(); this.lights.forEach((l) => l.removeFromParent()); },
};
