await import('./net/register.mjs');
import {envSkip,gitHas} from './helpers/env_gate.mjs';
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {spawnSync}=await import('node:child_process');
const {fileURLToPath}=await import('node:url');
const F=await import('../tools/qa/centralstrip/fixture.mjs');
const {beforeHvt1Props}=await import('./hvt1_oracles.mjs'); // HVT1 owner gate clearance; exact base recovery tested separately.
// NQFENCE1 item 3: undo only the two reviewed lot-claim lines; the original
// immutable producer hash remains unchanged (nqfence1_provenance checks 32ef7417).
const beforeNqfence1Citygen=s=>s.replace("import { lotFootprintBlocked } from './lot_clearance.js'; // NQFENCE1: exact lot exclusion.\n",'').replace("    if (lotFootprintBlocked(pts)) { D.dead[b] = 1; st.deadClaim++; continue; } // NQFENCE1: even a narrow intrusion blocks N1.\n",'');
if(!process.env.PARK1_WORLD_CHILD){
 for(const tier of [1,3])test('PARK1 installed world T'+tier,()=>{
  const env={...process.env,HP_TIER:String(tier),PARK1_WORLD_CHILD:'1'};delete env.NODE_TEST_CONTEXT;
  const r=spawnSync(process.execPath,['--test',fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:160000,maxBuffer:16<<20});
  assert.equal(r.status,0,r.stdout+'\n'+r.stderr);
  for(const line of r.stdout.split('\n'))if(line.includes('PARK1_'))process.stdout.write(line+'\n');
 });
}else{
 if(process.env.PARK1_BASE_PROBE){
  const {register}=await import('node:module');
  const old=spawnSync('git',['show','85378188b62810f8abdefee4b7b9a054b460174b:js/lm/centralstrip.js'],{cwd:fileURLToPath(new URL('../',import.meta.url)),encoding:'utf8',timeout:10000,maxBuffer:1<<20});
  assert.equal(old.status,0,'immutable park control producer');
  const loader="let source;export function initialize(s){source=s}export async function load(url,ctx,next){return url.endsWith('/js/lm/centralstrip.js')?{format:'module',source,shortCircuit:true}:next(url,ctx)}";
  register('data:text/javascript,'+encodeURIComponent(loader),{data:old.stdout});
 }
 const {fullWorld,census}=await import('../tools/qa/centralstrip/world_fixture.mjs');
 const f=await fullWorld(),w=f.world,p=w.trienlamPark;
 const {outsideTreeHash}=await import('../tools/qa/centralstrip/tree_hash.mjs');
 const outsidePark=records=>records.filter(r=>{
  const ring=[[-368,162],[-314,151],[-301,207],[-355,218]];let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){const a=ring[j],b=ring[i];if((a[1]>r.z)!==(b[1]>r.z)&&r.x<(b[0]-a[0])*(r.z-a[1])/(b[1]-a[1])+a[0])inside=!inside;}
  return !inside;
 });
 const ledger=()=>({census:census(f),outsidePark:{count:outsidePark(w.trees.recs).length,hash:outsideTreeHash(outsidePark(w.trees.recs))},landmarks:Object.fromEntries(Object.entries(w.lmProc.built).map(([key,v])=>[key,{tris:v.tris,calls:v.meshes}]))});
 const installed=ledger(); // Capture before the night-registry test adds its shared pools.
 if(process.env.PARK1_BASE_PROBE){
  assert.equal(p,undefined,'control uses the park-free pinned producer');
  console.log('PARK1_BASE '+JSON.stringify(installed));
 }else{
 test('park is actually installed and the two sidewalk approaches are capsule-walkable',()=>{
  assert.ok(p,'PARK1 rear park absent in the production world');
  let samples=0;
  for(const path of p.paths)for(let i=1;i<path.points.length;i++){
   const a=path.points[i-1],b=path.points[i],len=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.ceil(len/.25),nx=-(b[1]-a[1])/len,nz=(b[0]-a[0])/len;
   for(let j=0;j<=n;j++)for(const offset of [-.6,0,.6]){
    const x=a[0]+(b[0]-a[0])*j/n+nx*offset,z=a[1]+(b[1]-a[1])*j/n+nz*offset,pos={x,z};
    w.resolveCollisions(pos,.35);assert.ok(Math.hypot(pos.x-x,pos.z-z)<1e-5,'blocked park route '+JSON.stringify({x,z}));
    assert.ok(Math.abs(w.footSurfaceY(x,z,2)-2)<=.28,'path stays on supported ground');samples++;
   }
  }
  for(const {point:[x,z]}of p.entries)assert.ok(w.roadNet.surfaceAt(x,z)>=.24,'entry reaches a sidewalk');
  assert.ok(p.surfaces.paths.triangles>0&&p.surfaces.lawns.triangles>0);
  assert.equal(w.trees.recs.filter(t=>t.src===1911).length,12);
  assert.ok(p.solids.every(c=>c.r<=.31));
  console.log('PARK1_PATH '+JSON.stringify({tier:+process.env.HP_TIER,samples,radius:.35,clearWidth:1.9,spacing:.25}));
 });
 test('real night registry discovers all ten globe-cluster lamps',async()=>{
  assert.ok(p,'PARK1 park missing');
  const {createDayNight}=await F.production('js/daynight.js');createDayNight(f.scene,w);
  for(const [x,z]of p.lamps)assert.ok(w.handLampHeads.some(h=>Math.hypot(h.x-x,h.z-z)<.12&&h.y>5.8),'unregistered night lamp '+[x,z]);
  const pools=f.scene.getObjectByName('night_lamp_pools');assert.ok(pools?.isInstancedMesh);
  assert.ok(f.scene.getObjectByName('night_place_bulbs'),'existing halo batch');
 });
 test('exhibition, flower kiosks, named gardens, and pinned world producers stay unchanged',{
  skip:envSkip('PARK1_BASE',{missing:gitHas('85378188b62810f8abdefee4b7b9a054b460174b:js/world.js')?[]:['pinned hotfix base'],owner:'PARK1',hint:'fetch the task base before running byte-preservation checks'})
 },async()=>{
  assert.ok(p,'PARK1 park missing');
  const {createHash}=await import('node:crypto'),{readFileSync}=await import('node:fs');const {beforeThcsnq1World}=await import('./thcsnq1_oracles.mjs'),{beforeLmsign1}=await import('./lmsign1_oracles.mjs');
  const root=fileURLToPath(new URL('../',import.meta.url)),hash=x=>createHash('sha256').update(x).digest('hex');
  for(const name of ['js/world.js','js/citygen.js','js/props.js','js/mapdata.js','js/lm/index.js','js/lm/kit.js','js/lm/trienlam.js','js/lm/quanhoa.js','js/lm/lechan.js','js/lm/nhaken.js']){
   const old=spawnSync('git',['show','85378188b62810f8abdefee4b7b9a054b460174b:'+name],{cwd:root,maxBuffer:32<<20,timeout:10000});
   // FLAGGAME (owner 19/11): kit dimensions only; exact block replay is in hf1811_repin_provenance.test.mjs.
   if(name==='js/lm/kit.js')assert.equal(hash(old.stdout),'b3384002d7192817abce7bffbe535882075d67263118bdf05c4e8d57c1fd536b');
   const expected=name==='js/lm/kit.js'?'a19ca5eaa092376d04f24691bf25d5d5dcfc891653b5edca27ffa524e523e456':hash(old.stdout);
   assert.equal(old.status,0);const now=readFileSync(new URL('../'+name,import.meta.url));assert.equal(hash(name==='js/citygen.js'?beforeNqfence1Citygen(now.toString('utf8')):name==='js/world.js'?beforeThcsnq1World(now.toString('utf8')):name==='js/props.js'?beforeHvt1Props(now.toString('utf8')):name.startsWith('js/lm/')?beforeLmsign1(name.slice(6,-3),now.toString('utf8')):now),expected,name+' outside PARK1 stays byte-identical'); // INT-NIGHT: remove only the reviewed THCSNQ1 hook first (tests/thcsnq1_oracles.mjs provenance)
  }
  assert.equal(w.lmMasses.filter(m=>m.key==='trienlam').length,1);
  assert.ok(!w.lmMasses.some(m=>/park1|trienlam_park/.test(m.key||'')),'lawns have no broad building solid');
 });
 test('PARK1 oracle provenance: only approved parcel trees and bounded static costs differ from the pinned producer',{
  skip:envSkip('PARK1_ORACLE',{missing:gitHas('85378188b62810f8abdefee4b7b9a054b460174b:js/lm/centralstrip.js')?[]:['pinned hotfix base'],owner:'PARK1',hint:'fetch the task base for the exact producer control'})
 },async()=>{
  assert.ok(p,'PARK1 park missing');
  const env={...process.env,PARK1_BASE_PROBE:'1'};delete env.NODE_TEST_CONTEXT;
  const control=spawnSync(process.execPath,[fileURLToPath(import.meta.url)],{env,encoding:'utf8',timeout:90000,maxBuffer:16<<20});
  assert.equal(control.status,0,control.stdout+'\n'+control.stderr);
  const old=JSON.parse(control.stdout.split('\n').find(s=>s.startsWith('PARK1_BASE ')).slice(11)),now=installed;
  assert.deepEqual(now.outsidePark,old.outsidePark,'every tree outside the approved park retains order, shape and count');
  assert.deepEqual(now.landmarks,old.landmarks,'all landmark geometry and draw ledgers stay identical');
  assert.deepEqual(now.census.traffic,old.census.traffic,'road marking buffers and signals stay identical');
  assert.equal(now.census.updaters,old.census.updaters);assert.equal(now.census.vegetation.calls,old.census.vegetation.calls);
  const {readFileSync}=await import('node:fs');
  const oracleSource=readFileSync(new URL('./centralstrip_integration.test.mjs',import.meta.url),'utf8');
  const allowances=JSON.parse(oracleSource.match(/const PARK1_DELTA = (.+);/)[1]),d=allowances[process.env.HP_TIER];
  assert.equal(now.census.outsideTrees.count,old.census.outsideTrees.count);
  assert.equal(now.census.outsideTrees.hash,d.hash);
  assert.equal(now.census.vegetation.triangles-old.census.vegetation.triangles,d.vegetation);
  assert.equal(now.census.wholeScene.triangles-old.census.wholeScene.triangles,d.triangles);
  assert.equal(now.census.wholeScene.calls-old.census.wholeScene.calls,d.calls);
  assert.ok(d.calls<=5&&d.triangles<25000,'bounded park cost');
  assert.equal(now.census.vegetation.trees-old.census.vegetation.trees,5,'twelve shade trees replace seven interior trees');
  // Exercise the historical assertion against this task's immutable control;
  // its older CVH fixture has a separate, pre-existing whole-scene cap failure.
  const marker="test('outside installed tree hashes, vegetation budgets and whole-scene costs',()=>{";
  const start=oracleSource.indexOf(marker),end=oracleSource.indexOf('\n });',start);
  assert.ok(start>=0&&end>start);
  const check=new Function('assert','now','base','process','console','w','PARK1_DELTA',oracleSource.slice(start+marker.length,end));
  const verify=value=>check(assert,value,old.census,process,{log(){}},w,allowances);
  verify(now.census);
  for(const field of ['triangles','calls']){
   const vegetation=structuredClone(now.census);
   vegetation.vegetation[field]=old.census.vegetation[field]+(field==='triangles'?d.vegetation:0)+1;
   assert.throws(()=>verify(vegetation),{code:'ERR_ASSERTION'},'vegetation '+field+' beyond approved allowance');
   const whole=structuredClone(now.census);
   whole.wholeScene[field]=old.census.wholeScene[field]+d[field]+(field==='calls'?2:+process.env.HP_TIER===1?6000:14000)+1;
   assert.throws(()=>verify(whole),{code:'ERR_ASSERTION'},'whole scene '+field+' beyond approved allowance');
  }
  const missing=structuredClone(now.census);missing.outsideTrees.count--;
  assert.throws(()=>verify(missing),{code:'ERR_ASSERTION'},'outside tree count remains pinned');
  console.log('PARK1_PROVENANCE '+JSON.stringify({tier:+process.env.HP_TIER,outsidePark:now.outsidePark,delta:d}));
 });
 }
}
