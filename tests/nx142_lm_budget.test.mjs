// D6CORE1: owner 20/11: D6 corridor section and central stair; census.json sum check.
import test from 'node:test';
// INTEG2: base 74882c498 (8844/8898/20220/23708 T0/T1/T2/T3, 6 calls) + NQFINAL d5c6fe756 Stage 1 (+49/+49/+61/+61) + NQFENCE1 abd896d2 (+549/+549/+613/+613, calls +1) + NQROOF1 ae9bd3d4c (-51/-51/-43/-43) + STAIRCAM1 5c6e475e5 (+120/+120/+372/+372) = 9511/9565/21223/24711, 7 calls (no windows, mac/INTEG2 04668286d); + NQWIN2 fe6ec1825 (+2864/+2864/+7259/+7259, calls +1 shared opaque opening atlas) - 105 (D2 street bay walls stop at NQROOF1's parapet face at 7.82 m, one owner per plane) + 239/239/377/377 (N124 shaded-ochre upper veranda wall restored around the new D7/D8 screens) - 4 (room 23 plate aliased to its own D7 door, old J1 door card removed) = 12505/12559/28750/32238; 8 calls. owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; T1 cap 12559 + 150 = 12709, T3 cap 32238 + 500 = 32738.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../',import.meta.url));
const SELF = fileURLToPath(import.meta.url);
const KEYS = ['ubnd','rap78','thcsnq','thcstp','bvviettiep'];
// Producer measurements, not target-derived baselines. Native pre-freeze GPU
// inventory in NX142's --gpu lane must independently confirm all removals.
const NEW = {3:{ubnd:5355,rap78:60,thcsnq:1058,thcstp:100,bvviettiep:2955},1:{ubnd:3961,rap78:60,thcsnq:754,thcstp:100,bvviettiep:2585}}; // THCSNQ1 measured street gates
// THCSNQ2 replaces the measured 108-triangle BASE builder and retires exactly
// one installed flame tree. Other allocations/removal credits remain their own.
const THCS_BASE = {3:108,1:108}, THCS_DELTA = {3:950,1:646}; // THCSNQ1: 1058/754 minus the same historical base
// Hospital 5146 supersedes the producer's 5029 ceiling: NX142's unchanged-base
// pre-freeze inventory includes its 117-triangle far copy (gpu/base-T*-cold.json).
const REMOVED = {ubnd:{tris:5500,meshes:53},rap78:{tris:60,meshes:5},thcsnq:{tris:188,meshes:7},thcstp:{tris:188,meshes:7},bvviettiep:{tris:5146,meshes:11}};
// INTEG2: the thptnq hard row 25000/9000/6 -> 32365/12474/8 is the owner 19/11 decision (campus shell integrity fixes incl. the NQWIN2 windows: final T1 12559 + 150, T3 32238 + 500; owner 19/11: windows per photos; NQWIN2 timing +0.15 ms worst; +1 inward boundary material, +1 opening atlas). Every other row is byte-identical.
const OLD_BUDGETS = {nhnn:{3:45000,1:16000,calls:5},thptnq:{3:36145,1:15870,calls:8},quanhoa:{3:10000,1:4000,calls:6},nhahat:{3:24000,1:9000,calls:9},ga:{3:24000,1:13000,calls:6},nhaken:{3:6000,1:2200,calls:6}};
const OLD_COUNTS = {3:{svd_lachtray:[14795,4],baotang:[37393,5],dennghe:[15386,4],dentamky:[12002,6],dinhhk:[22799,6],lechan:[23412,5],trienlam:[21390,6],nhatho:[33509,7],buudien:[13870,6],chuahang:[33119,6]},1:{svd_lachtray:[3473,3],baotang:[11689,6],dennghe:[8298,4],dentamky:[6195,6],dinhhk:[8725,6],lechan:[5760,6],trienlam:[7404,6],nhatho:[13577,7],buudien:[7029,6],chuahang:[11759,6]}};
// HOANBIEN published index counts, independently captured before this oracle
// update. Includes every merged plant and both road-paint meshes; no removal.
const HOANBIEN_COUNTS = {3:9983,1:4963};
// CVHKHU2 independent producer index census, including square palms and all props.
const CVHKHU2_COUNTS={3:{viettiep:1341,cvhkhu:8747},1:{viettiep:1213,cvhkhu:6415}};

async function measure() {
  await import('./net/register.mjs');
  const T = await import('three');
  const r = await import('../js/lm/registry.js');
  const {makeCtx,TARGETS} = await import('../js/lm/index.js');
  const {initKit} = await import('../js/lm/kit.js');
  const {groundHeightNoDeck} = await import('../js/terrain.js');
  const {LM} = await import('../js/mapdata.js');
  const {resolveCamera} = await import('../tools/qa/gfx/golden_lib.mjs');
  const tier = +process.env.HP_TIER, modules = {}, matrix = [], bounds = {};
  const names = [...new Set([...Object.keys(r.LM_MODULES).filter(k=>r.LM_MODULES[k]),...KEYS])];
  // Count trees actually queued by the integration hook, not the producer's
  // unfiltered proposal. That hook is separately checked in all three modes.
  const hook = spawnSync(process.execPath,['--import','./tests/net/register.mjs','tests/lm/nx142_wave3_register.test.mjs','--hook-probe'],
    {cwd:ROOT,env:process.env,encoding:'utf8',timeout:60000,maxBuffer:8<<20});
  assert.equal(hook.status,0,hook.stdout+'\n'+hook.stderr);
  const queued = JSON.parse(hook.stdout.split('\n').find(s=>s.startsWith('NX142_HOOK ')).slice('NX142_HOOK '.length)).plants;
  assert.equal(queued.length,1,'THCS0 / Tran Phu1 in the actual opt-in hook');
  assert.ok(queued.every(([kind,,,options])=>kind==='phuong'&&options.variant===0&&options.exact===1));
  const flames = queued.length*(tier===3?1056:562);
  for (const name of names) {
    const world = {lmMasses:[],facadeMats:[],roadNet:null}; initKit(world);
    const {k,pend} = makeCtx(name,TARGETS[name]||{key:name,title:name},{world,LAND_H:2,groundHeightNoDeck},null);
    const mod = (await import('../js/lm/'+name+'.js')).default;
    await mod.build(k);
    if(name==='hoanbien')assert.equal(pend.plants.length,0,'Ho An Bien plants are charged in its emitted buffers');
    if(name==='ubnd') {
      const sign = [...pend.builders[0].bufs.values()].find(b=>b.mk==='sign');
      const bottom = Math.min(...sign.p.filter((_,i)=>i%3===1))-k.F.y0;
      assert.ok(bottom>9,'UBND sign clears both the 9m poles and 8.8m flags');
    }
    let geometryTris=0,calls=0,tris=0; const box = new T.Box3();
    for (const B of pend.builders) for (const b of B.bufs.values()) if(b.i.length) {
      calls++; tris+=b.i.length/3;
      if(name!=='nhahat'||b.mk!=='nh_banners')geometryTris+=b.i.length/3;
      for(let i=0;i<b.p.length;i+=3)box.expandByPoint(new T.Vector3(b.p[i],b.p[i+1],b.p[i+2]));
    }
    modules[name]={geometryTris,calls,tris};
    if(KEYS.includes(name)) {
      assert.equal(geometryTris,NEW[tier][name],name+' producer geometry');
      if(name==='thcsnq')assert.ok(geometryTris-REMOVED[name].tris<=(tier===3?1860:580),'THCSNQ2 explicit own-replacement allowance');
      else assert.ok(geometryTris<=REMOVED[name].tris,name+' only its own removed triangles');
      assert.ok(calls<=REMOVED[name].meshes,name+' pre-freeze mesh calls');
      bounds[name]=box;
    }
  }
  const golden=JSON.parse(fs.readFileSync(path.join(ROOT,'tools/qa/gfx/golden_scenes.json')));
  for(const scene of golden.scenes)for(const camKey of ['walk','bike','high'])for(const [render,profile]of Object.entries(golden.renders))for(const condition of ['main','variant']) {
    const cameraData={...scene.cameras[camKey],...scene.cameras[camKey].renders?.[render]};
    const pose=resolveCamera({...scene,cameras:{[camKey]:cameraData}},camKey,LM), ground=groundHeightNoDeck(pose.eye[0],pose.eye[2]);
    pose.eye[1]+=ground;pose.target[1]+=ground;
    const camera=new T.PerspectiveCamera(pose.fov,profile.width/profile.height,.1,16000);
    camera.position.fromArray(pose.eye);camera.lookAt(...pose.target);camera.updateMatrixWorld(true);
    const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
    matrix.push({scene:scene.id,cam:camKey,render,condition,eye:pose.eye,target:pose.target,fov:pose.fov,near:camera.near,far:camera.far,
      projection:camera.projectionMatrix.toArray(),intersects:KEYS.filter(k=>frustum.intersectsBox(bounds[k]))});
  }
  console.log('NX142_CPU '+JSON.stringify({tier,modules,flames,queued,matrix,bounds:Object.fromEntries(KEYS.map(k=>[k,{min:bounds[k].min.toArray(),max:bounds[k].max.toArray()}]))}));
  assert.deepEqual(Object.keys(r.LM_BUDGETS).sort(),names.slice().sort(),'budget keys equal all 19 inventory registrations');
  for(const [name,b]of Object.entries(OLD_BUDGETS))assert.deepEqual(r.LM_BUDGETS[name],b,'existing hard rows including the NHAKEN2 allocation unchanged');
  for(const [name,m]of Object.entries(modules))if(!OLD_BUDGETS[name]) {
    if(name==='thcsnq'){
      assert.deepEqual(r.LM_BUDGETS.thcsnq,{3:2048,1:768,calls:6},'THCSNQ2 sole registry row carve');
      assert.equal(m.geometryTris-THCS_BASE[tier],THCS_DELTA[tier],'independent measured THCS replacement delta');
      assert.ok(m.calls<=6);continue;
    }
    if(name==='viettiep'||name==='cvhkhu'){
      assert.deepEqual(r.LM_BUDGETS[name],name==='viettiep'?{3:9000,1:3500,calls:6}:{3:18000,1:6500,calls:6},'CVHKHU2 fixed owner allocation');
      assert.equal(m.tris,CVHKHU2_COUNTS[tier][name],'independent CVHKHU2 buffer census');
      assert.equal(m.geometryTris,CVHKHU2_COUNTS[tier][name]);
      assert.ok(m.calls<=6);continue;
    }
    if(name==='gear_kiosk'){
      assert.deepEqual(r.LM_BUDGETS.gear_kiosk,{3:650,1:92,calls:4},'ACTGEAR3 owner kiosk allocation');
      assert.deepEqual(m,{geometryTris:tier===3?616:88,calls:4,tris:tier===3?616:88});continue;
    }
    if(name==='hoanbien'){
      assert.deepEqual(r.LM_BUDGETS.hoanbien,{3:14000,1:5000,calls:6},'fixed Ho An Bien allocation within settled global caps');
      assert.equal(m.tris,HOANBIEN_COUNTS[tier],'independent Ho An Bien published index count');
      assert.equal(m.geometryTris,HOANBIEN_COUNTS[tier]);assert.equal(m.calls,6);
      assert.ok(m.tris<=(tier===3?14000:5000));continue;
    }
    const t3=NEW[3][name]??OLD_COUNTS[3][name][0],t1=NEW[1][name]??OLD_COUNTS[1][name][0];
    const calls=KEYS.includes(name)?({ubnd:6,rap78:3,thcsnq:4,thcstp:4,bvviettiep:6}[name]):Math.max(OLD_COUNTS[3][name][1],OLD_COUNTS[1][name][1]);
    if(name==='bvviettiep'){const row=r.LM_BUDGETS[name];assert.ok(t3<=row[3]&&t1<=row[1]&&calls<=row.calls,name+' within NYAf row');continue;}
    assert.deepEqual(r.LM_BUDGETS[name],{3:Math.ceil(t3*1.05),1:Math.ceil(t1*1.05),calls:Math.ceil(calls*1.05)},name+' measured five percent row');
    assert.ok(m.geometryTris<=r.LM_BUDGETS[name][tier]);assert.ok(m.calls<=r.LM_BUDGETS[name].calls);
  }
  assert.equal(matrix.length,96,'all C1-C8 x three cameras x render/override x two conditions');
  const affected=KEYS.filter(k=>matrix.some(row=>row.intersects.includes(k)));
  assert.deepEqual(affected,KEYS,'all candidate bounds intersect golden frusta; no matching Gate B approval supplied');
  assert.deepEqual(r.LM_OPT_IN,affected,'derive activation from complete matrix');
  const NHAKEN2H_DELTA={3:632,1:920}, NQCLOCK_DELTA={3:200,1:-60}, NQCAMPUS4_DELTA={3:20679,1:7932}; // Owner B3 + NQCAMPUS4C + TRONG1F + NQGATE1 decisions 1/4 (+4231 T3 / +111 T1); caps unchanged. RIDGE1 (owner 19/11, bar floating over the gate roof): 9 floating ridge caps on pyramid hips removed, -36 T3 / -4 T1 (8655->8619, 1063->1059; tests/nqcampus4c_detail.test.mjs pins the campus count itself). NQLINK1 478ce2a40..eadc3dae4 (merge 590559ab7, docs/NQLINK1_REPORT.md): two-storey D7-J1-D6 corridor link, +123 T3 / +51 T1 (8619->8742, 1059->1110); caps and draw calls unchanged.
  const LTOVAL1_DELTA={3:-184,1:-168};
  const total=Object.values(modules).reduce((n,m)=>n+m.tris,0);
  const cvh=(modules.viettiep?.tris||0)+(modules.cvhkhu?.tris||0), cvhMeasured=modules.viettiep?Object.values(CVHKHU2_COUNTS[tier]).reduce((a,b)=>a+b,0):0;
  assert.equal(cvh,cvhMeasured,'own measurement independent of upstream subtotal');
  assert.ok(cvh<=(tier===3?27000:9433),'package capped by independently measured BASE headroom');
  assert.equal(total-modules.gear_kiosk.tris-modules.hoanbien.tris-THCS_DELTA[tier]-cvh,tier===3?291416+NHAKEN2H_DELTA[3]+852+NQCLOCK_DELTA[3]+NQCAMPUS4_DELTA[3]+LTOVAL1_DELTA[3]:125988+NHAKEN2H_DELTA[1]+20+NQCLOCK_DELTA[1]+NQCAMPUS4_DELTA[1]+LTOVAL1_DELTA[1],'preserve upstream module subtotal');
  assert.equal(total,(tier===3?291416+NHAKEN2H_DELTA[3]+852+NQCLOCK_DELTA[3]+NQCAMPUS4_DELTA[3]+LTOVAL1_DELTA[3]:125988+NHAKEN2H_DELTA[1]+20+NQCLOCK_DELTA[1]+NQCAMPUS4_DELTA[1]+LTOVAL1_DELTA[1])+HOANBIEN_COUNTS[tier]+THCS_DELTA[tier]+cvhMeasured+modules.gear_kiosk.tris,'CVHKHU2 plus Ho An Bien allocation plus measured THCS replacement');
  assert.deepEqual(r.LM_TOTAL_BUDGETS,{3:340000,1:142000});
  assert.ok(total+flames<=r.LM_TOTAL_BUDGETS[tier],`T${tier} all-opt-in modules + queued flames ${total+flames} <= ${r.LM_TOTAL_BUDGETS[tier]}`);
  const delta=KEYS.reduce((n,k)=>n+modules[k].geometryTris-REMOVED[k].tris,0)+flames;
  const active=r.lmActiveList().map(([k])=>k);
  assert.equal(active.filter(k=>k==='hoanbien').length,1,'default adds Ho An Bien exactly once');
  assert.ok(KEYS.every(k=>!active.includes(k)),'default has zero new geometry or removal credit');
  assert.ok(flames<=(tier===3?2112:1124),'aggregate flame ledger retains the SPECCHK ceiling');
  assert.ok(delta<=0,`T${tier} all-opt-in world delta ${delta} tris including actual queued flame trees`);
  console.log('NX142_LEDGER '+JSON.stringify({tier,flames,delta,total:total+flames}));
}

if(process.argv.includes('--measure'))await measure();
else for(const tier of [3,1])test(`NX142 T${tier}: measured registry budgets, flame ledger and full golden-frustum opt-in matrix`,()=>{
  const r=spawnSync(process.execPath,['--import','./tests/net/register.mjs',SELF,'--measure'],{cwd:ROOT,env:{...process.env,HP_TIER:String(tier)},encoding:'utf8',timeout:90000,maxBuffer:8<<20});
  assert.equal(r.status,0,r.stdout.split('\n').filter(s=>!s.startsWith('NX142_CPU ')).join('\n')+'\n'+r.stderr);
});

// NQROOMS2 owner census: c56fea63b +2370 T0/1, +2212 T2/3, +0 calls; caps measured +150/+500. Exact source undo and sum: tools/qa/nqrooms2/{oracles.mjs,census.json}.
