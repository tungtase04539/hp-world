// Shared analytic rain normal: 0.25 m cell, one ring / 0.6 s, radius <=0.12 m.
// No target, texture, pass, clock or animation allocations.
export const RIPPLES_GLSL = /* glsl */`
vec2 xb6RippleNormal(vec2 worldXZ,float time,float rain,float density) {
  vec2 cell=floor(worldXZ/0.25), q=fract(worldXZ/0.25)*0.25-0.125;
  float seed=fract(sin(dot(cell,vec2(127.1,311.7)))*43758.5453);
  float enabled=step(seed,density);
  float age=fract(time/0.6+seed),radius=age*0.12;
  float d=length(q),delta=d-radius;
  float ring=sin(delta*700.0)*exp(-abs(delta)*240.0)*(1.0-age);
  return q/max(d,0.002)*ring*0.045*rain*enabled;
}`;
export const rippleDensity=profile=>['T3','T2'].includes(profile)?1:profile==='T2M'?.5:0;
