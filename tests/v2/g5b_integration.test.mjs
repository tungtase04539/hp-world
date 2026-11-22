import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, writeFileSync, mkdtempSync, rmSync, mkdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';
import {resolveNx20Inputs} from '../helpers/nx20_inputs.mjs';
import {envSkip} from '../helpers/env_gate.mjs';
import { tmpdir } from 'node:os';
import * as THREE from 'three';
import * as vehicles from '../../js/vehicles.js';
import * as constants from '../../js/shared/constants.js';
import { kitMaterial } from '../../js/models_kit.js';

const repoRoot=fileURLToPath(new URL('../../',import.meta.url));
const git=(...args)=>spawnSync('git',['-C',repoRoot,...args],{encoding:'utf8',timeout:30000,maxBuffer:8*1024*1024});
let baseline,baselineTemp;
after(()=>{if(baselineTemp)rmSync(baselineTemp,{recursive:true,force:true});});
function baselineTree(t){
  if(baseline)return baseline;
  const supplied=process.env.G5B_BASE!==undefined,refSupplied=process.env.G5B_BASE_REF!==undefined;
  if(!supplied&&!refSupplied){
    t.diagnostic('G5B_BASE/G5B_BASE_REF: history unrequested; '+(envSkip('G5B_BASE/G5B_BASE_REF',{missing:['explicit pre-G5b source'],owner:'G5b',hint:'supply G5B_BASE or G5B_BASE_REF for two-source parity and the implementation-line bound'})||'ENV G5B_BASE/G5B_BASE_REF: absent opt-in (owner G5b)'));
    return null;
  }
  const fail=message=>{throw Error('G5B_BASE/G5B_BASE_REF: '+message);};
  if(supplied&&refSupplied)fail('supply exactly one historical input');
  if(supplied){
    const dir=process.env.G5B_BASE;
    if(!dir.trim()||!existsSync(join(dir,'js/vehicles.js')))fail('G5B_BASE/js/vehicles.js is missing: '+dir);
    return baseline={dir,ref:'G5B_BASE'};
  }
  const target=process.env.G5B_BASE_REF;
  if(!target.trim())fail('G5B_BASE_REF is empty');
  const resolved=git('rev-parse','--verify',target+'^{commit}');
  if(resolved.status!==0)fail('G5B_BASE_REF cannot resolve '+target+': '+resolved.stderr);
  const ref=resolved.stdout.trim();
  const listing=git('ls-tree','-r','-z',ref,'--','js','lib','content','tests/net');
  if(listing.status!==0)fail('G5B_BASE_REF tree unavailable: '+listing.stderr);
  const entries=listing.stdout.split('\0').filter(Boolean).map(row=>{
    const match=/^(100644|100755) blob ([0-9a-f]+)\t(.+)$/.exec(row);
    if(!match)fail('non-regular historical member: '+row);
    const name=match[3];
    if(name.startsWith('/')||name.includes('\\')||name.split('/').some(p=>p==='..'||p==='.'))fail('unsafe historical member: '+name);
    return {name,oid:match[2]};
  });
  if(!entries.some(e=>e.name==='js/vehicles.js'))fail('G5B_BASE_REF/js/vehicles.js is missing');
  baselineTemp=mkdtempSync(join(tmpdir(),'g5b-baseline-'));
  for(const {name,oid} of entries){
    const blob=spawnSync('git',['-C',repoRoot,'cat-file','blob',oid],{maxBuffer:16*1024*1024,timeout:30000});
    if(blob.status!==0)fail(name+': unreadable Git blob');
    const file=join(baselineTemp,name);mkdirSync(dirname(file),{recursive:true});writeFileSync(file,blob.stdout);
  }
  return baseline={dir:baselineTemp,ref};
}

// Regression: registration and the new template/feel/hook behavior are absent on BASE.
test('G5b registration: refuses base/duplicate kinds and preserves the injected template state and hooks', async () => {
  assert.equal(typeof vehicles.registerVehicleTemplate,'function');
  const api=vehicles.createVehicles(new THREE.Scene(),()=>2,()=>-2,[],null);
  assert.equal(api.spawn('ba_gac',0,0),null,'unregistered means no spawn');
  const maker=()=>({mesh:new THREE.Group()});let after=0,dtSeen=-1;
  const tpl={maker,speed:8,accel:1,brake:3,rev:2,wb:4,steer:.2,yawCap:.3,land:true,r:1,feel:'car',v2kind:'test',v2after(v,dt){after++;dtSeen=dt;assert.equal(typeof v.feel,'object');}};
  for(const k of ['car','motorbike','cyclo','bike','boat'])assert.equal(vehicles.registerVehicleTemplate(k,tpl),false);
  assert.equal(vehicles.registerVehicleTemplate('g5b_test',tpl),true);assert.equal(vehicles.registerVehicleTemplate('g5b_test',tpl),false);
  assert.equal(vehicles.registerVehicleTemplate('',tpl),false);assert.equal(vehicles.registerVehicleTemplate('g5b_bad',{}),false);
  const v=api.spawn('g5b_test',0,0);assert.equal(v.v2kind,'test');assert.equal(v.feel.type,'car');assert.equal(v.maker,maker);
  v.vel=2;api.update(v,.05,0,.7,0);assert.equal(after,1);assert.equal(dtSeen,.05);
  assert.ok(Math.abs(v.heading+v.feel.yawRate*.05)<1e-12,'the feel yawRate path includes v2kind');
  assert.equal(v.v2after,tpl.v2after);
});

test('G5b collision callback observes normal impact speed before tangential projection',()=>{
  let collision=false,observed=null;
  const api=vehicles.createVehicles(new THREE.Scene(),()=>2,()=>-2,[],p=>{if(collision)p.z=Math.min(0,p.z);});
  const tpl={maker:()=>({mesh:new THREE.Group()}),speed:8,accel:1,brake:3,rev:2,wb:4,steer:.2,yawCap:.3,land:true,r:1,feel:'car',v2kind:'test',v2onBump(s){observed={speed:s,thisVel:this.vel};}};
  assert.equal(vehicles.registerVehicleTemplate('g5b_bump',tpl),true);
  const v=api.spawn('g5b_bump',0,0);v.vel=5;collision=true;api.update(v,.05,0,0,0);
  assert.ok(observed);assert.equal(observed.speed,observed.thisVel);assert.ok(observed.speed>4.9);assert.equal(v.vel,0);
});

test('G5b installer: only three powered wire kinds, five visual variants, explicit profile and independent resources',async()=>{
  const {installTransportVehicles}=await import('../../js/v2/vehicle_kit.js');
  const {VEHICLE_KIT_DATA:D}=await import('../../js/v2/vehicle_kit_data.js');
  const scene=new THREE.Scene(),api=vehicles.createVehicles(scene,()=>2,()=>-2,[],null),registrations=[];
  const registerVehicleTemplate=(...args)=>{registrations.push(args[0]);return vehicles.registerVehicleTemplate(...args);};
  assert.throws(()=>installTransportVehicles({spawn:api.spawn,registerVehicleTemplate}),/profile/i);
  const kit=installTransportVehicles({spawn:api.spawn,registerVehicleTemplate,profile:'T1'});
  assert.deepEqual(registrations,['ba_gac','small_truck','container_tractor']);
  const direct=api.spawn('ba_gac',-8,0);assert.ok(direct);api.update(direct,.05,1,0,0);assert.equal(direct.feel.type,'car');assert.ok(direct.transport.previous);api.remove(direct);
  const made=[];
  for(const kind of ['ba_gac','small_truck','small_truck_thung_bat','small_truck_thung_lung','container_tractor']){
    const v=kit.spawn(kind,0,0,.2);made.push(v);assert.ok(v);assert.equal(v.feel.type,'car');assert.equal(typeof v.feel,'object');
    assert.equal(v.type,kind.startsWith('small_truck')?'small_truck':kind);assert.equal(v.v2kind,v.type);assert.equal(v.visualKind,kind);
    assert.equal(v.speed,constants.SPEED[v.type]);assert.equal(v.accel,constants.ACCEL[v.type]);assert.equal(v.loadedSpeedMul,D.vehicles[kind].handling.loadedSpeedMul);
    const base=v.speed;kit.setLoaded(v,true);assert.equal(v.speed,base*v.loadedSpeedMul);kit.setLoaded(v,false);assert.equal(v.speed,base);
    assert.equal(typeof v.v2after,'function');assert.equal(typeof v.v2onBump,'function');
    assert.equal(v.mesh.geometry.userData.profile,'T1');
    if(kind.startsWith('small_truck')||kind==='container_tractor')assert.equal(v.mesh.material.flatShading,true,'cab panels use flat material shading, including Lambert/T1');
  }
  const tractor=made.at(-1);kit.attachTrailer(tractor);
  assert.equal(kitMaterial({name:'veh',std:false}).flatShading,false,'G5b cab shading must not modify the shared legacy veh material');
  assert.ok(tractor.transport.trailer);const before=tractor.transport.trailer.pose.heading;
  tractor.mounted=true;for(let i=0;i<60;i++)api.update(tractor,1/30,-1,.4,i/30);
  assert.notEqual(tractor.transport.trailer.pose.heading,before,'v2after steps the shared trailer solver');
  const p=tractor.transport.trailer.pose,h=tractor.heading;
  assert.ok(Math.hypot(p.x-(tractor.pos.x-1.5*Math.sin(h)),p.z-(tractor.pos.z-1.5*Math.cos(h)))<1e-6);
  assert.ok(Math.abs(tractor.transport.theta)<85*Math.PI/180);
  tractor.mesh.rotation.set(.12,tractor.heading,-.08,'YXZ');tractor.heave=.07;tractor.v2after(tractor,0);
  const trailerWorld=tractor.transport.trailer.mesh.getWorldPosition(new THREE.Vector3()),groundY=tractor.pos.y-tractor.heave;
  assert.ok(Math.hypot(trailerWorld.x-p.x,trailerWorld.z-p.z)<1e-6,'rendered hitch uses the solver world position even when the tractor rolls');
  assert.ok(Math.abs(trailerWorld.y-groundY)<1e-6);
  const trailerQ=tractor.transport.trailer.mesh.getWorldQuaternion(new THREE.Quaternion()),expectedQ=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0,1,0),p.heading);
  assert.ok(trailerQ.angleTo(expectedQ)<1e-6,'trailer remains a rigid ground-frame yaw');
  const longFrame=kit.spawn('container_tractor',0,0,.2);kit.attachTrailer(longFrame,{heading:0});longFrame.mounted=true;
  api.update(longFrame,.5,-1,0,0);
  const expectedYaw=-constants.ACCEL.container_tractor*.6*.5/9.51*Math.sin(.2)*.25;
  assert.ok(Math.abs(longFrame.transport.trailer.pose.heading-expectedYaw)<1e-5,'bounded half-second frame uses actual distance / actual dt, not a speed inflated by the integration cap');
  assert.ok(Math.hypot(longFrame.pos.x,longFrame.pos.z)<=.9*.6*.5*.25+1e-8,'only the bounded segment is accepted');
  longFrame.mounted=false;api.remove(longFrame);
  const peer=kit.spawn('small_truck',8,0),peerArray=Array.from(peer.mesh.geometry.getAttribute('position').array),shared=peer.mesh.material;let sharedDisposed=0;shared.addEventListener('dispose',()=>sharedDisposed++);
  const trailerMesh=tractor.transport.trailer.mesh;let tractorBuffers=0,trailerBuffers=0;tractor.mesh.addEventListener('dispose',()=>tractorBuffers++);trailerMesh.addEventListener('dispose',()=>trailerBuffers++);
  tractor.mounted=false;assert.ok(api.remove(tractor));assert.equal(trailerMesh.parent,tractor.mesh,'child is removed with parent');
  assert.equal(tractorBuffers,1);assert.equal(trailerBuffers,1,'geometry disposal also releases the owning InstancedMesh buffers');
  assert.equal(sharedDisposed,0);assert.deepEqual(Array.from(peer.mesh.geometry.getAttribute('position').array),peerArray);
  for(const v of [...made.slice(0,-1),peer]){v.mounted=false;api.remove(v);}
});

// This function is run against BOTH actual source trees with the same loader/normalizer.
async function snapshot(){
  globalThis.location.search='?drive2=0'; // DRIVE1 rollback must still replay the pinned legacy frames.
  let seed=23051;Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
  const {pathToFileURL}=await import('node:url');
  const T=await import('three');
  const V=await import(pathToFileURL(process.cwd()+'/js/vehicles.js'));
  const C=await import(pathToFileURL(process.cwd()+'/js/shared/constants.js'));
  const R=await import(pathToFileURL(process.cwd()+'/js/ride.js'));
  const P=await import(pathToFileURL(process.cwd()+'/js/shared/protocol.js'));
  const scene=new T.Scene();V.setVehicleEnv({wet:0,probe:{at:()=>({kind:'road',top:0,cls:'r',d:0}),pothole:()=>0}});
  const defs=['motorbike','cyclo','boat','bike','car'].map((type,i)=>({type,x:i*8,z:20,heading:i*.3,ref:i+1}));
  const a=V.createVehicles(scene,()=>2,()=>-2,defs,null);
  const ids=new Map(),nodeId=o=>{if(!ids.has(o))ids.set(o,ids.size);return ids.get(o);};scene.traverse(nodeId);
  const source=f=>String(f).replace(/\r\n/g,'\n'); // Git archives use LF, Windows worktrees may use CRLF.
  function value(x){
    if(x===undefined)return {undefined:true};if(typeof x==='function')return {callback:source(x)};
    if(!x||typeof x!=='object')return x;
    if(x.isObject3D)return {node:nodeId(x)};
    if(x.isVector3||x.isEuler||x.isQuaternion||x.isMatrix4||x.isColor)return {type:x.constructor.name,array:x.toArray()};
    if(ArrayBuffer.isView(x)||Array.isArray(x))return Array.from(x,value);
    if(x instanceof Map)return [...x].map(([k,v])=>[value(k),value(v)]);
    return Object.fromEntries(Object.keys(x).filter(k=>k!=='uuid'&&!(k==='id'&&(x.isBufferGeometry||x.isMaterial||x.isTexture))).sort().map(k=>[k,value(x[k])]));
  }
  function geometry(g){return g?{attributes:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,{itemSize:a.itemSize,normalized:a.normalized,array:Array.from(a.array)}])),index:g.index?Array.from(g.index.array):null,groups:g.groups,drawRange:value(g.drawRange),userData:value(g.userData)}:null;}
  function material(m){if(!m)return null;if(Array.isArray(m))return m.map(material);const obj=m.toJSON();delete obj.uuid;delete obj.metadata;delete obj.userData;return {properties:value(obj),onBeforeCompile:source(m.onBeforeCompile),programKey:source(m.customProgramCacheKey)};}
  function capture(){scene.updateMatrixWorld(true);const nodes=[];scene.traverse(o=>nodes.push({node:nodeId(o),type:o.type,name:o.name,position:o.position.toArray(),rotation:o.rotation.toArray(),scale:o.scale.toArray(),matrix:o.matrix.toArray(),matrixWorld:o.matrixWorld.toArray(),visible:o.visible,castShadow:o.castShadow,receiveShadow:o.receiveShadow,count:o.count,geometry:geometry(o.geometry),material:material(o.material),instanceMatrix:value(o.instanceMatrix?.array),instanceColor:value(o.instanceColor?.array),userData:value(o.userData)}));return {keys:Object.keys(a).sort(),vehicles:a.vehicles.map(value),nodes};}
  const frames=[capture()];
  for(let i=0;i<90;i++){for(const v of a.vehicles){v.mounted=true;a.update(v,1/30,i<40?1:i<70?-1:0,i<60?.4:-.7,i/30);}if([0,39,69,89].includes(i))frames.push(capture());}
  const ride=R.createRideState(),events=[];
  for(const extra of [4,5,6,12,13])for(const kind of Object.values(P.RIDE_KIND)){const e={kind,netId:12,arg:2,extra};events.push({result:value(R.applyRideEvent(ride,e,1000+events.length*100)),state:value(ride)});}
  return {constants:{SPEED:Object.fromEntries(Object.entries(C.SPEED).filter(([k])=>!['ba_gac','small_truck','container_tractor'].includes(k))),ACCEL:Object.fromEntries(Object.entries(C.ACCEL).filter(([k])=>!['ba_gac','small_truck','container_tractor'].includes(k))),MODE_VMAX:C.MODE_VMAX,SEATS:C.SEATS,VMODE_KIND:C.VMODE_KIND},frames,events,legacyHooks:a.vehicles.map(v=>[typeof v.v2onBump,typeof v.v2after])};
}

test('G5b flag off: actual current constants, geometry attributes, templates, callbacks, transforms and rides deep-equal legacy fixture',t=>{
  const input=resolveNx20Inputs('g5b');t.after(input.dispose);
  const expected=JSON.parse(readFileSync(join(input.dir,'legacy-snapshot.json'),'utf8'));
  const run=cwd=>{const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs','--input-type=module'],{cwd,input:`const snapshot=${snapshot.toString()}; console.log(JSON.stringify(await snapshot()));`,encoding:'utf8',maxBuffer:32*1024*1024,timeout:30000});assert.equal(r.status,0,'G5B snapshot '+cwd+': '+r.stderr);return JSON.parse(r.stdout.trim().split('\n').at(-1));};
  const candidate=run(repoRoot);assert.deepEqual(candidate,expected);
  assert.equal(expected.frames.length,5);assert.equal(expected.events.length,35);
  assert.deepEqual(candidate.legacyHooks,Array.from({length:5},()=>['undefined','undefined']));
  const base=baselineTree(t);
  if(base){t.diagnostic('baseline '+base.ref);const old=run(base.dir);assert.deepEqual(old,expected);assert.deepEqual(candidate,old);}
  if(process.env.G5B_EVIDENCE)writeFileSync(process.env.G5B_EVIDENCE+'/flag_off.json',JSON.stringify({pass:true,vehicles:5,snapshots:expected.frames.length,rideEvents:expected.events.length,normalization:'Object identity, uuid/id, CRLF to LF in function source only; same function against both trees',baseline:base?.ref||'checked pre-G5b contract fixture',oldConstants:expected.constants},null,2)+'\n');
});

test('G5b hooks: bounded shared diff and no default boot installer import; wire car bit changes in isolation',t=>{
  for(const path of ['js/main.js','js/v2/registry.js'])assert.doesNotMatch(readFileSync(new URL('../../'+path,import.meta.url),'utf8'),/vehicle_kit|installTransportVehicles|transport\/trailer/);
  const net=readFileSync(new URL('../../js/net/net.js',import.meta.url),'utf8');
  assert.match(net,/wireKindOf\(v.type\)\s*===\s*'car'\s*\|\|\s*v.type\s*===\s*'bike'/);
  assert.equal(constants.wireKindOf('ba_gac'),'motorbike');assert.equal(constants.wireKindOf('small_truck'),'car');assert.equal(constants.wireKindOf('container_tractor'),'car');assert.equal(constants.wireKindOf('bike'),'bike');
  const base=baselineTree(t);if(!base)return;t.diagnostic('baseline '+base.ref);
  const r=git('diff','--no-index','--ignore-cr-at-eol','--numstat',join(base.dir,'js/vehicles.js'),join(repoRoot,'js/vehicles.js'));assert.ok(r.status===0||(r.status===1&&r.stdout.trim()),r.stderr||'missing Git diff statistics');
  const [add=0,del=0]=r.stdout.trim().split(/\s+/).map(Number);assert.ok(add+del<=14,`vehicles.js added+deleted implementation lines ${add}+${del}`);
});
