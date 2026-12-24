// Flame shape shared by world fires and the hand torch. u: 0..1 coords, s: random seed
import { GLSL_NOISE } from './materials.js';
export const GLSL_FLAME = `${GLSL_NOISE}
vec4 flame(vec2 q,float s,float t){vec2 u=vec2(q.x*2.-1.,q.y);float n=vn3(vec3(u.x*2.2+s*9.,u.y*3.-t*2.4,t*.7+s*5.))*.65+vn3(vec3(u.x*5.,u.y*6.-t*4.,s*7.))*.35;
 float w=mix(.6,.04,pow(u.y,.75))*(.6+n*.9);float f=smoothstep(w,w*.25,abs(u.x+(n-.5)*.5*u.y))*smoothstep(0.,.12,u.y)*smoothstep(1.,.45,u.y+(n-.5)*.5);
 vec3 c=mix(vec3(1.,.22,.03),vec3(1.,.66,.2),smoothstep(.25,.95,f*(1.15-u.y*.7)));return vec4(c*f*1.15,f);}`;
