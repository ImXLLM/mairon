// Mairon — flowing water material (rivers; `still` for lakes and ponds).
// Lineage: adapted from the author's dezhban stream.js.
import * as THREE from 'three';
import { GLSL_NOISE } from '../core/materials.js';

export function waterMaterial(ctx, still = false) {
  // the Snowbourn: clear shallow water, stony bed visible, only a little foam at the banks
  const m = new THREE.MeshStandardMaterial({ color: 0x4f7466, roughness: 0.08, metalness: 0.0, transparent: true, opacity: 0.62, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.uniforms.uTime = ctx.uniforms.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvF=uv;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec2 vF;uniform float uTime;${GLSL_NOISE}
      float wv(vec2 p){return vn3(vec3(p.x*2.6,p.y*1.1-uTime*${still ? '.25' : '1.7'},uTime*.35))*.6+vn3(vec3(p.x*6.,p.y*3.2-uTime*${still ? '.4' : '2.6'},uTime*.6))*.4;}`)
      .replace('#include <color_fragment>', `#include <color_fragment>\nfloat w0=wv(vF); float foam=${still ? 'smoothstep(.75,.97,w0)*.3' : 'smoothstep(.66,.95,w0+pow(abs(vF.x),4.)*.1)'};
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.62,.7,.66),foam*.3); diffuseColor.a=mix(.62,.9,foam);`)
      .replace('#include <normal_fragment_maps>', `normal=normalize(normal+.55*vec3(wv(vF+vec2(.05,0.))-w0,0.,wv(vF+vec2(0.,.05))-w0)*4.);`);
  };
  m.customProgramCacheKey = () => 'mairon-water' + still;
  return m;
}
