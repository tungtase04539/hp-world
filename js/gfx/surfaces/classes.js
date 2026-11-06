import { SURFACE_DATA } from './surface_data.js';
const wetIds={asphalt_new:'asphalt_new',asphalt_old:'asphalt_old_patched',concrete_yard:'concrete_bare',paver_concrete:'paver_cement',paver_terracotta:'paver_terracotta',stone_paving:'terrazzo_washed_stone',kerb_granite:'stone_kerb_embankment',embankment_stone:'stone_kerb_embankment',soil:'soil_bare',grass:'grass',gravel:'gravel'};
const xd5Ids={asphalt_new:'asphalt',asphalt_old:'asphalt',concrete_yard:'concrete',paver_concrete:'paver',paver_terracotta:'paver',stone_paving:'stone',kerb_granite:'kerb',embankment_stone:'stone',soil:'soil',grass:'grass',gravel:'gravel'};
export const SURFACE_CLASSES=Object.freeze(Object.fromEntries(SURFACE_DATA.materials.filter(m=>m.id.startsWith('ground.')).map(token=>{
 const key=token.id.slice(7);return [token.id,Object.freeze({token,wet:SURFACE_DATA.wet.find(w=>w.id===wetIds[key]),xd5:SURFACE_DATA.ground['ground.'+xd5Ids[key]]})];})));
export const CLASS_IDS=Object.freeze(Object.keys(SURFACE_CLASSES));
export const ROAD_CLASSES=Object.freeze(['ground.asphalt_new','ground.concrete_yard','ground.paver_concrete','ground.paver_concrete','ground.paver_terracotta','ground.paver_concrete','ground.kerb_granite',null,null,'ground.embankment_stone']);
export const LAND_CLASSES=Object.freeze(['ground.soil','ground.concrete_yard','ground.concrete_yard','ground.stone_paving','ground.stone_paving','ground.paver_concrete','ground.asphalt_old','ground.soil','ground.grass','ground.soil','ground.grass','ground.concrete_yard','ground.paver_terracotta','ground.stone_paving','ground.paver_concrete','ground.concrete_yard']);
export const roadClass=(layer,age=.5)=>layer===0&&age>=.42?'ground.asphalt_old':ROAD_CLASSES[layer];
export function clampAlbedo(rgb,entry) {
 const {dark,light}=entry.token.albedo_lum_linear,y=rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722,target=Math.max(dark,Math.min(light,y));
 return y<1e-9?[target,target,target]:rgb.map(x=>x*target/y);
}
export const lowPoint=d=>1-.7*Math.min(1,Math.max(0,(d-.6)/2.4));
export function classUniforms(THREE) {
 return {uSurfaceAlbedo:{value:CLASS_IDS.map(id=>{const c=SURFACE_CLASSES[id],l=c.token.albedo_lum_linear;return new THREE.Vector4(l.dark,l.typ,l.light,(c.token.roughness[0]+c.token.roughness[1])/2);})},
 uSurfaceWet:{value:CLASS_IDS.map(id=>{const w=SURFACE_CLASSES[id].wet;return new THREE.Vector4(w.albedoWetMul,w.satWetMul,w.roughWet,+w.puddles);})}};
}
export const SURFACE_GLSL=`
uniform vec4 uSurfaceAlbedo[11],uSurfaceWet[11];
uniform float uSurfaceWetness,uSurfaceFill,uSurfaceRain,uSurfaceTime;
float xb6Luma(vec3 c){return dot(c,vec3(0.2126,0.7152,0.0722));}
vec3 xb6Albedo(vec3 c,int cls){if(cls<0)return c;float y=xb6Luma(c);float goal=clamp(y,uSurfaceAlbedo[cls].x,uSurfaceAlbedo[cls].z);return y<0.00001?vec3(goal):c*goal/y;}
vec3 xb6Wet(vec3 c,int cls,float w){vec4 t=uSurfaceWet[cls];c=mix(vec3(xb6Luma(c)),c,mix(1.0,t.y,w));return c*mix(1.0,t.x,w);}
float xb6LowPoint(float d){return 1.0-0.7*clamp((d-0.6)/2.4,0.0,1.0);}
float xb6PuddleMask(vec2 p,vec2 edges){vec2 q=p/3.0;vec2 i=floor(q),f=fract(q);f=f*f*(3.0-2.0*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.0,vec2(127.1,311.7))))*43758.5453);return smoothstep(edges.x,edges.y,mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y));}
float xb6PuddleMask(vec2 p){return xb6PuddleMask(p,vec2(0.54,0.78));}
`;
