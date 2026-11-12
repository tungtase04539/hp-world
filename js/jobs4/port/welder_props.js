// Original procedural D5 workshop. Own resources only; XB3 materials are injected.
import * as THREE from 'three';
import {mergeGeometries}from 'three/addons/utils/BufferGeometryUtils.js';
import {createPortProps}from './props.js';
import {PORT_DESIGN}from '../../shared/v2/jobs/port/design.js';
import {freezeData}from '../../shared/v2/econ.js';
import {weldPoint}from '../../shared/v2/jobs/port/weld_physics.js';
export const PORT_CONSUMER_MATERIAL_VERSION = 1;
export const createWelderProps=Object.freeze(({profile='T1',design=PORT_DESIGN,materialFactory,materialPort,task,reducedMotion=false}={})=>{
 if(!design.budgets.classes.profiles.includes(profile))throw TypeError('invalid_profile');
 const thenable=value=>value!=null&&typeof value.then==='function';
 if(materialPort!=null&&(thenable(materialPort)||materialPort.version!==1||typeof materialPort.bind!=='function'||typeof materialPort.dispose!=='function'))throw TypeError('invalid_material_port');
 if(materialPort!=null&&materialFactory!=null)throw TypeError('exclusive_material_ports');
 if(materialPort!=null&&'profile'in materialPort&&materialPort.profile!==profile)throw TypeError('material_port_profile');
 const routes=new WeakMap(),commonPort=materialPort==null?undefined:{version:1,dispose:materialPort.dispose,bind(mesh,descriptor){
  const binding=materialPort.bind(mesh,descriptor);routes.set(mesh,{name:descriptor.id,binding});return binding;
 }};
 const root=new THREE.Group();root.name='welder-workshop';
 const ownG=new Set(),ownM=new Set(),batches=new Map(),colours=design.props.colours;
 const rig=design.props.props.weld_rig,low=['T0','T1'].includes(profile),segments=profile==='T0'?4:low?6:8;
 const lightUniforms={hpWeldNight:{value:0},hpWeldArc:{value:0},hpWeldTip:{value:new THREE.Vector3()}};
 let disposed=false;
 let common,normalMap=null,glowMap;
 const dispose=()=>{
  if(disposed)return;disposed=true;
  const errors=[],attempt=fn=>{try{fn();}catch(error){errors.push(error);}};
  attempt(()=>root.removeFromParent());attempt(()=>root.clear());attempt(()=>common?.dispose());
  for(const g of ownG)attempt(()=>g.dispose());attempt(()=>normalMap?.dispose());attempt(()=>glowMap?.dispose());for(const m of ownM)attempt(()=>m.dispose());
  ownG.clear();ownM.clear();batches.clear();
  if(errors.length)throw new AggregateError(errors,'welder_dispose_cleanup');
 };
 const drop=g=>{ownG.delete(g);g.dispose();};
 try{
 common=createPortProps({profile,design,materialFactory,materialPort:commonPort});root.add(common.root);
 function keep(g){ownG.add(g);return g;}
 function colourGeometry(g,colour,trim){const c=new THREE.Color(colour),edge=trim?new THREE.Color('#c9bda5'):c,a=new Float32Array(g.attributes.position.count*3),normal=g.attributes.normal;
  for(let i=0;i<a.length;i+=3){const j=i/3,bevel=trim&&[normal.getX(j),normal.getY(j),normal.getZ(j)].filter(v=>Math.abs(v)>.1).length>1,tint=bevel?edge:c;a[i]=tint.r;a[i+1]=tint.g;a[i+2]=tint.b;}
  g.setAttribute('color',new THREE.BufferAttribute(a,3));return g;}
 function add(g,position,colour,curtain=false,rotation,trim=false,work=false,roof=false){
  if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat;}
  keep(g);
  if(rotation)g.rotateZ(rotation);g.translate(...position);colourGeometry(g,colours[colour]??colour,trim);
  const mask=new Float32Array(g.attributes.position.count);if(work)mask.fill(1);g.setAttribute('weldWork',new THREE.BufferAttribute(mask,1));
  const plate=new Float32Array(g.attributes.position.count);if(colour==='wr.plate')plate.fill(1);g.setAttribute('weldPlate',new THREE.BufferAttribute(plate,1));
  const underside=new Float32Array(g.attributes.position.count);if(roof)for(let i=0;i<underside.length;i++)underside[i]=g.attributes.normal.getY(i)<-.99?1:0;
  g.setAttribute('weldRoof',new THREE.BufferAttribute(underside,1));
  const key=curtain&&!low?'curtain':'rig';if(!batches.has(key))batches.set(key,[]);batches.get(key).push(g);
 }
 const box=(size,p,c='wr.plate',curtain=false,work=false,roof=false)=>add(new THREE.BoxGeometry(...size),p,c,curtain,undefined,false,work,roof);
 // One bevel segment keeps the silhouette soft without another material/draw.
 const bevelBox=(size,p,c='wr.plate',radius=.012,work=false)=>{
  const r=Math.min(radius,...size.map(v=>v/4)),x=size[0]/2-r,y=size[1]/2-r,shape=new THREE.Shape();
  shape.moveTo(-x,-y);shape.lineTo(x,-y);shape.lineTo(x,y);shape.lineTo(-x,y);shape.closePath();
  const g=new THREE.ExtrudeGeometry(shape,{depth:size[2]-2*r,steps:1,bevelEnabled:true,bevelSegments:1,bevelSize:r,bevelThickness:r,curveSegments:1});
  g.translate(0,0,-size[2]/2+r);add(g,p,c,false,undefined,true,work);
 };
 const cyl=(r,height,p,c='wr.cyl_grey')=>add(new THREE.CylinderGeometry(r,r,height,segments),p,c);
 common.quay({lengthM:4,widthM:3,withFenders:false});
 bevelBox([1.5,.05,1.8],[0,.825,.35],'wr.plate',.012,true);for(const x of[-.65,.65])for(const z of[-.4,1.1])box([.05,.8,.05],[x,.4,z]);
 box([1.48,.012,.018],[0,.829,1.241],'wr.cyl_grey');box([1.48,.012,.018],[0,.829,-.541],'wr.cyl_grey');
 bevelBox([.6,.5,.35],[-1.1,.4,.3],'wr.machine');bevelBox([.7,.04,.45],[-1.1,.12,.3],'wr.machine');
 box([.51,.25,.012],[-1.1,.44,.477],'wr.cable_black');
 for(const x of[-1.24,-1.06]){const dial=new THREE.CylinderGeometry(.038,.038,.012,segments);dial.rotateX(Math.PI/2);add(dial,[x,.44,.49],'wr.cyl_grey');box([.005,.028,.006],[x,.45,.499],'wr.cable_black');}
 box([.022,.022,.012],[-.94,.5,.49],'#93e8c8');
 for(const x of[-1.35,-.85])cyl(.09,.05,[x,.1,.3],'wr.cable_black');
 cyl(.115,1.4,[-1.1,.7,.75]);box([.6,.04,.04],[-1.1,1,.5]);
 bevelBox([1.5,.012,1],[0,.856,0],'wr.plate',.003,true);bevelBox([1.5,.012,1],[0,1.906,0],'wr.plate',.003,true);
 // Support the underside near the rear, leaving an 8 cm coupon overhang.
 // The existing crossbar remains visible in the narrow portrait overview.
 for(const x of[-.85,.85])box([.06,1.9,.06],[x,.95,-.42],'wr.cyl_grey');box([1.8,.06,.06],[0,1.87,-.42],'wr.cyl_grey');
 const pipe=new THREE.CylinderGeometry(.15,.15,1.2,profile==='T0'?8:low?12:16,1,true);pipe.rotateZ(Math.PI/2);add(pipe,[.1,1.05,.9],'wr.plate',false,undefined,false,true);
 for(const x of[-.4,.6]){box([.5,.025,.4],[x,.875,.9],'wr.cyl_grey',false,true);box([.05,.05,.1],[x,.9,.9],'wr.cyl_grey',false,true);}
 for(const [x,z,rot]of[[0,-1.2,0],[-1.7,0,Math.PI/2],[1.7,0,Math.PI/2]]){
  const screen=new THREE.BoxGeometry(1.8,1.9,.015);screen.rotateY(rot);add(screen,[x,.95,z],'wr.screen_red',true);
 }
 box([.3,.07,.07],[.35,.94,.2],'wr.cable_black');box([.1,.04,.08],[.65,.91,.25],'wr.cable_black');
 if(!low)for(const x of[-.66,.66])for(const z of[-.33,.33]){box([.09,.025,.09],[x,.89,z],'wr.cyl_grey');cyl(.012,.09,[x,.92,z],'wr.cable_black');}
 bevelBox([.3,.12,.1],[-.5,.93,.2],'wr.machine');box([.3,.03,.03],[-.5,.95,.15],'wr.cyl_grey');
 box([3.5,.07,2.5],[0,2.25,0],'wr.machine',false,false,true);box([1.2,.03,.03],[0,2.16,-.3],'wr.arc');
 if(profile!=='T0')for(const z of[.2,.3]){
  const points=Array.from({length:9},(_,i)=>new THREE.Vector3(-1.1+i*.18,.08+.7*(i/8)**2,z));
  const g=new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),8,.008,low?3:4,false);add(g,[0,0,0],z===.2?'wr.cable_red':'wr.cable_black');
 }
 for(const [kind,list]of batches){
  const g=keep(mergeGeometries(list));for(const part of list)drop(part);
  const id=kind==='curtain'?'fabric.tarp_plastic':'metal.steel_painted',token=design.materials[id];
  const offered=materialFactory?.({id,profile,token,vertexColors:true,map:null});
  if(materialFactory&&!offered?.material?.isMaterial)throw TypeError('invalid_material_factory');
  let m=offered?.material??new THREE.MeshStandardMaterial({vertexColors:true,roughness:(token.roughness[0]+token.roughness[1])/2,metalness:token.metalness,side:THREE.FrontSide,transparent:kind==='curtain',opacity:kind==='curtain'?.55:1});
  if(!offered||offered.owned===true)ownM.add(m);
  if(kind==='rig'){
   // Vertex masks keep warm work fill and a dim cool roof underside in the
   // existing batch. Clone borrowed XB3 materials before adding local uniforms.
   const source=m,compile=source.onBeforeCompile,cacheKey=source.customProgramCacheKey();
   if(offered&&offered.owned!==true){m=source.clone();ownM.add(m);m.userData={...source.userData};m.onBeforeRender=source.onBeforeRender;}
   m.onBeforeCompile=(shader,renderer)=>{
    compile.call(m,shader,renderer);Object.assign(shader.uniforms,lightUniforms);
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float weldWork;\nattribute float weldRoof;\nattribute float weldPlate;\nvarying float vWeldWork;\nvarying float vWeldRoof;\nvarying float vWeldPlate;\nvarying vec3 vWeldPosition;')
     .replace('#include <begin_vertex>','#include <begin_vertex>\nvWeldWork = weldWork;\nvWeldRoof = weldRoof;\nvWeldPlate = weldPlate;\nvWeldPosition = position;');
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
uniform float hpWeldNight;
uniform float hpWeldArc;
uniform vec3 hpWeldTip;
varying float vWeldWork;
varying float vWeldRoof;
varying float vWeldPlate;
varying vec3 vWeldPosition;
// Original mill grain and short scratches in metres; no map or extra batch.
float weldHash(vec2 p) { p = mod(p, 289.0); return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float weldGrain(vec2 p) {
 vec2 cell = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
 return mix(mix(weldHash(cell), weldHash(cell + vec2(1.0, 0.0)), f.x),
  mix(weldHash(cell + vec2(0.0, 1.0)), weldHash(cell + vec2(1.0)), f.x), f.y);
}`)
     .replace('#include <color_fragment>',`#include <color_fragment>
vec2 steelUv = vWeldPosition.xz;
float mill = weldGrain(steelUv * vec2(8.0, 72.0));
float mottling = weldGrain(steelUv * 17.0);
vec2 scratchUv = steelUv * vec2(5.0, 95.0);
vec2 scratchCell = floor(scratchUv), scratchAt = fract(scratchUv);
float scratchSeed = weldHash(scratchCell);
float scratchAA = max(fwidth(scratchUv.y), 0.015);
float scratch = (1.0 - smoothstep(0.035, 0.035 + scratchAA, abs(scratchAt.y - 0.5)))
 * smoothstep(0.06, 0.16, scratchAt.x) * (1.0 - smoothstep(0.5, 0.92, scratchAt.x)) * step(0.9, scratchSeed);
float steelFinish = mix(1.0, 0.80 + 0.10 * mill + 0.12 * mottling + 0.12 * scratch, vWeldPlate);
diffuseColor.rgb *= steelFinish;`)
     .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\nfloat weldPool = 1.0 - smoothstep(0.03, 0.3, distance(vWeldPosition, hpWeldTip));\ntotalEmissiveRadiance += vWeldWork * steelFinish * vec3(1.0, 0.65, 0.32) * (0.2 * hpWeldNight + weldPool * hpWeldArc * (0.06 + 0.22 * hpWeldNight));\ntotalEmissiveRadiance += vWeldRoof * hpWeldNight * vec3(0.003, 0.006, 0.006);');
   };
   m.customProgramCacheKey=()=>cacheKey+':welder-worklight-steel-v3';
  }
  const mesh=new THREE.Mesh(g,m);mesh.name=kind;root.add(mesh);
 }
 const maxLength=Math.max(0,...(task?.seams??[]).map(s=>s.lengthCm))/100;
 const spacing=profile==='T0'?.1:profile==='T1'?.01:.005; // D5 5mm ribbon; lower profiles cut detail to the prop ceiling.
 const count=Math.ceil(maxLength/spacing),positions=new Float32Array(count*18),cs=new Float32Array(count*18);
 const beadG=keep(new THREE.BufferGeometry());beadG.setAttribute('position',new THREE.BufferAttribute(positions,3));beadG.setAttribute('color',new THREE.BufferAttribute(cs,3));
 if(!low){const pixels=new Uint8Array(64*64*4);for(let y=0;y<64;y++)for(let x=0;x<64;x++){const i=(y*64+x)*4;pixels[i]=128;pixels[i+1]=128+Math.round(30*Math.sin(y/64*Math.PI*8));pixels[i+2]=250;pixels[i+3]=255;}
  normalMap=new THREE.DataTexture(pixels,64,64);normalMap.needsUpdate=true;
 }
 const normals=new Float32Array(count*18);for(let i=1;i<normals.length;i+=3)normals[i]=1;beadG.setAttribute('normal',new THREE.BufferAttribute(normals,3));
 const beadM=new THREE.MeshStandardMaterial({vertexColors:true,side:THREE.DoubleSide,normalMap,roughness:.65,metalness:.4});ownM.add(beadM);
 const bead=new THREE.Mesh(beadG,beadM);bead.name='cooling-bead';bead.frustumCulled=false;root.add(bead);
 const maxParticles=profile==='T0'?0:Math.ceil(rig.sparks.perSec[profile]*rig.sparks.lifeS[1]);
 let sparks,particleG;
 if(maxParticles){particleG=keep(new THREE.BufferGeometry());particleG.setAttribute('position',new THREE.BufferAttribute(new Float32Array(maxParticles*3),3));
  const coloursArray=new Float32Array(maxParticles*3),hot=new THREE.Color(colours['wr.bead_hot']);for(let i=0;i<maxParticles;i++)coloursArray.set([hot.r,hot.g,hot.b],i*3);
  coloursArray.set(new THREE.Color('#93e8c8').toArray(),0);coloursArray.set(new THREE.Color(colours['wr.arc']).toArray(),3);particleG.setAttribute('color',new THREE.BufferAttribute(coloursArray,3));
  const pixels=new Uint8Array(16*16*4);for(let y=0;y<16;y++)for(let x=0;x<16;x++){const i=(y*16+x)*4,alpha=Math.max(0,1-Math.hypot((x-7.5)/7.5,(y-7.5)/7.5));pixels.set([255,255,255,Math.round(255*alpha*alpha)],i);}
  glowMap=new THREE.DataTexture(pixels,16,16);glowMap.needsUpdate=true;
  // Two points share the spark allocation: the power LED and the arc core.
  const m=new THREE.PointsMaterial({vertexColors:true,map:glowMap,size:.028,transparent:true,opacity:.95,depthWrite:false,toneMapped:false});ownM.add(m);sparks=new THREE.Points(particleG,m);sparks.name='weld-sparks';sparks.frustumCulled=false;root.add(sparks);}
 let lamp;if(!low){lamp=new THREE.PointLight(colours['wr.arc'],0,3);lamp.name='job-arc-only';root.add(lamp);}
 const hot=new THREE.Color(colours['wr.bead_hot']),cool=new THREE.Color(colours['wr.bead_cool']);
 const lab=c=>{const l=Math.cbrt(.41222147*c.r+.53633254*c.g+.05144599*c.b),m=Math.cbrt(.2119035*c.r+.68069955*c.g+.10739696*c.b),s=Math.cbrt(.08830246*c.r+.28171884*c.g+.6299787*c.b);return [.21045426*l+.79361779*m-.00407205*s,1.9779985*l-2.42859221*m+.45059371*s,.02590404*l+.78277177*m-.80867577*s];};
 const labHot=lab(hot),labCool=lab(cool);
 const fromLab=v=>{const l=(v[0]+.39633778*v[1]+.21580376*v[2])**3,m=(v[0]-.10556135*v[1]-.06385417*v[2])**3,s=(v[0]-.08948418*v[1]-1.29148555*v[2])**3;return new THREE.Color().setRGB(Math.max(0,4.07674166*l-3.30771159*m+.23096993*s),Math.max(0,-1.268438*l+2.6097574*m-.3413194*s),Math.max(0,-.00419609*l-.70341861*m+1.7076147*s));};
 const update=(state,{arc=state?.arc,reduced=reducedMotion,gameHour=task?.source?.gameHour??12}={})=>{
  if(disposed||!state)return;
  const hour=((gameHour%24)+24)%24,night=hour>=18||hour<6;
  lightUniforms.hpWeldNight.value=night?1:0;lightUniforms.hpWeldArc.value=arc?1:0;
  beadM.emissive.set(colours['wr.bead_hot']);beadM.emissiveIntensity=night?.06:0;
  const index=Math.min(state.seamIndex,task.seams.length-1),seam=task.seams[index],r=state.seams[index];let n=0;
  if(seam&&r)for(let j=0;j<count;j++){
   const cm=j*spacing*100;if(cm>=seam.lengthCm)break;
   const seg=r.segments[Math.floor(cm/10)];if(!seg?.ranges.some(([a,b])=>cm>=a-1e-6&&cm<b))continue;
   const a=weldPoint(task,index,cm,seg.offsetMm/10,state.rotationRad),b=weldPoint(task,index,Math.min(seam.lengthCm,cm+spacing*100),seg.offsetMm/10,state.rotationRad);
   const age=Math.max(0,Math.min(1,(state.atMs-(seg.lastWeldAtMs??0))/6000)),colour=fromLab(labHot.map((v,k)=>v+(labCool[k]-v)*age));
   const edge=(p,cm,side)=>{
    if(seam.kind==='pipe'){const angle=cm/seam.radiusCm+state.rotationRad;return [p.x+side*.005,p.y+Math.cos(angle)*.001,p.z+Math.sin(angle)*.001];}
    return [p.x,p.y+(seam.kind==='overhead'?-.001:.001),p.z+side*.005];
   };
   const al=edge(a,cm,-1),ar=edge(a,cm,1),bl=edge(b,Math.min(seam.lengthCm,cm+spacing*100),-1),br=edge(b,Math.min(seam.lengthCm,cm+spacing*100),1);
   const verts=[al,bl,ar,ar,bl,br];
   for(const v of verts){positions.set(v,n*3);cs.set([colour.r,colour.g,colour.b],n*3);n++;}
  }
  beadG.setDrawRange(0,n);beadG.attributes.position.needsUpdate=beadG.attributes.color.needsUpdate=true;
  const tip=seam?weldPoint(task,index,state.torch.x,state.torch.y,state.rotationRad):{x:0,y:1,z:0};
  lightUniforms.hpWeldTip.value.set(tip.x,tip.y,tip.z);
  if(lamp){
   const ny=seam?.kind==='overhead'?-1:seam?.kind==='pipe'?(tip.y-1.05)/.15:1,nz=seam?.kind==='pipe'?(tip.z-.9)/.15:0;
   lamp.position.set(tip.x,tip.y+ny*.06,tip.z+nz*.06);lamp.color.set(colours[night?'wr.bead_hot':'wr.arc']);lamp.distance=night?1.2:3;lamp.intensity=arc?(night?.6:1):0;
  }
  if(sparks){const a=particleG.attributes.position.array,limit=arc?Math.min(maxParticles,reduced?8:maxParticles):1;
   a.set([-.94,.5,.503,tip.x,tip.y,tip.z],0);
   for(let i=2;i<limit;i++){const life=rig.sparks.lifeS[0]+(i%6)/5*(rig.sparks.lifeS[1]-rig.sparks.lifeS[0]),t=((state.atMs/1000+i*.017)%life),angle=i*2.399963;
    a[i*3]=tip.x+Math.cos(angle)*t*.3;a[i*3+2]=tip.z+Math.sin(angle)*t*.3;
    const y=tip.y+t*.5-9.81*t*t/2;a[i*3+1]=!low&&y<0?-y*.2:Math.max(0,y);
   }
   particleG.setDrawRange(0,limit);particleG.attributes.position.needsUpdate=true;
  }
 };
 function stats(){
  let calls=0,tris=0;root.traverse(o=>{if(o.isMesh){calls++;tris+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}else if(o.isPoints)calls++;});
  const c=common.stats(),unsupported=new Set();let surfaces=0;
  root.traverse(mesh=>{if(!mesh.isMesh&&!mesh.isLine&&!mesh.isPoints)return;const binding=routes.get(mesh);if(binding?.binding.route==='converted')return;
   unsupported.add(binding?.name??(mesh.name||mesh.parent?.name||mesh.type));if(!binding)surfaces++;});
  const materialCoverage={version:PORT_CONSUMER_MATERIAL_VERSION,bindings:c.bindings??0,converted:c.routes?.converted??0,
   local:{bindings:c.routes?.local??0,surfaces,routes:[...unsupported]},unsupported:[...unsupported]};
  return freezeData({profile,calls,tris,texMiB:((normalMap?64*64*4:0)+(glowMap?16*16*4:0))/1048576,particles:maxParticles,lights:lamp?1:0,
   rigCalls:calls-c.calls,rigTris:tris-c.tris,common:c,g:null,disposed,materialCoverage});
 }
 const budget=stats(),cap=design.budgets.classes.outdoor;
 if(budget.rigCalls>rig.calls||budget.rigTris>rig.tris[profile]||Object.keys(cap).some(k=>budget[k]>cap[k][profile])){dispose();throw RangeError('welder_scene_budget:'+JSON.stringify(budget));}
 return Object.freeze({root,update:Object.freeze(update),stats:Object.freeze(stats),dispose:Object.freeze(dispose)});
 }catch(error){try{dispose();}catch(cleanup){throw new AggregateError([error,cleanup],'welder_build_cleanup');}throw error;}
});
