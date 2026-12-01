await import('../net/register.mjs');
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

const hallURL = new URL('../../js/nq/rooms/hoi_truong.js', import.meta.url);
const hall = await import(hallURL.href).catch(error => {
  if (error.code === 'ERR_MODULE_NOT_FOUND' && error.url === hallURL.href) return null;
  throw error;
});
const {validateCell} = await import('../../js/nq/contract.js');
const {measure} = await import('../../js/nq/kit.js');
const {ROOM_BUDGETS} = await import('../../js/shared/interior.js');
const {scanBrandText} = await import('../../tools/ci_brand_grep.mjs');
const {scanJsLiterals} = await import('../../tools/check_i18n_js.mjs');
const {scanContentPairs} = await import('../../tools/check_i18n_content.mjs');
const THREE = await import('three');
const data = hall?.cellData() ?? null;
const stage = data?.rects.find(r => r.id === 'stage') ?? {x:0,z:2,w:4,d:8,o:{h:.8}};
const cx = stage.x + stage.w / 2, cz = stage.z + stage.d / 2;
const stageHeight = hall?.stageHeight ?? (() => 0);
const seatCount = data?.seats.length ?? 0;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');
const source = file => readFileSync(new URL('../../' + file, import.meta.url), 'utf8');
const factory = () => {
  const operations = [];
  return {operations, create() {
    const drawn=[];
    const record=operation=>{operations.push(operation);drawn.push(operation);};
    const context = new Proxy({}, {
      get(target, key) {
        if (key in target) return target[key];
        if (key === 'measureText') return text => ({width:String(text).length * 14});
        if (key === 'createLinearGradient') return () => ({addColorStop(){}});
        return (...args) => record([key,...args]);
      },
      set(target,key,value) {target[key]=value;record(['set',key,value]);return true;}
    });
    return {width:0,height:0,operations:drawn,getContext:() => context};
  }};
};
function build(options = {}) {
  assert.ok(hall, 'hall module is required');
  return hall.buildCell({tier:1,now:() => 0,...options});
}

test('NQ04 stage height is 0.8 at stage centre and climbs ≤0.3 per cell along the steps', () => {
  assert.equal(stageHeight(cx,cz), .8);
  const steps = data.rects.filter(r => r.prop === 'stage_steps');
  assert.equal(steps.length,2);
  for (const step of steps) {
    assert.ok(step.d >= .75);
    const x = step.x + step.w / 2;
    const sign = step.z < stage.z ? 1 : -1;
    const entry = sign > 0 ? step.z : step.z + step.d;
    const path = Array.from({length:Math.round(step.d / .25) + 3}, (_,i) => ({x,z:entry + sign * (i - 1) * .25}));
    assert.equal(stageHeight(path[0].x,path[0].z),0);
    assert.equal(stageHeight(path.at(-1).x,path.at(-1).z),.8);
    for (let i=1;i<path.length;i++) {
      assert.ok(Math.abs(stageHeight(x,path[i].z)-stageHeight(x,path[i-1].z)) <= .3 + 1e-9);
      assert.equal(hall.canStep(path[i-1],path[i]),true,JSON.stringify(path[i]));
      assert.equal(hall.canStep(path[i],path[i-1]),true,JSON.stringify(path[i]));
    }
  }
  assert.equal(hall.canStep({x:4.125,z:6},{x:3.875,z:6}),false,'solid front apron');
  assert.equal(hall.canStep({x:3.875,z:6},{x:4.125,z:6}),false,'no drop off apron');
  assert.equal(hall.canStep({x:-1,z:6},{x:1,z:6}),false);
  assert.equal(hall.canStep({x:4.625,z:1.8},{x:4.375,z:1.8}),false,'solid proscenium post');
});

test('NQ04 has 96 accessible folding seats and routes to every action and stage', () => {
  assert.equal(seatCount,96);
  assert.equal(data.W,18); assert.equal(data.D,12); assert.equal(data.H,6);
  const entry = data.pointsOut.find(p => p.id === 'to_hanh_lang');
  assert.equal(entry.act,'cell_link'); assert.equal(entry.o.to,'nq_hanh_lang');
  assert.equal(new Set(data.seats.map(s => s.o.row)).size,8);
  for (let row=0;row<8;row++) assert.equal(data.seats.filter(s => s.o.row === row).length,12);
  for (const seat of data.seats) {
    assert.ok(seat.o.access,seat.id);
    assert.equal(hall.reachable(entry,seat.o.access),true,seat.id);
    assert.ok(Math.hypot(seat.x-seat.o.access.x,seat.z-seat.o.access.z) <= .65);
  }
  for (const id of ['watch_show','mc_spot']) {
    const point = data.pointsOut.find(p => p.id === id);
    assert.ok(point); assert.equal(hall.reachable(entry,point),true,id);
    assert.ok(point.o.label.vi && point.o.label.en);
  }
  assert.equal(data.pointsOut.find(p => p.id === 'mc_spot').o.teacherId,'nq_t03');
  assert.equal(hall.reachable(entry,{x:cx,z:cz}),true);
  assert.equal(hall.reachable(entry,{x:0,z:0}),false);
  assert.equal(hall.reachable(null,entry),false);
  assert.ok(Object.isFrozen(data) && Object.isFrozen(data.seats[0].o.access));
});

test('NQ04 contract accepts the hall and rejects bounds, duplicate id and missing translation mutants', () => {
  assert.ok(data); assert.deepEqual(validateCell(data),{ok:true,errors:[]});
  for (const mutate of [
    cell => {cell.rects[0].x=cell.W+1;},
    cell => {cell.seats[1].id=cell.seats[0].id;},
    cell => {delete cell.pointsOut[0].o.label.en;}
  ]) {
    const mutant=structuredClone(data);mutate(mutant);
    assert.equal(validateCell(mutant).ok,false);
  }
});

test('NQ04 injected clock drives linear curtains, reversible transitions and the three light states', () => {
  let time=10000;
  const cell=build({now:() => time});
  try {
    assert.equal(cell.info.showState,'idle'); assert.equal(cell.info.curtain,0);
    assert.deepEqual(cell.info.lights,{house:1,stage:0});
    for(const value of ['interval',null,undefined,1,{}, {toString:()=> 'show'}])assert.throws(() => cell.setShowState(value),TypeError);
    cell.setShowState('preshow'); assert.deepEqual(cell.info.lights,{house:.5,stage:.2});
    cell.setShowState('show');
    time+=1250;cell.update();assert.equal(cell.info.curtain,.5);
    assert.deepEqual(cell.info.lights,{house:.15,stage:1});
    time+=1250;cell.update();assert.equal(cell.info.curtain,1);
    const curtains=[];cell.group.traverse(o=>{if(o.userData.nqCurtain)curtains.push(o);});
    assert.equal(curtains.length,2);
    for (const curtain of curtains) assert.ok(Math.abs(curtain.scale.z-.18)<1e-9);
    cell.setShowState('show');time+=1000;cell.update();
    assert.equal(cell.info.showTime,3.5,'repeated state delivery keeps the current choreography time');
    cell.setShowState('idle');
    time+=625;cell.update();assert.equal(cell.info.curtain,.75);
    cell.setShowState('show');
    time+=625;cell.update();assert.equal(cell.info.curtain,1,'constant opening speed after reversal');
    assert.ok(cell.group.getObjectByName('nq_house_light').intensity>0);
    assert.ok(cell.group.getObjectByName('nq_stage_light').intensity>0);
  } finally {cell.dispose();}
});

test('NQ04 timeline is preshow [0,5s), show [5,65s), idle from 65s', () => {
  assert.ok(hall);
  for (const [ms,state,tSec,complete] of [[-1,'idle',0,false],[0,'preshow',0,false],[4999,'preshow',0,false],[5000,'show',0,false],[35000,'show',30,false],[64999,'show',59.999,false],[65000,'idle',60,true],[90000,'idle',60,true]]) {
    assert.deepEqual(hall.showTimeline(1000,1000+ms),{state,tSec,complete},String(ms));
  }
  assert.throws(()=>hall.showTimeline(NaN,0),TypeError);
});

test('NQ04FU room-owned house lights and audience materials dim and restore at every tier', t => {
  for(const tier of [0,1,2,3]) {
    const cell=build({tier}),scene=new THREE.Scene(),external=new THREE.AmbientLight('#ffffff',.77);
    scene.add(cell.group,external);
    try {
      const audience=new Set(),lights=[];
      cell.group.traverse(node=>{
        if(node.isLight)lights.push(node);
        if(node.isMesh&&(node.userData.nqSeats||['floor','stucco'].includes(node.userData.nqMaterialClass)))audience.add(node.material);
      });
      assert.ok(audience.size>=4,'floor, walls and both seat materials must be covered');
      const originals=[...audience].map(material=>({material,color:material.color.clone(),env:material.envMapIntensity}));
      const house=cell.group.getObjectByName('nq_house_light'),fill=cell.group.getObjectByName('nq_house_fill'),spot=cell.group.getObjectByName('nq_stage_light');
      const idle=house.intensity+(fill?.intensity??0);
      for(const [state,factor]of [['preshow',.5],['show',.15],['show',.15],['idle',1],['show',.15],['idle',1]]) {
        cell.setShowState(state);
        for(const {material,color,env}of originals) {
          assert.ok(['r','g','b'].every(channel=>Math.abs(material.color[channel]-color[channel]*factor)<1e-12),`${state} dims ${material.userData.nqMaterialClass} independently of viewer lights`);
          if(env!==undefined)assert.ok(Math.abs(material.envMapIntensity-env*factor)<1e-12,'PBR environment fill follows the house factor');
        }
        assert.equal(external.intensity,.77,'room state cannot change viewer-owned lights');
        assert.ok(fill?.isAmbientLight,'a room-owned ambient fill is required');
        assert.ok(fill.intensity>0&&fill.intensity<house.intensity);
        assert.ok(Math.abs(house.intensity+fill.intensity-idle*factor)<1e-12);
        assert.equal(spot.intensity>0,state!=='idle');
        if(state==='show')assert.ok(house.intensity+fill.intensity<=idle*.15+1e-12);
      }
      assert.deepEqual(lights.map(light=>light.name).sort(),['nq_house_fill','nq_house_light','nq_stage_light']);
      cell.setShowState('show');
      t.diagnostic('NQ04FU_LIGHTS '+JSON.stringify({tier,idle,show:house.intensity+fill.intensity,ratio:(house.intensity+fill.intensity)/idle,stage:spot.intensity}));
    } finally {cell.dispose();scene.clear();}
  }
});

test('NQ04FU side-wall door, window and banner patterns share one original text-free canvas atlas', () => {
  const fake=factory(),cell=build({tier:0,canvas:()=>fake.create()});
  try {
    const decor=cell.group.getObjectByName('nq_hall_decor');
    assert.ok(decor?.isMesh,'side-wall decor must be present');
    assert.equal(decor.material.map.isCanvasTexture,true);
    const atlas=decor.material.map.image;
    assert.equal(atlas.width,512);assert.equal(atlas.height,512);
    assert.equal(atlas.operations.some(([operation])=>operation==='fillText'||operation==='strokeText'),false);
    assert.equal(digest(atlas.operations),'dc6c9064e440037a27bdbc58ab0e209ae4c6c152c259e4cbc4b292f88906a1f5');
    const {position,normal,uv}=decor.geometry.attributes;
    assert.equal(position.count,60,'two doors, six windows and two banner strips use twenty triangles');
    assert.equal(decor.geometry.groups.length,0,'one material batch');
    assert.equal(decor.material.transparent,false);
    assert.equal(decor.material.side,THREE.FrontSide,'cutaway-facing backs are hidden');
    const counts={door:0,window:0,banner:0},sides=new Map();
    for(let vertex=0;vertex<position.count;vertex+=6) {
      const indices=Array.from({length:6},(_,i)=>vertex+i),xs=indices.map(i=>position.getX(i)),ys=indices.map(i=>position.getY(i)),zs=indices.map(i=>position.getZ(i));
      assert.ok(Math.min(...xs)>4&&Math.max(...xs)<data.W);
      assert.ok(Math.min(...ys)>=0&&Math.max(...ys)<data.H);
      assert.ok(zs.every(z=>z===zs[0]));
      const side=zs[0]<data.D/2?'north':'south';
      assert.ok(Math.abs(zs[0]-(side==='north'?.025:data.D-.025))<1e-6);
      assert.ok(indices.every(i=>normal.getZ(i)===(side==='north'?1:-1)));
      const us=indices.map(i=>uv.getX(i)),vs=indices.map(i=>uv.getY(i));
      assert.ok(us.every(u=>u>0&&u<1)&&vs.every(v=>v>0&&v<1));
      const kind=Math.max(...vs)<.25?'banner':Math.max(...us)<.5?'door':'window';
      counts[kind]++;sides.set(side,(sides.get(side)??0)+1);
    }
    assert.deepEqual(counts,{door:2,window:6,banner:2});
    assert.deepEqual([...sides.values()],[5,5]);
  } finally {cell.dispose();}
});

test('NQ04 each completed show emits once; reset, restart, disposal and sparse updates are safe', () => {
  let time=0;const events=[];
  const cell=build({now:()=>time,emit:(...args)=>events.push(args)});
  try {
    cell.startShow();assert.equal(cell.info.showState,'preshow');
    time=5000;cell.update();assert.equal(cell.info.showState,'show');
    time=35000;cell.update();assert.equal(cell.info.showTime,30);assert.equal(cell.info.curtain,1);
    time=65000;cell.update();assert.equal(cell.info.showState,'idle');assert.equal(events.length,1);
    assert.equal(events[0][0],'show_watched');assert.equal(events[0][1].showId,'nq_hoi_truong');
    cell.update();time=80000;cell.update();assert.equal(events.length,1);
    cell.startShow();time+=10000;cell.update();cell.setShowState('idle');
    time+=100000;cell.update();assert.equal(events.length,1,'reset cancels completion');
    cell.startShow();time+=1000;cell.startShow();time+=64999;cell.update();assert.equal(events.length,1);
    time++;cell.update();assert.equal(events.length,2,'restart replaces the prior show');
    cell.startShow();time+=70000;cell.update();assert.equal(events.length,3,'one sparse update crosses both boundaries');
    assert.equal(cell.info.showState,'idle');assert.equal(cell.info.curtain,0,'catch-up closes at the actual end timestamp');
    cell.startShow();cell.dispose();time+=100000;cell.update();assert.equal(events.length,3);
  } finally {cell.dispose();}
});

test('NQ04 six deterministic dancers enter, dance and exit within the stage', async () => {
  assert.ok(hall);
  const {poseAt,buildStageShow}=await import('../../js/nq/show/stage_show.js');
  const frames=[];
  for (let i=0;i<6;i++) for (let tick=0;tick<=600;tick++) {
    const pose=poseAt(i,tick/10);
    assert.deepEqual(pose,poseAt(i,tick/10));
    assert.ok(pose.x>=stage.x+.45 && pose.x<=stage.x+stage.w-.45);
    assert.ok(pose.z>=stage.z+.45 && pose.z<=stage.z+stage.d-.45);
    assert.ok(pose.y>=.8 && pose.y<=.85);
    if(tick%100===0)frames.push(pose);
  }
  assert.equal(digest(frames),'ce753a470d678686b70e1c380caa59dde6c906c4288287cb7e2b0a6d3002c1dc');
  assert.equal(poseAt(0,0).x,.9);assert.equal(poseAt(0,0).z,2.65);
  assert.equal(poseAt(0,60).x,3);assert.equal(poseAt(0,60).z,2.65);
  assert.notDeepEqual(poseAt(0,0),poseAt(0,30));
  assert.notDeepEqual(poseAt(0,30),poseAt(0,60));
  assert.throws(()=>poseAt(6,0),TypeError);assert.throws(()=>poseAt(0,NaN),TypeError);
  const show=buildStageShow({tier:0,blobs:false});
  try {
    show.update('idle',0);assert.equal(measure(show.group).calls,0);
    show.update('preshow',0);assert.equal(measure(show.group).calls,0);
    show.update('show',30);
    assert.equal(show.group.children.length,6);assert.equal(measure(show.group).calls,6);
    for (const dancer of show.group.children) {
      assert.ok(dancer.children.some(o=>o.isSkinnedMesh));
      assert.equal(dancer.children.filter(o=>o.isMesh&&!o.isSkinnedMesh).every(o=>!o.visible),true);
    }
  } finally {show.dispose();}
});

test('NQ04 all tiers retain headroom at idle and at show t=30s, with instanced seats and no shadow maps', t => {
  assert.ok(hall);
  for (const tier of [0,1,2,3]) {
    const cell=build({tier});
    try {
      const seatMeshes=[];cell.group.traverse(o=>{if(o.userData.nqSeats)seatMeshes.push(o);});
      assert.ok(seatMeshes.length>=2);
      assert.equal(new Set(seatMeshes.map(m=>m.userData.nqMaterialClass)).size,seatMeshes.length);
      for (const mesh of seatMeshes) {assert.equal(mesh.isInstancedMesh,true);assert.equal(mesh.count,96);}
      for (const state of ['idle','show']) {
        if(state==='show'){cell.startShow(0);cell.update(35000);}
        const actual=cell.stats(),budget=ROOM_BUDGETS[tier];
        assert.deepEqual(actual,measure(cell.group));
        t.diagnostic('NQ04_BUDGET '+JSON.stringify({tier,state,...actual,budget,headroom:{calls:budget.calls-actual.calls,triangles:budget.triangles-actual.triangles}}));
        assert.ok(actual.calls<=budget.calls-6);
        assert.ok(actual.triangles<=budget.triangles-2000);
        const baseline={idle:[[13,3794],[13,7250],[13,7250],[13,7250]],show:[[19,8168],[19,11624],[25,11708],[25,11708]]}[state][tier];
        assert.ok(actual.calls<=baseline[0]+1,'decor adds at most one draw call');
        assert.ok(actual.triangles<=baseline[1]+300,'NQ04FU decor stays within the 300-triangle allowance');
        if(tier===0&&state==='show')assert.ok(actual.triangles<=8168+300);
        cell.group.traverse(o=>{
          assert.notEqual(o.castShadow,true);
          if(o.isMesh) for(const material of [o.material].flat()) {
            if(material.userData.nqMaterialClass)assert.equal(!!material.envMap,tier>=2);
          }
        });
        if(state==='show') {
          let dancers=0;cell.group.traverseVisible(o=>{if(o.isSkinnedMesh)dancers++;});
          assert.equal(dancers,6);assert.equal(cell.info.curtain,1);
        }
      }
    } finally {cell.dispose();}
  }
  for(const tier of [-1,4,.5,NaN,'1',null])assert.throws(()=>hall.buildCell({tier}),TypeError);
});

test('NQ04 disposes created resources exactly once, preserves shared humanoid materials and owns no timers', t => {
  assert.ok(hall);
  const counts=new Map();
  for(const prototype of [THREE.BufferGeometry.prototype,THREE.Material.prototype,THREE.Texture.prototype]) {
    const original=prototype.dispose;
    t.mock.method(prototype,'dispose',function(...args){counts.set(this,(counts.get(this)??0)+1);return original.apply(this,args);});
  }
  const timers=[];
  for(const method of ['setTimeout','setInterval','requestAnimationFrame']) {
    if(typeof globalThis[method]==='function')t.mock.method(globalThis,method,()=>{timers.push(method);throw Error('hall must not allocate timers');});
  }
  let clockReads=0;
  const fake=factory(),cell=build({tier:3,canvas:()=>fake.create(),now:()=>{clockReads++;return 0;}});
  cell.startShow(0);cell.update(35000);
  const owned=new Set(),shared=new Set(),instanced=[];
  const texture=tex=>{
    if(!tex?.isTexture)return;owned.add(tex);
    if(tex.isCubeTexture)for(const face of tex.images)if(face?.isTexture)owned.add(face);
  };
  cell.group.traverse(o=>{
    if(!o.isMesh)return;
    owned.add(o.geometry);
    for(const material of [o.material].flat()) {
      if(o.isSkinnedMesh)shared.add(material);else owned.add(material);
      for(const key of ['map','envMap'])texture(material[key]);
    }
    if(o.isSkinnedMesh) {shared.add(o.customDepthMaterial);t.mock.method(o.skeleton,'dispose',o.skeleton.dispose);}
    if(o.isInstancedMesh){instanced.push(o);t.mock.method(o,'dispose',o.dispose);}
  });
  const skeletons=[];cell.group.traverse(o=>{if(o.isSkinnedMesh)skeletons.push(o.skeleton);});
  cell.dispose();cell.dispose();
  assert.equal(cell.group.children.length,0);
  assert.deepEqual(cell.stats(),{calls:0,triangles:0});
  for(const resource of owned)assert.equal(counts.get(resource),1,resource.type??resource.constructor.name);
  for(const count of counts.values())assert.equal(count,1,'includes temporary primitive geometries');
  for(const material of shared)assert.equal(counts.get(material)??0,0);
  for(const skeleton of skeletons)assert.equal(skeleton.dispose.mock.calls.length,1);
  for(const mesh of instanced)assert.equal(mesh.dispose.mock.calls.length,1);
  const before=counts.size,readsBefore=clockReads;
  cell.update(1e9);cell.update();cell.startShow();cell.setShowState('show');
  assert.equal(clockReads,readsBefore,'disposed methods do not even read the injected clock');
  assert.equal(cell.group.children.length,0);assert.equal(counts.size,before);assert.deepEqual(timers,[]);
  assert.ok(fake.operations.some(([op])=>op==='fillText'));
});

test('NQ04 visible content is paired VI/EN, canvas text uses L, and new sources are brand clean', () => {
  assert.ok(hall);
  const file='content/nq/rooms/hoi_truong.json',json=source(file);
  assert.deepEqual(scanContentPairs(json,{file}),[]);
  assert.deepEqual(scanBrandText(file,json).hits,[]);
  for(const pair of Object.values(data.strings))assert.ok(pair.vi.trim()&&pair.en.trim());
  for(const point of data.pointsOut)assert.ok(point.o.label.vi&&point.o.label.en);
  for(const file of ['js/nq/rooms/hoi_truong.js','js/nq/show/stage_show.js']) {
    const text=source(file);
    assert.deepEqual(scanJsLiterals(text,{file}),[]);
    assert.deepEqual(scanBrandText(file,text).hits,[]);
    assert.doesNotMatch(text,/[\u00c0-\u1ef9]/u,'runtime sources contain ASCII only');
    assert.doesNotMatch(text,/Math\.random\s*\(|Date\.now\s*\(/);
  }
  const fake=factory(),cell=build({canvas:()=>fake.create(),lang:'vi'});
  try {
    const drawn=fake.operations.filter(([op])=>op==='fillText').map(([,text])=>text);
    assert.ok(drawn.includes(data.strings.backdrop.vi));
    assert.ok(drawn.includes(data.strings.title.vi));
  } finally {cell.dispose();}
});
