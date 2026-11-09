import * as THREE from 'three';
import {buildStreetVisuals} from '../../../js/gfx/street/render.js';
import {dressingCosts} from '../../../js/gfx/street/cull.js';
import {STREET_KIT,STREET_SIGN_SYSTEM} from '../../../js/gfx/street/street_data.js';
import {warmAll,listWarm} from '../../../js/gfx/warmup.js';
import {sharedMaterialLibrary} from '../../../js/gfx/materials/shared.js';
import {createTokens,poolPlan} from '../../../js/gfx/materials/tokens.js';

const renderer=new THREE.WebGLRenderer({antialias:false,alpha:false});renderer.setSize(640,360);renderer.setPixelRatio(1);
renderer.setClearColor(0xaeb7ba);document.body.append(renderer.domElement);
renderer.debug.checkShaderErrors=true;
const errors=[];renderer.debug.onShaderError=(gl,program,vertex,fragment)=>errors.push({program:gl.getProgramInfoLog(program),vertex:gl.getShaderInfoLog(vertex),fragment:gl.getShaderInfoLog(fragment)});
const [catalog,residency,manifest]=await Promise.all(['materials','material_residency','textures'].map(async name=>{const response=await fetch('/content/gfx/'+name+'.json');if(!response.ok)throw Error(name);return response.json();}));
const profiles=['T3','T2','T2M','T1','T0'],results=[];
const makeItem=(id,i,pass=7)=>({id:'item/'+id,item:id,kind:id.startsWith('awn_')?'awning':id.startsWith('umb_')?'umbrella':'clutter',pass,cell:'0:0',pose:{x:12+i%8*3,y:0,z:12+Math.floor(i/8)*5,yaw:.15},scale:[1,1,1]});
function plan(profile){
 const p={profile,input:{sides:[{id:'side',nx:0,nz:1}],bays:[]},items:[],wires:[],facades:[],seats:[],signs:[],bikes:[],bikeRows:[],decals:[],bikeLods:{near:[],mid:[]}};
 if(profile!=='T0'){
  p.items=STREET_KIT.items.filter(i=>!['pole','awning','sign','facade','quan'].includes(i.cat)).slice(0,24).map((i,n)=>makeItem(i.id,n,4+n%2*3));
  p.facades=[makeItem('awn_canvas_fixed',0,3),makeItem('awn_dome_french',1,3)];
  p.seats=[makeItem('stool_low_red',3,5),makeItem('table_mid_inox',4,5)];
 }else p.facades=[makeItem('awn_canvas_fixed',0,3)];
 const shop=STREET_SIGN_SYSTEM.shop_types.pho;
 p.signs=['lightbox','blade'].map((frame,n)=>Object.freeze({id:'sign/'+frame,bayId:'bay/'+frame,groupId:'signs',cell:'0:0',shopType:'pho',frame,
  palette:Object.keys(shop.pal)[0],substrate:STREET_SIGN_SYSTEM.frames[frame].substrate[0],age:.2,words:Object.freeze({primary:shop.words[0],secondary:null}),blade:frame==='blade',
  size:Object.freeze([3,.8]),pose:Object.freeze({x:16+n*4,y:4,z:12,yaw:0}),lit:true}));
 p.signs.forEach(Object.freeze);
 p.bikes=['scooter','underbone','ebike','manual_sport','bicycle'].map((type,i)=>({id:'bike/'+i,pass:6,kind:'bike',renderRole:'bike',cell:'0:0',rowId:'row',groupId:'parking',side:'side',count:1,
  type,paintToken:i,seed:7,lean:.1,extras:{helmetMirror:i===1,helmetSeat:i===3,cover:false,raincoat:false},pose:{x:20+i,y:0,z:20,yaw:.1},scale:[1,1,1]}));
 p.bikeRows=[{id:'row',cell:'0:0',side:'side',count:0,members:p.bikes.map(b=>b.id)}];p.bikeLods={near:profile==='T0'?[]:p.bikes.map(b=>b.id),mid:p.bikes.map(b=>b.id)};
 // A published generic XD5 synthetic descriptor proves real decal batching.
 // Real producer xd3_d_* rows are absent and are separately required to fail.
 if(profile!=='T0')p.decals=[{id:'decal',pass:8,kind:'decal',cell:'0:0',parentId:p.seats[0].id,hostId:'ground.paver_concrete',materialRow:'XD5/dec_ground_oil1',
  normal:[0,1,0],quad:[[19,0,19],[21,0,19],[21,0,21],[19,0,21]],bounds:[19,0,19,21,0,21]}];
 return p;
}
function decalLibrary(profile){
 const tokens=createTokens(catalog),materials=new Map(),leases=new Set();
 // Deterministic synthetic feed. This is a geometry/shader/count probe, not
 // certification of the absent XD3 artwork or its residency policy.
 const library={catalog,profile,ready:Promise.resolve(),info:()=>({fallbackPools:[]}),stats:()=>({allocated:0,cpuRetainedBytes:0}),
  place:id=>({poolKey:poolPlan(tokens.resolve(id),profile,catalog).key,layer:0}),async acquire(ids){const l={slots:ids.map(uid=>({uid}))};leases.add(l);return l;},release(l){if(!leases.delete(l))throw Error('lease');},
  material(key){if(!materials.has(key))materials.set(key,new THREE.MeshStandardMaterial({color:0x55503f,transparent:true,opacity:.45,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));return materials.get(key);},
  prepare(){},setInstance(){},tick:()=>0};return {library,tokens,leases,materials};
}
const triangles=mesh=>Math.min(mesh.geometry.index?.count??mesh.geometry.attributes.position.count,mesh.geometry.drawRange.count)/3*(mesh.isInstancedMesh?mesh.count:1);
try{
 for(const profile of profiles){
  const p=plan(profile),D=decalLibrary(profile),scene=new THREE.Scene();
  scene.fog=new THREE.Fog(0xaeb7ba,200,400);scene.add(new THREE.HemisphereLight(0xd8e9ff,0x6f624b,2));
  const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(20,40,20);scene.add(sun);
  const camera=new THREE.PerspectiveCamera(52,640/360,.1,500);camera.position.set(30,12,48);camera.lookAt(20,2,20);camera.updateMatrixWorld(true);
  const api=buildStreetVisuals(p,{renderer,...D,texManifest:manifest,castShadow:true,shadowPasses:1});
  try{
   await api.ready;scene.add(...api.meshes);api.update(camera,{shadowPasses:1,night:1});
   await warmAll(renderer,camera,{profile,lightingScene:scene});renderer.info.reset();renderer.render(scene,camera);
   const stats=api.frameStats(),cost=dressingCosts(p,{camera,shadowPasses:1}),actual={...renderer.info.render};
   if(actual.calls!==stats.street.calls||actual.triangles!==stats.street.submittedTriangles)throw Error('renderer.info mismatch '+JSON.stringify({profile,actual,cost:stats.street}));
   const before=new Set(renderer.info.programs.map(p=>p.cacheKey));
   for(const [distance,night]of [[80,0],[160,1],[0,1]]){
    camera.position.set(30,12,48+distance);camera.lookAt(20,2,20);camera.updateMatrixWorld(true);api.update(camera,{shadowPasses:1,night});renderer.render(scene,camera);
   }
   const programsAfter=renderer.info.programs.filter(p=>!before.has(p.cacheKey)).map(p=>p.cacheKey);
   if(programsAfter.length)throw Error('New shader after warm '+profile+' '+programsAfter.join(','));
   camera.position.set(30,12,48);camera.lookAt(20,2,20);camera.updateMatrixWorld(true);api.update(camera,{shadowPasses:1,night:1});renderer.render(scene,camera);
   results.push({profile,actual,stats,cost,programs:renderer.info.programs.length,programsAfter,vertices:api.meshes.reduce((n,m)=>n+m.geometry.attributes.position.count,0),meshes:api.meshes.length});
  }finally{api.dispose();if(D.leases.size)throw Error('Leaked lease');for(const m of D.materials.values())m.dispose();}
  if(listWarm().length)throw Error('Warm entries leaked '+listWarm().length);
 }
 // One real shared singleton as well; the owner disposes it only after all
 // composed sibling instances release their meshes.
 const real=sharedMaterialLibrary({renderer,profile:'T3',catalog,residency,texManifest:null,rows:[],wetUniform:{value:0}});
 if(real!==sharedMaterialLibrary({renderer,profile:'T3'}))throw Error('shared identity');
 const library=await real,source=plan('T3');source.decals=[];
 const a=buildStreetVisuals(source,{renderer,library}),b=buildStreetVisuals(source,{renderer,library});await Promise.all([a.ready,b.ready]);
 if(a.library!==b.library||a.library!==library)throw Error('second library');a.dispose();b.dispose();library.dispose();
 if(errors.length)throw Error('Shader errors');
 window.__xb5b6={ok:true,results,errors,renderer:renderer.getContext().getParameter(renderer.getContext().RENDERER),revision:THREE.REVISION};
}catch(error){window.__xb5b6={ok:false,error:String(error.stack??error),results,errors};}
