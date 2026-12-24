// Mairon — sky, sun, day/night cycle and fog. Rohan palette: big blue vault, warm golden light.
import * as THREE from 'three';
import { clamp, lerp, smooth, ridged, noise2, fbm, TAU } from '../core/math.js';
import { GLSL_NOISE } from '../core/materials.js';

/** Seamless cloud noise */
function cloudTexture() { const S = 256, d = new Uint8Array(S * S * 4); for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = x / S, v = y / S, i = (y * S + x) * 4; d[i] = clamp(0.5 + fbm(u * 6, v * 6, 6, 6) * 0.95) * 255; d[i + 1] = clamp(0.5 + fbm(u * 9 + 3, v * 9, 6, 9) * 0.95) * 255; d[i + 3] = 255; } const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t; }
const C = (h) => new THREE.Color(h);
const KEYS = [ // [sun elevation, zenith, horizon, sun colour, sun intensity, ambient intensity]
  [-0.35, C(0x0a1426), C(0x1f2f4c), C(0x9db4e0), 1.6, 1.15], [-0.08, C(0x18233f), C(0x4a4657), C(0x9aa4c8), 1.0, 1.0],
  [0.05, C(0x35507c), C(0xd9966a), C(0xff9350), 2.3, 0.85], [0.3, C(0x4a86c2), C(0xd6dcd4), C(0xffd2a0), 4.1, 1.3], [0.9, C(0x2f6db8), C(0xb4cfe0), C(0xfff1d8), 4.4, 1.4],
];
export default {
  id: 'sky', label: 'Raising the sky',
  init(ctx) {
    const { scene, uniforms, quality, state } = ctx;
    this.dayLength = 1800; // seconds for a full day/night cycle
    this.root = new THREE.Group(); scene.add(this.root);
    this.u = { uTime: uniforms.uTime, top: { value: C(0) }, hor: { value: C(0) }, sunC: { value: C(0) }, sun: { value: new THREE.Vector3() }, night: { value: 0 } };
    this.u.tN = { value: cloudTexture() }; this.u.uEnv = { value: 0 }; this.u.uGold = { value: 1 };
    this.dome = new THREE.Mesh(new THREE.SphereGeometry(1800, 32, 20), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.u,
      vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec3 d;uniform vec3 top,hor,sunC,sun;uniform float uTime,night,uEnv;uniform sampler2D tN;${GLSL_NOISE}
      float den(vec2 q){ vec2 w=(texture2D(tN,q*.07+uTime*.00012).rg-.5)*.5; q+=w; float n=texture2D(tN,q*.115+uTime*.0006).r*.62+texture2D(tN,q*.31-uTime*.0004).r*.25+texture2D(tN,q*.93+uTime*.0009).g*.13; return smoothstep(.46,.74,n+.11*(texture2D(tN,q*.021).g-.5)); }
      void main(){vec3 v=normalize(d);float h=max(v.y,0.),mu=dot(v,sun),s=max(mu,0.),low=1.-smoothstep(0.,.45,sun.y);
        vec3 c=mix(hor,top,pow(smoothstep(-.03,.8,h),.55)); c=mix(c,hor*1.1+sunC*.05,exp(-h*9.)*.6);
        c+=sunC*(pow(s,4.)*.10*(.4+low)+pow(s,24.)*.20+pow(s,220.)*.55)*exp(-h*low*1.6)*(1.-night*.85);
        float bn=0.; if(night>.02){ vec3 sp=v*260.; vec3 id=floor(sp); float st=step(.9962,h31(id))*smoothstep(.5,.05,length(fract(sp)-.5)); vec3 mw=normalize(vec3(.5,.35,-.79)); bn=exp(-pow(dot(v,mw)*3.6,2.))*texture2D(tN,v.xy*1.4+v.z*.6).r;
          c+=(st*(.5+1.6*h31(id+7.))*mix(vec3(.75,.85,1.2),vec3(1.2,.95,.75),h31(id+3.))+bn*vec3(.055,.06,.095))*night*smoothstep(.02,.3,h); }
        vec2 q=v.xz/(h+.13)*1.25; float hz=smoothstep(.012,.16,h), n=den(q)*hz; 
        float disc=smoothstep(.99955,.99978,mu);
        if(n>.002){ vec2 L=sun.xz/(max(sun.y,0.)+.28)*.10; float sh=den(q+L)*.9+den(q+L*2.4)*.6+den(q+L*4.6)*.35, li=exp(-sh*1.7), pw=1.-exp(-n*3.2);
          vec3 am=mix(top,hor,.55)*mix(.62,1.,1.-n*.6), lit=am+sunC*li*pw*(.42+.9*pow(s,6.)*(1.-n)); c=mix(c,mix(lit*mix(1.,.5,night),hor,exp(-h*7.)*.55),clamp(n*1.25,0.,.96)); }
        float ci=smoothstep(.5,.85,texture2D(tN,vec2(q.x*.05+q.y*.02,q.y*.22)+uTime*.0002).r)*hz*.22; c=mix(c,hor+sunC*.35,ci*(1.-n)*(1.-night*.7));
        c+=sunC*disc*mix(22.,2.6*(.65+.35*texture2D(tN,v.xy*3.).r),night)*(1.-n)*(1.-uEnv);
        if(uEnv>.5) c=mix(c,vec3(.16,.14,.09)*(hor+sunC*.35)*mix(1.,.5,night),smoothstep(.02,-.12,v.y));
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.dome.frustumCulled = false; this.dome.renderOrder = -10; this.root.add(this.dome);
    this.root.userData.global = true;
    this.sun = new THREE.DirectionalLight(0xffffff, 3); this.sun.castShadow = true;
    const sh = this.sun.shadow, R = 115; sh.mapSize.set(quality.shadow, quality.shadow);
    Object.assign(sh.camera, { left: -R, right: R, top: R, bottom: -R, near: 10, far: 620 }); sh.bias = -0.0006; sh.normalBias = 0.14;
    this.texel = (2 * R) / quality.shadow; this.root.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a7a5a, 1); this.root.add(this.hemi);
    scene.fog = new THREE.FogExp2(0xffffff, 0.0026);
    this.jump = 0; this.indoor = 1;
    ctx.events.on('time:skip', (h) => { this.jump += h; });
    this._apply(ctx, 0, true);
  },
  _apply(ctx, dt, force) {
    const st = ctx.state, step = this.jump > 0 ? Math.min(this.jump, dt * 2.6) : 0; this.jump -= step;
    if (!st.freezeTime && !(st.paused && !st.cine)) st.hours = (st.hours + step + (dt * 24) / this.dayLength) % 24;
    const hh = st.cine && !st.scene && st.menuHours != null ? st.menuHours : st.hours, f = ((hh - 6) / 12) * Math.PI, e = Math.sin(f), up = Math.max(0, e), sd = this.u.sun.value.set(-0.94 * Math.cos(f), e, 0.75 * (1 - up) - 0.3 * up).normalize();
    const y = sd.y; let k = 0; while (k < KEYS.length - 2 && KEYS[k + 1][0] < y) k++;
    const a = KEYS[k], b = KEYS[k + 1], t = clamp((y - a[0]) / (b[0] - a[0])), night = 1 - smooth(-0.12, 0.08, y); st.night = night;
    const u = this.u; u.top.value.lerpColors(a[1], b[1], t); u.hor.value.lerpColors(a[2], b[2], t); u.sunC.value.lerpColors(a[3], b[3], t); u.night.value = night;
    if (y < -0.03) { sd.set(-0.42, 0.62, 0.66).normalize(); } // moon
    st.sunDir = sd; const dim = clamp(Math.abs(y + 0.03) / 0.06); // soft fade while the sun and moon swap
    this.sun.color.copy(u.sunC.value); this.sun.intensity = lerp(a[4], b[4], t) * (0.15 + 0.85 * dim);
    const cam = ctx.camera.position, reg = ctx.world.regionAt(cam.x, cam.y - 1, cam.z);
    this.indoor = lerp(this.indoor, reg?.indoor ?? 1, force ? 1 : clamp(dt * 2.5));
    this.hemi.intensity = lerp(a[5], b[5], t) * (1 + night * (st.siege ? 1.15 : 0.4)) * lerp(0.35, 1, this.indoor); this.hemi.color.copy(u.hor.value).lerp(u.top.value, 0.45).lerp(C(0xffffff), 0.35); this.hemi.groundColor.set(0x6d5f45).multiplyScalar(lerp(1, 0.35, night));
    st.indoorK = clamp(this.indoor); this._env(ctx, hh, night, force);
    const A = st.air; if (A) { const l = (this.air ??= { c: C(0xffffff), k: 0, d: 1 }), q = force ? 1 : clamp(dt * 0.6); l.k += (A.k - l.k) * q; l.d += (A.d - l.d) * q; l.c.lerp(A.c, q); const e = 0.25 + 0.75 * (1 - night), h = u.hor.value, m = (h.r + h.g + h.b) / 3 / 0.6; this.tc ??= C(0); h.lerp(this.tc.copy(l.c).multiplyScalar(Math.min(1, m) * e), l.k); }
    ctx.scene.fog.color.copy(u.hor.value).lerp(u.top.value, 0.22); ctx.scene.fog.density = (A ? lerp(0.00095, 0.0018, night) : lerp(0.0021, 0.0034, night)) * (this.air?.d || 1) * (st.siege ? 1.7 : 1);
    this.dome.position.set(cam.x, 0, cam.z);
    // snap the shadow camera to the texel grid so shadows do not shimmer
    const d = ctx.camera.getWorldDirection(new THREE.Vector3()), q = this.texel * 8, cx = Math.round((cam.x + d.x * 62) / q) * q, cz = Math.round((cam.z + d.z * 62) / q) * q;
    const far = Math.max(Math.abs(cam.x), Math.abs(cam.z)) > 260; this.sun.target.position.set(cx, far ? Math.round((cam.y - 8) / 6) * 6 : 8, cz); this.sun.position.copy(this.sun.target.position).addScaledVector(sd, 330);
  },
  /** Sky reflection on every surface; refreshed every few in-game minutes */
  _env(ctx, hh, night) {
    const on = ctx.quality.env, sc = ctx.scene; if (!on) { sc.environment = null; this.eh = null; return; } this.hemi.intensity *= 0.62; sc.environmentIntensity = 0.62 * lerp(0.22, 1, this.indoor);
    if (this.eh != null && Math.abs(hh - this.eh) < 0.2) return; this.eh = hh; this.pm ??= new THREE.PMREMGenerator(ctx.renderer); this.es ??= (() => { const s = new THREE.Scene(); s.add(new THREE.Mesh(this.dome.geometry, this.dome.material)); return s; })();
    this.u.uEnv.value = 1; const t = this.pm.fromScene(this.es, 0, 1, 4000); this.u.uEnv.value = 0; sc.environment = t.texture; this.er?.dispose(); this.er = t;
  },
  update(dt, ctx) { this._apply(ctx, dt); },
  save(ctx) { return +ctx.state.hours.toFixed(3); },
  load(h, ctx) { ctx.state.hours = h ?? 16.6; this.jump = 0; this._apply(ctx, 0, true); },
  dispose(ctx) { this.root.removeFromParent(); ctx.scene.fog = null; },
};
