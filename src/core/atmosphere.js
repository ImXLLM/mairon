// Height fog with sun in-scattering, for every three.js material (import before materials are created)
import * as THREE from 'three';
const C = THREE.ShaderChunk;
C.fog_pars_vertex = '#ifdef USE_FOG\nvarying vec3 vFogV;\n#endif';
C.fog_vertex = '#ifdef USE_FOG\nvFogV=mvPosition.xyz;\n#endif';
C.fog_pars_fragment = '#ifdef USE_FOG\nuniform vec3 fogColor;varying vec3 vFogV;uniform float fogDensity;\n#endif';
C.fog_fragment = `#ifdef USE_FOG
  { float fD=length(vFogV); vec3 fW=vFogV*mat3(viewMatrix); float k=.0065, q=clamp(k*fW.y,-4.,8.);
    float fh=exp(-k*clamp(cameraPosition.y-4.,0.,260.))*(abs(q)<.001?1.:(1.-exp(-q))/q), o=fogDensity*fD*mix(1.,fh,.8);
    float ff=1.-exp(-o*o-o*.16); vec3 fc=fogColor;
    #if defined(STANDARD) && NUM_DIR_LIGHTS>0
      float fs=max(dot(vFogV/fD,directionalLights[0].direction),0.); fc+=directionalLights[0].color*(pow(fs,5.)*.055+pow(fs,28.)*.09);
    #endif
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fc,ff); }
#endif`;
