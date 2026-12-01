import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {decodeRB,makeFootprintGrid,EDGE,STYLE} from '../js/buildings_data.js';
import {ROADS_DT} from '../js/mapdata.js';
import {rbData,rbGrid} from '../js/rbdata.js';
import core from '../js/gfx/kits/plan_core_data.js';
import {loadPlanTable,recordFromPlan} from '../js/gfx/kits/plan.js';
import {groundHeightNoDeck,isWater,ELEVATED_RI} from '../js/terrain.js';
import {generate} from '../tools/gfx/street_rules.mjs';
import {scanBrandText} from '../tools/ci_brand_grep.mjs';
import * as data from '../js/gfx/street/street_data.js';

const root=new URL('../',import.meta.url),sha=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb5b1/abi.json',import.meta.url)));
const exportsRequired=[['js/gfx/street/street_data.js','STREET_SIGN_SYSTEM','const'],['js/gfx/street/input.js','prepareStreetInput','function'],['js/gfx/street/context.js','createDressingState','function'],['js/gfx/street/context.js','finishDressingPlan','function'],['js/gfx/street/layout.js','reservePlacement','function'],['js/gfx/street/layout.js','trimDressing','function']];
const available=exportsRequired.every(([file,name,kind])=>fs.existsSync(new URL(file,root))&&new RegExp('export '+kind+' '+name+(kind==='function'?'\\(':'\\b')).test(fs.readFileSync(new URL(file,root),'utf8')));
let prepareStreetInput,createDressingState,finishDressingPlan,reservePlacement,trimDressing,addSignDescriptor;
if(available){({prepareStreetInput}=await import('../js/gfx/street/input.js'));({createDressingState,finishDressingPlan,addSignDescriptor}=await import('../js/gfx/street/context.js'));({reservePlacement,trimDressing}=await import('../js/gfx/street/layout.js'));}
function needABI(){assert.ok(available,'Missing STREET_SIGN_SYSTEM and/or shared helper exports');}
const emptyFP=()=>({D:{nB:0,nV:0,vStart:new Uint32Array([0]),dead:new Uint8Array(),edge:new Uint8Array()},grid:{at:()=>-1,near:()=>{}}});
const deepFreeze=x=>{if(x&&typeof x==='object'&&!ArrayBuffer.isView(x)){Object.values(x).forEach(deepFreeze);Object.freeze(x);}return x;};
function synthetic(extra={},ctx={}){needABI();return prepareStreetInput({...structuredClone(fixture),hour:12,panoSpots:[],groundY:(x,z)=>2+x*.01+z*.02,inBuilding:()=>false,onCarriage:()=>false,nearPano:()=>false,...extra},{footprints:emptyFP(),...ctx});}
function rbFixture(){
 // A real RB01 binary is decoded by the production decoder. Rectangle order is outward.
 const polys=[[[0,8],[12,8],[12,16],[0,16]],[[20,8],[29,8],[29,16],[20,16]]].map(P=>P.reverse());
 const nB=2,nV=8,al=n=>(n+3)&~3,len=16+4*(nB+1)+al(nV*2)*2+al(nV)*2+al(nB)*6+al(nB*2);
 const buf=Buffer.alloc(len);let o=0;buf.writeUInt32LE(0x31304252,o);o+=4;buf.writeUInt32LE(nB,o);o+=4;buf.writeUInt32LE(nV,o);o+=8;
 for(const x of [0,4,8]){buf.writeUInt32LE(x,o);o+=4;}
 for(const axis of [0,1]){for(const p of polys.flat()){buf.writeInt16LE(Math.round(p[axis]*10),o);o+=2;}o=al(o);}
 for(const e of [EDGE.BACK,EDGE.SIDE,EDGE.FRONT,EDGE.PARTY,EDGE.BACK,EDGE.SIDE,EDGE.FRONT,EDGE.PARTY])buf[o++]=e;o=al(o);o+=al(nV);
 for(const arr of [[3,2],[STYLE.OLD,STYLE.TUBE],[0,0],[0,0],[0,0],[0,0]]){for(const x of arr)buf[o++]=x;o=al(o);}
 for(const seed of [72,92]){buf.writeUInt16LE(seed,o);o+=2;}
 const D=decodeRB(buf);D.dead[1]=1;return {D,grid:makeFootprintGrid(D)};
}
function finiteTree(value){if(typeof value==='number')assert.ok(Number.isFinite(value));else if(value&&typeof value==='object'){assert.ok(!(value instanceof Map));assert.ok(!(value instanceof Set));for(const v of Object.values(value))finiteTree(v);}else assert.notEqual(typeof value,'function');}
function hashRun(mode,cells){
 needABI();const input=mode==='road'?prepareStreetInput({ROADS_DT,roadIndices:[0],hour:12,panoSpots:[]}):synthetic();
 const state=createDressingState(input);for(const B of input.bays){const choice=state.choices[B.id];if(choice?.shopType)addSignDescriptor(state,B);}
 for(const cell of cells||[...new Set(input.bays.map(B=>B.cell))])for(const B of input.bays.filter(B=>B.cell===cell)){
  reservePlacement(state,{id:B.id+'/decal',pass:8,kind:'decal',collection:'decals',cell:B.cell,side:B.side,bayId:B.id,pose:{...B.pose},bodyFootprint:[[B.pose.x-.05,B.pose.z-.05],[B.pose.x+.05,B.pose.z-.05],[B.pose.x+.05,B.pose.z+.05],[B.pose.x-.05,B.pose.z+.05]],wallAttachment:true});
 }
 return finishDressingPlan(state,'T3');
}
if(!isMainThread){try{const plan=hashRun(workerData.mode,workerData.cells);parentPort.postMessage({plan});}catch(e){throw e;}}
else {
 test('XB5b1 exact Provides regexes and imported callables/data',async()=>{
  const missing=exportsRequired.filter(([file,name,kind])=>!fs.existsSync(new URL(file,root))||!new RegExp('export '+kind+' '+name+(kind==='function'?'\\(':'\\b')).test(fs.readFileSync(new URL(file,root),'utf8'))).map(([f,n])=>f+' :: '+n);
  assert.deepEqual(missing,[],'Missing XB5b1 ABI exports');for(const [file,name,kind] of exportsRequired)assert.equal(typeof (await import(new URL(file,root)))[name],kind==='function'?'function':'object');
 });
 test('three content JSON bytes/provenance and existing parsed/aMat values are immutable; generator twice/check',()=>{
  const pins={'street_kit':'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d','street_rules':'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7','sign_system':'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'};
  const values={};for(const [name,pin] of Object.entries(pins)){const b=fs.readFileSync(new URL('content/gfx/'+name+'.json',root));assert.equal(sha(b),pin);values[name]=JSON.parse(b);assert.equal(values[name].source.package,'XD3');delete values[name].source;}
  assert.deepEqual(data.STREET_KIT,values.street_kit);assert.deepEqual(data.STREET_RULES,values.street_rules);assert.deepEqual(data.STREET_SIGN_SYSTEM,values.sign_system);
  assert.deepEqual(Object.keys(data.STREET_KIT.material_classes),Object.keys(values.street_kit.material_classes));
  const temp=fs.mkdtempSync(path.join(os.tmpdir(),'xb5b1-gen-'));try{const a=generate(new URL('content/gfx',root).pathname,temp),b=generate(new URL('content/gfx',root).pathname,temp);assert.deepEqual(a,b);generate(new URL('content/gfx',root).pathname,temp,true);assert.ok(fs.statSync(path.join(temp,'js/gfx/street/street_data.js')).size<=120*1024);}finally{fs.rmSync(temp,{recursive:true,force:true});}
 });
 test('all runtime sign words equal authored words and pass unchanged brand scanner',()=>{
  needABI();const authored=JSON.parse(fs.readFileSync(new URL('content/gfx/sign_system.json',root)));const words=x=>[...x.words,...x.extra_words];assert.deepEqual(words(data.STREET_SIGN_SYSTEM),words(authored));
  for(const word of words(data.STREET_SIGN_SYSTEM))assert.deepEqual(scanBrandText('content/gfx/sign_system.json',JSON.stringify(word)).hits,[],word);
 });
 test('immutable decoded RB: live FRONT only, dead/back/party skip, wall pose/normal and stable bay IDs',()=>{
  needABI();const fp=rbFixture(),before=sha(Object.fromEntries(Object.entries(fp.D).map(([k,v])=>[k,ArrayBuffer.isView(v)?Array.from(v):v])));
  const sides=[{ri:12,si:0,c:'s',side:-1,ax:0,az:0,ux:1,uz:0,nx:0,nz:1,L:32,n:10,off:1,ok:Array(10).fill(1),occ:new Uint8Array(10)},{ri:12,si:0,c:'s',side:1,ax:0,az:0,ux:1,uz:0,nx:0,nz:-1,L:32,n:10,off:1,ok:Array(10).fill(1)}];
  const ctx={footprints:fp,surfaceY:(x,z)=>2+x*.01+z*.02};const a=prepareStreetInput({sides,hour:9,panoSpots:[]},ctx),b=prepareStreetInput({sides:[...sides].reverse(),hour:9,panoSpots:[]},ctx);
  assert.equal(a.frontages.length,1);assert.equal(a.frontages[0].edge,2);assert.equal(a.frontages[0].family,'tube_house_g1');assert.equal(a.frontages[0].floors,3);
  assert.deepEqual(a.bays.map(x=>x.id),b.bays.map(x=>x.id));assert.deepEqual(a.frontages[0].normal,[0,0,-1]);assert.ok(a.bays.every(B=>B.pose.z===8&&Math.abs(B.pose.y-ctx.surfaceY(B.pose.x,8))<1e-8));
  assert.ok(a.frontages.every(F=>F.side==='12:0:-1'));assert.ok(a.completeness.diagnostics['dead-building']>0);assert.ok(a.completeness.diagnostics['non-front-edge']>0);
  assert.equal(before,sha(Object.fromEntries(Object.entries(fp.D).map(([k,v])=>[k,ArrayBuffer.isView(v)?Array.from(v):v]))));assert.deepEqual(Array.from(sides[0].occ),Array(10).fill(0));assert.ok(Object.isFrozen(a.bays[0].pose));
 });
 test('supplied XD2 slots/doors/upper anchors win and unknown/incompatible family/records are diagnosed',()=>{
  const f=structuredClone(fixture);f.facades[0].upperAnchors=[{id:'upper',pose:{x:1,y:5,z:-8}}];f.facades[0].doors=[{id:'door-source',x:2,z:-8,width:1.4,isShop:false}];const a=synthetic(f);assert.equal(a.bays.find(B=>B.id==='bay_a0').id,'bay_a0');assert.equal(a.frontages.find(F=>F.buildingId==='wall_a').upperAnchors[0].id,'upper');assert.equal(a.doors.find(D=>D.id==='door-source').width,1.4);
  const unknown=structuredClone(fixture);unknown.facades[0].family='unknown';const b=synthetic(unknown);assert.ok(b.completeness.diagnostics['unknown-family']>0);assert.ok(!b.frontages.some(F=>F.buildingId==='wall_a'));
  const fp=rbFixture(),bad=prepareStreetInput({sides:fixture.sides,records:[{index:0,id:'invented',kit:'tube_old'}],panoSpots:[]},{footprints:fp});assert.ok(bad.completeness.diagnostics['incompatible-record']>0);
 });
 test('explicit family aliases, use/shop/hour/overlay choices and frozen exact sign descriptors',()=>{
  const input=synthetic(),s=createDressingState(input);assert.equal(s.fullProfile,'T3');assert.deepEqual(s.passIds,[1,2,3,4,5,6,7,8]);
  for(const B of input.bays){const C=s.choices[B.id];assert.ok(data.STREET_RULES.ground_uses[C.groundUse]);if(C.shopType)assert.ok(data.STREET_RULES.ground_uses[C.groundUse].shop_types.includes(C.shopType));}
  for(const B of input.bays.filter(B=>s.choices[B.id].shopType)){const sign=addSignDescriptor(s,B);if(!sign)continue;assert.deepEqual(Object.keys(sign),['id','bayId','groupId','cell','shopType','frame','palette','substrate','age','words','blade','size','pose','lit']);assert.ok(Object.isFrozen(sign)&&Object.isFrozen(sign.words)&&Object.isFrozen(sign.pose)&&Object.isFrozen(sign.size));assert.ok(sign.words.secondary===null||typeof sign.words.secondary==='string');assert.ok(Object.keys(data.STREET_SIGN_SYSTEM.frames).includes(sign.frame));assert.ok(Object.hasOwn(data.STREET_SIGN_SYSTEM.palettes,sign.palette));finiteTree(sign);}
  assert.equal(Object.keys(data.STREET_SIGN_SYSTEM.frames).length,9);assert.equal(s.hour,12);
 });
 test('ground/wall, non-shop door, transformed walk/body/pano/canopy clearances and rejection reasons',()=>{
  const i=synthetic(),s=createDressingState(i);const candidate=(id,x,z,more={})=>({id,pass:5,kind:'seat',collection:'seats',side:'31:0:1',cell:'0:-1',pose:{x,y:2,z,yaw:0},bodyFootprint:[[x-.2,z-.2],[x+.2,z-.2],[x+.2,z+.2],[x-.2,z+.2]],...more});
  assert.equal(reservePlacement(s,candidate('ok',1,-7.5)),true);assert.equal(reservePlacement(s,candidate('overlap',1,-7.5)),false);assert.equal(s.rejections.at(-1).reason,'private-occupancy');
  const p=createDressingState(synthetic({nearPano:(x,z,r)=>Math.hypot(x,z)<r}));assert.equal(reservePlacement(p,candidate('pano',1,1)),false);
  const road=createDressingState(synthetic({onCarriage:(x,z)=>z>-5}));assert.equal(reservePlacement(road,candidate('road',1,-4.9)),false);
  assert.equal(reservePlacement(road,candidate('lowcanopy',1,-6,{canopyBottom:2.59,canopyBounds:{x0:0,z0:-6,x1:2,z1:-4}})),false);
  const wall=createDressingState(synthetic({inBuilding:()=>true}));assert.equal(reservePlacement(wall,candidate('wall',1,-8,{wallAttachment:true,pass:3,kind:'sign',collection:'signs'})),true);
  assert.equal(reservePlacement(wall,candidate('body',3,-8)),false);
  const invalid=createDressingState(i);assert.equal(reservePlacement(invalid,candidate('nan',NaN,-6)),false);
 });
 test('atomic quan per-cell caps, zero T0 buckets, nested profiles and finite immutable serialization',()=>{
  const s=createDressingState(synthetic());for(let k=0;k<650;k++){const x=100+(k%100)*.8,z=50+Math.floor(k/100)*2;reservePlacement(s,{id:'q'+String(k).padStart(4,'0'),pass:5,kind:'quan',collection:'seats',cell:'0:0',groupId:'qg'+Math.floor(k/3),pose:{x,y:2,z,yaw:0},bodyFootprint:[[x,z],[x+.1,z],[x+.1,z+.1]],wallAttachment:true});}
  const full=s.occupancy.length,plans=['T3','T2','T2M','T1','T0'].map(p=>finishDressingPlan(s,p));
  assert.ok(plans[0].seats.length<=600&&plans[0].seats.length>0);for(let p=1;p<plans.length;p++){const above=new Map(plans[p-1].seats.map(x=>[x.id,x]));for(const x of plans[p].seats)assert.deepEqual(x,above.get(x.id));}
  assert.equal(plans.at(-1).seats.length,0);assert.equal(plans.at(-1).decals.length,0);assert.equal(plans.at(-1).facades.length,0);assert.equal(s.occupancy.length,full);assert.equal(s.privateOccupancy.size,full);assert.ok(Object.isFrozen(plans[0]));finiteTree(plans[0]);assert.doesNotThrow(()=>JSON.stringify(plans[0]));
  const groups=new Map();for(const q of plans[3].seats)groups.set(q.groupId,(groups.get(q.groupId)||0)+1);for(const n of groups.values())assert.equal(n,3);
 });
 test('real core plan/RB frontage and Node ROADS_DT supplied-side equivalence, elevated/water/dead completeness',()=>{
  needABI();const D=rbData(),G=rbGrid(),table=loadPlanTable(core);assert.equal(table.count,D.nB);assert.equal(typeof G.at,'function');const rec=recordFromPlan(table,D,0);assert.equal(rec.id.startsWith('rb:'),true);assert.ok(rec.footprint.length>=3);
  const node=prepareStreetInput({ROADS_DT,roadIndices:[0],hour:12,panoSpots:[]});assert.ok(node.frontages.length>0&&node.bays.length>0);assert.equal(node.completeness.source.plan,'core-compatible');assert.equal(node.completeness.complete,true);const supplied=prepareStreetInput({sides:node.sides,hour:12,panoSpots:[]});assert.deepEqual(supplied.bays,node.bays);
  const elevatedIndex=[...ELEVATED_RI][0];assert.ok(Number.isInteger(elevatedIndex));const bridge=prepareStreetInput({ROADS_DT,roadIndices:[elevatedIndex],hour:12});assert.ok(bridge.completeness.omissions['elevated-road']>0);assert.equal(bridge.completeness.complete,false);
  const wet=prepareStreetInput({ROADS_DT,roadIndices:[0],isWater:()=>true,hour:12,panoSpots:[]});assert.ok(wet.completeness.omissions['water-bay']>0);assert.ok(wet.sides.every(S=>S.ok.every(n=>n===0)));
  const missing=prepareStreetInput({ROADS_DT:null,groundHeightNoDeck:null,isWater:null,ELEVATED_RI:null},{footprints:null});assert.equal(missing.completeness.complete,false);assert.ok(missing.completeness.essentialMissing.includes('RB'));assert.ok(missing.completeness.essentialMissing.includes('ROADS_DT'));
 });
 test('shuffle cells and shard canonical synthetic/real-road plan over 1/2/4 worker_threads',async()=>{
  for(const mode of ['synthetic','road']){
   const main=hashRun(mode),cells=[...new Set(main.input.bays.map(B=>B.cell))].reverse();assert.equal(sha(main),sha(hashRun(mode,cells)));
   for(const count of [1,2,4]){
    const chunks=Array.from({length:count},()=>[]);cells.forEach((c,i)=>chunks[i%count].push(c));
    const plans=await Promise.all(chunks.map(c=>new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{mode,cells:c}});w.once('message',x=>resolve(x.plan));w.once('error',reject);w.once('exit',code=>{if(code)reject(Error('worker '+code));});})));
    const merged={...main,decals:plans.flatMap(p=>p.decals).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0).map((x,seq)=>({...x,seq}))};assert.equal(sha(main),sha(merged),mode+' workers='+count);
   }
  }
 });
}
