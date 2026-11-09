// A standalone synthetic factory probe, borrowed by unmodified diag's browser.
// Counts are functional evidence. SwiftShader timings and colour are not gates.
import * as THREE from 'three';
import {world} from '../gfx_xb5b3/pavement.mjs';
import {createDressingState} from '../../../js/gfx/street/context.js';
import {facadePass} from '../../../js/gfx/street/facade.js';
import {kerbPass} from '../../../js/gfx/street/kerb.js';
import {seatingPass} from '../../../js/gfx/street/seating.js';
import {parkedPass} from '../../../js/gfx/street/parked.js';
import {clutterPass} from '../../../js/gfx/street/clutter.js';
import {decalsPass,finishStreetDecalPlan} from '../../../js/gfx/street/decals.js';
import {poles} from '../../../js/gfx/street/poles.js';
import {wires} from '../../../js/gfx/street/wires.js';
import {buildStreetVisuals} from '../../../js/gfx/street/render.js';
import {warmAll,listWarm} from '../../../js/gfx/warmup.js';
import {sharedMaterialLibrary} from '../../../js/gfx/materials/shared.js';
import {poolPlan,rowVariant} from '../../../js/gfx/materials/tokens.js';
import {createStats} from '../../../js/gfx/stats.js';

const profile=new URLSearchParams(location.search).get('profile')??'T3';
const result={done:false,ok:false,profile,errors:[],frames:[],note:'Procedural test-only textures. No published XD3 art or GPU performance claim.'};window.__xb5b6=result;
let renderer,v,stats,lib;
const check=(condition,message)=>{if(!condition)throw Error(message);};
try{
 const catalogSource=await (await fetch('/content/gfx/materials.json')).json();
 const row=catalogSource.decals.find(r=>r.uid==='XD5/dec_ground_oil1');
 const ids=['xd3_d_oil_drips','xd3_d_quan_spill','xd3_d_food_grease','xd3_d_wet_wash','xd3_d_market_litter','xd3_d_pole_base'];
 const catalog={...catalogSource,materials:catalogSource.materials.filter(r=>r.id==='wall_plaster_white_a'),decals:ids.map(uid=>({...row,id:uid,uid,srcW:32,srcH:32}))};
 const texManifest={rows:ids.map(uid=>({uid,kind:'decal',maps:{albedo:{full:'procedural-full',lite:'procedural-lite'}}})),files:[{path:'procedural-full'},{path:'procedural-lite'}]};
 const pools=[...new Set([...catalog.materials,...catalog.decals].map(r=>poolPlan(r,profile,catalog).key))].map(key=>({key,capacity:6}));
 const residency={profiles:{[profile]:{desktop:{pools},phone:{pools}}}};
 const textures={ready:Promise.resolve(),info:()=>({caps:{}}),async load(m){
  const row=catalog.decals.find(r=>r.uid===m.uid),v=rowVariant(row,profile,catalog);
  const mips=Array.from({length:v.levels},(_,i)=>{const width=Math.max(1,v.w>>i),height=Math.max(1,v.h>>i),data=new Uint8Array(width*height*4);for(let j=0;j<data.length;j+=4)data.set([96,67,42,100],j);return {width,height,data};});
  return new THREE.CompressedTexture(mips,v.w,v.h,THREE.RGBAFormat);
 }};
 renderer=new THREE.WebGLRenderer({antialias:false,alpha:false});renderer.setSize(640,360);renderer.setPixelRatio(1);renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.info.autoReset=false;document.body.append(renderer.domElement);
 const materialInputs={catalog,residency,texManifest,textures,rows:[],wetUniform:{value:0}};
 lib=await sharedMaterialLibrary({...materialInputs,profile,renderer});
 const state=createDressingState(world({count:1,length:75,baysPerSide:12,width:10,use:'food',shop:'pho',hour:7}));poles.run(state);wires.run(state);
 for(const pass of [facadePass,kerbPass,seatingPass,parkedPass,clutterPass,decalsPass])pass.run(state);
 const plan=finishStreetDecalPlan(state,profile),scene=new THREE.Scene();scene.background=new THREE.Color(0x929a91);scene.fog=new THREE.FogExp2(0x929a91,.001);
 scene.add(new THREE.HemisphereLight(0xffffff,0x615e53,3));
 const sun=new THREE.DirectionalLight(0xfff0dc,2);sun.position.set(60,50,15);sun.target.position.set(65,2,47);sun.castShadow=true;sun.shadow.mapSize.set(128,128);sun.shadow.camera.left=-150;sun.shadow.camera.right=150;sun.shadow.camera.top=150;sun.shadow.camera.bottom=-150;sun.shadow.camera.far=200;scene.add(sun,sun.target);
 const point=new THREE.PointLight(0xffffff,1,250);point.position.set(65,8,44);point.castShadow=true;point.shadow.mapSize.set(64,64);point.shadow.camera.far=300;scene.add(point);
 const camera=new THREE.PerspectiveCamera(65,640/360,.1,1000);camera.position.set(65,8,22);camera.lookAt(65,4,47);camera.updateMatrixWorld(true);
 v=buildStreetVisuals(plan,{renderer,materialInputs,texManifest,camera,shadowPasses:7});await v.ready;check(v.library===lib,'one shared library');scene.add(...v.meshes);
 const hookMap=new Map(),hooks={on(name,fn){hookMap.set(name,fn);return ()=>hookMap.delete(name);}},trigger=name=>hookMap.get(name)?.();
 stats=createStats({renderer,scene,hooks});stats.start();stats.split(true);
 await v.warm(camera,{lightingScene:scene});const warmed=renderer.info.programs.map(p=>p.cacheKey);result.warmPrograms=warmed.length;result.warmEntries=listWarm().length;result.warmKeys=warmed;
 let frame=0;
 for(const [x,z,night] of [[65,22,0],[65,22,1],[105,40,1],[185,40,0],[390,40,0]]){
  camera.position.set(x,8,z);camera.lookAt(65,4,47);camera.updateMatrixWorld(true);v.update(camera,{night});
  renderer.info.reset();stats.frameBegin(++frame*16);trigger('frame');renderer.render(scene,camera);trigger('rendered');
  const expected=v.frameStats(),sample=stats.sample(),window=stats.window(60000),added=renderer.info.programs.filter(p=>!warmed.includes(p.cacheKey)).map(p=>p.cacheKey);
  result.frames.push({x,z,night,expected:{calls:expected.calls,submittedTriangles:expected.submittedTriangles,shadowCalls:expected.shadowCalls,shadowSubmittedTriangles:expected.shadowSubmittedTriangles,pipelineTriangles:expected.pipelineTriangles,perPass:expected.perPass,resources:expected.resources},renderer:{...renderer.info.render},sample:{calls:sample.calls,tris:sample.tris,subsystems:sample.subsystems},window:{n:window.n,callsP95:window.callsP95,trisP95:window.trisP95},newPrograms:added});
  check(sample.calls.main===expected.calls,'main call mismatch');check(sample.tris.main===expected.submittedTriangles,'main submitted mismatch');
  check(sample.calls.shadow===expected.shadowCalls,'shadow call mismatch');check(sample.tris.shadow===expected.shadowSubmittedTriangles,'shadow submitted mismatch');
  check(renderer.info.render.triangles===expected.pipelineTriangles,'renderer.info full pipeline mismatch');
  check(added.length===0,'programs appeared after warm');
  if(frame===1)result.capture=renderer.domElement.toDataURL('image/png');
 }
 const resource=v.frameStats().resources;v.dispose();renderer.render(scene,camera);result.afterDispose=v.frameStats().resources;
 check(result.afterDispose.geometryBytes===0&&result.afterDispose.textureBytes===0&&listWarm().length===0,'owned resource/warm leak');
 result.ownedBeforeDispose=resource;result.ok=true;
}catch(error){result.errors.push(String(error.stack??error));}
finally{stats?.stop();v?.dispose();lib?.dispose();renderer?.dispose();result.done=true;}
