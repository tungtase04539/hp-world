// Runs only in the capture page. Positions are in the live city's coordinate system.
import * as T from 'three';
import {setGlbLighting} from '/js/assets.js';
import {filmPower,gridEvidence} from './film_grid.mjs';

const h=window.__hp, world=h.world, n=8;
const locations=Array.from({length:n},()=>new T.Vector4(1e6,1e6,1e6,1));
const colours=Array.from({length:n},()=>new T.Vector4(1,1,1,0));
const publicNight={value:1}, level={value:1}, groups=[1,1,1];
const pools=[], parks=[], publicLights=[], patched=new WeakSet();
const matrix=new T.Matrix4(), scale=new T.Vector3(), white=new T.Color(1,1,1);
let installed=false, edits=[], lastPools=[];
const definitions=`
uniform vec4 filmHeads[8], filmColours[8];
uniform float filmL;
vec4 filmLamp(vec3 p, out vec4 tint) {
  float k=filmL;
  tint=vec4(1.,1.,1.,0.);
  for(int i=0;i<8;i++) {
    if(distance(p,filmHeads[i].xyz)<2.45) {k=filmHeads[i].w;tint=filmColours[i];break;}
  }
  return vec4(k);
}`;
function attachUniforms(shader) {
  Object.assign(shader.uniforms,{filmHeads:{value:locations},filmColours:{value:colours},filmL:level});
}
function patchHead(mat) {
  if(patched.has(mat))return;
  patched.add(mat);
  const prior=mat.onBeforeCompile, key=mat.customProgramCacheKey();
  mat.customProgramCacheKey=()=>key+'-ep2-lamp-v1';
  mat.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer);attachUniforms(shader);
    shader.vertexShader='varying vec3 filmPos;\n'+shader.vertexShader.replace('#include <project_vertex>',`
      #include <project_vertex>
      vec4 fp=vec4(transformed,1.);
      #ifdef USE_INSTANCING
        fp=instanceMatrix*fp;
      #endif
      filmPos=(modelMatrix*fp).xyz;`);
    shader.fragmentShader=definitions+'\nvarying vec3 filmPos;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      vec4 tint; float k=filmLamp(filmPos,tint).x;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,tint.rgb*max(max(totalEmissiveRadiance.r,totalEmissiveRadiance.g),totalEmissiveRadiance.b),tint.a)*k;
      diffuseColor.rgb *= mix(.17,1.,k);`);
  };
  mat.needsUpdate=true;
}
function patchHalo(mesh) {
  const mat=mesh.material;
  attachUniforms(mat);mat.uniforms.uNight={value:1};
  mat.vertexShader=definitions+'\n'+mat.vertexShader.replace('gl_PointSize =',`
    vec4 tint; float kFilm=filmLamp((modelMatrix*vec4(position,1.)).xyz,tint).x;
    vBulb.rgb=mix(vBulb.rgb,tint.rgb,tint.a);vBulb.a*=kFilm;
    gl_PointSize =`);
  mat.needsUpdate=true;
}
function restorePools(){
  for(const {mesh,i,m,color} of edits){mesh.setMatrixAt(i,m);mesh.setColorAt(i,color);mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;}
  edits=[];
}
function drawPools(){
  lastPools=[];
  for(const mesh of pools){
    const possible=filmPower.L>0||filmPower.lamps.some(p=>(p.pool??p.k)>0);
    mesh.visible=possible&&mesh.count>0;
    if(!mesh.visible)continue;
    // The prop culler packs a different instance order as the camera moves.
    // Match the centres AFTER its scene hook, never a saved GPU instance index.
    for(let i=0;i<mesh.count;i++){
      mesh.getMatrixAt(i,matrix);
      const e=matrix.elements, p=filmPower.lamps.find(a=>Math.hypot(a.x-e[12],a.z-e[14])<2.45);
      const k=p?.pool??p?.k??filmPower.L;
      if(p)lastPools.push({id:p.id,x:e[12],z:e[14],k,mesh:mesh.name});
      if(k===1&&!p?.color)continue;
      const color=new T.Color();mesh.getColorAt(i,color);
      edits.push({mesh,i,m:matrix.clone(),color});
      matrix.scale(scale.setScalar(Math.sqrt(k)));mesh.setMatrixAt(i,matrix);
      const tint=p?.color?new T.Color(...p.color):color.clone();
      mesh.setColorAt(i,tint.multiplyScalar(k));
    }
    mesh.instanceMatrix.needsUpdate=true;mesh.instanceColor.needsUpdate=true;
  }
}
export function install() {
  if(installed)return;installed=true;
  if(!gridEvidence)throw Error('Live light grid adapter did not attach');
  world.sharedMats.lampGlow.userData.filmLight=true;
  patchHead(world.sharedMats.lampGlow);
  h.scene.traverse(o=>{
    if(/^props_lamp_glow/.test(o.name))patchHead(o.material);
    if(o.name==='night_place_bulbs')patchHalo(o);
    if(/^(props_lamp_pools|night_lamp_pools|night_parks_wash_\d+)$/.test(o.name)){
      pools.push(o);
      if(!o.instanceColor)for(let i=0;i<o.instanceMatrix.count;i++)o.setColorAt(i,white);
      o.material.needsUpdate=true;
    }
    if(/^night_parks_/.test(o.name)&&!o.name.includes('wash'))parks.push(o);
    if(o.isPointLight||o.isSpotLight){if(o.parent?.name==='lechan_lights')publicLights.push(o);}
  });
  const original=h.scene.onBeforeRender;
  h.scene.onBeforeRender=function(...args){
    restorePools();original.call(this,...args);drawPools();
  };
  refreshMaterials();
  h.hooks.on('frame',afterNight);
}
export function refreshMaterials(){
  h.scene.traverse(o=>{for(const mat of [o.material].flat()){
    const u=mat?.userData?.placeGlow;
    if(u&&u.uPlaceNight!==publicNight){u.uPlaceNight=publicNight;mat.needsUpdate=true;}
  }});
}
export function power({L=1,W=1,waves=[W,W,W],lamps=[],distantTraffic=null}={}){
  if(lamps.length>n)throw Error('Exceeded eight individually addressed lamps');
  Object.assign(filmPower,{L,W,lamps,distantTraffic});level.value=L;
  for(let i=0;i<3;i++)groups[i]=waves[i];
  for(let i=0;i<n;i++){
    const p=lamps[i];locations[i].set(p?.x??1e6,p?.y??1e6,p?.z??1e6,p?.k??1);
    const c=p?.color;colours[i].set(c?.[0]??1,c?.[1]??1,c?.[2]??1,c?1:0);
  }
}
function afterNight(){
  const night=h.dayNight.night,{L,W,lamps}=filmPower,any=L>0||lamps.some(p=>p.k>0);
  publicNight.value=night*L;
  world.sharedMats.window.emissiveIntensity=night*1.1*groups[0];
  world.facadeMats?.forEach((m,i)=>{m.emissiveIntensity=night*.95*groups[1+i%2];});
  world.signMats?.forEach(m=>{m.emissiveIntensity=night*h.dayNight.LIGHT.signGlow*W;});
  const halo=world.placeNight?.lights?.mesh;
  if(halo){halo.visible=any;halo.material.uniforms.uNight.value=night;}
  for(const obj of parks)if(!L)obj.visible=false;
  for(const obj of publicLights)obj.intensity*=L;
  if(world.lighthouseLamp)world.lighthouseLamp.emissiveIntensity*=L;
  if(world.lighthouseBeam)world.lighthouseBeam.mat.opacity*=L;
  setGlbLighting(night*L);
}
export function measure(targets){
  const list=gridEvidence.lights();
  return {L:filmPower.L,W:filmPower.W,window:world.sharedMats.window.emissiveIntensity,
    facade:world.facadeMats?.slice(0,4).map(m=>m.emissiveIntensity),place:publicNight.value,
    pools:lastPools, grid:targets.map(p=>{const l=list.find(l=>Math.hypot(l.x-p.x,l.z-p.z)<1.5);
      return {id:p.id,source:l?.source,intensity:l?.intensity,road:gridEvidence.sample(p.x,2.3,p.z)};})};
}
