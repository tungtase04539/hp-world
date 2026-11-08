import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {scene} from './fixtures/gfx_xb5b3/scenes.mjs';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement} from '../js/gfx/street/layout.js';
import {STREET_RULES,STREET_KIT,STREET_SIGN_SYSTEM} from '../js/gfx/street/street_data.js';
import {rng} from '../js/gfx/street/seed.js';
import {buildItemGeometry} from '../js/gfx/street/parts.js';
import {poles} from '../js/gfx/street/poles.js';
import {wires} from '../js/gfx/street/wires.js';

const root=new URL('../',import.meta.url),profiles=['T3','T2','T2M','T1','T0'];
const hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const compare=(a,b)=>a<b?-1:a>b?1:0;
const present=['kerb','seating','stalls'].every(n=>fs.existsSync(new URL(`js/gfx/street/${n}.js`,root)));
let kerbPass,seatingPass,helpers;
if(present){({kerbPass}=await import('../js/gfx/street/kerb.js'));({seatingPass}=await import('../js/gfx/street/seating.js'));helpers=await import('../js/gfx/street/stalls.js');}
function need(){assert.ok(present,'Missing kerbPass / seatingPass producer objects on dispatch base');}
function run(options={},cells=null,reverse=false){
 need();const input=scene(options),s=createDressingState(input);
 if(cells)s.bays=s.bays.filter(B=>cells.includes(B.cell));
 if(reverse)s.bays=[...s.bays].reverse();
 kerbPass.run(s);seatingPass.run(s);return s;
}
const rows=s=>[...s.items,...s.seats].filter(x=>x.pass===4||x.pass===5);
const fullRows=p=>[...p.items,...p.seats].filter(x=>x.pass===4||x.pass===5);
function finite(x){if(typeof x==='number')assert.ok(Number.isFinite(x));else if(x&&typeof x==='object'){assert.ok(!(x instanceof Map||x instanceof Set));for(const v of Object.values(x))finite(v);}else assert.notEqual(typeof x,'function');}
function groupRows(s,layout){return s.seats.filter(r=>r.layout===layout&&r.item!=='stools_stack');}
function worker(options,cells){return new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{options,cells}});w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});});}

if(!isMainThread){const s=run(workerData.options,workerData.cells,true);parentPort.postMessage(helpers.proposedGroups(s));}
else {
 test('XB5b3 Provides: imported callable objects have exact IDs 4/5 and behavior',()=>{
  need();assert.equal(kerbPass.id,4);assert.equal(kerbPass.name,'kerb');assert.equal(typeof kerbPass.run,'function');
  assert.equal(seatingPass.id,5);assert.equal(seatingPass.name,'seating');assert.equal(typeof seatingPass.run,'function');
  const s=run({count:4});assert.ok(s.items.some(r=>r.pass===4));assert.ok(s.seats.some(r=>r.pass===5));
  assert.ok(rows(s).every(r=>!Object.hasOwn(r,'seq')),'seq belongs exclusively to finishDressingPlan');
 });
 test('XD3 immutable byte provenance and runtime schema joins',()=>{
  for(const [n,pin]of Object.entries({street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'}))assert.equal(hash(fs.readFileSync(new URL(`content/gfx/${n}.json`,root))),pin);
  assert.equal(Object.keys(STREET_RULES.quan_sets).length,4);assert.equal(STREET_KIT.items.filter(I=>I.cat==='cart').length,8);
  for(const shop of Object.values(STREET_SIGN_SYSTEM.shop_types)){assert.ok(STREET_RULES.hours[shop.hours]);if(shop.quan)assert.ok(STREET_RULES.quan_sets[shop.quan]);}
 });
 test('two runs, shuffled canonical cells and 1/2/4 actual worker shards reduce to the same full plan hash',async t=>{
  need();for(const options of [{count:8,hour:19,length:96,kind:'mixed'},{count:4,hour:7,length:72,kind:'market',start:272}]){
  const main=run(options),plan=finishDressingPlan(main);
  assert.equal(hash(plan),hash(finishDressingPlan(run(options))));assert.equal(hash(plan),hash(finishDressingPlan(run(options,null,true))));
  const cells=[...new Set(main.bays.map(B=>B.cell))].reverse();
  for(const n of [1,2,4]){
   const shards=Array.from({length:n},()=>[]);cells.forEach((c,i)=>shards[i%n].push(c));
   // At most three workers at a time: root + workers <= four CPUs.
   const packets=[];for(let i=0;i<shards.length;i+=3)packets.push(...await Promise.all(shards.slice(i,i+3).map(c=>worker(options,c))));
   const combined=createDressingState(scene(options));helpers.reserveGroups(combined,packets.flat());
   const mergedHash=hash(finishDressingPlan(combined));assert.equal(mergedHash,hash(plan),'canonical workers='+n);t.diagnostic(`XB5b3_HASH fixture=${options.kind} workers=${n} main=${hash(plan)} merged=${mergedHash}`);
  }
  }
 });
 test('all four source layouts: exact offsets, repeats, pitch, extras and table-top tea',()=>{
  need();const states=[7,12,19].map(hour=>run({count:12,hour}));
  for(const [layout,L]of Object.entries(STREET_RULES.quan_sets)){
   const s=states.find(s=>groupRows(s,layout).length);assert.ok(s,'reachable '+layout);
   const piece=groupRows(s,layout)[0],g=helpers.proposedGroups(s).find(g=>g.id===piece.groupId&&g.phase===5);assert.ok(g);
   const ordinary=g.rows.filter(r=>r.sourceIndex!==undefined);
   const repeats=g.repeat,number=L.items.length*repeats*g.rowCount;assert.equal(ordinary.length,number);
   assert.ok(!L.repeat||(repeats>=L.repeat[0]&&repeats<=L.repeat[1]));
   for(const r of ordinary){
    const [item,offset,degrees]=L.items[r.sourceIndex];assert.equal(r.item,item);assert.equal(r.sourceYaw,degrees*Math.PI/180);
    if(Array.isArray(offset))assert.deepEqual(r.sourceOffset,offset);
    if(r.repeatIndex>0)assert.equal(r.repeatOffset,r.repeatIndex*L.repeat_pitch_m);
    if(Array.isArray(offset)){
     const local=[...offset],pitch=L.repeat_pitch_m||0;
     local[0]+=g.repeatAxis==='frontage'?(r.repeatIndex-(repeats-1)/2)*pitch:0;
     local[2]+=r.rowIndex*L.footprint_m[1]+(g.repeatAxis==='depth'?r.repeatIndex*pitch:0);
     const a=g.origin.yaw,x=g.origin.x+local[0]*Math.cos(a)+local[2]*Math.sin(a),z=g.origin.z-local[0]*Math.sin(a)+local[2]*Math.cos(a);
     assert.ok(Math.abs(r.pose.x-x)<1e-8&&Math.abs(r.pose.z-z)<1e-8);
     assert.ok(Math.abs(r.pose.y-s.input.groundY(x,z))<1e-8);
     assert.ok(Math.abs(r.pose.yaw-(g.origin.yaw+(item==='chair_lowback_blue'?0:degrees*Math.PI/180)))<1e-8);
    }
   }
   for(const [item,p]of Object.entries(L.extra||{}))if(!item.startsWith('umb_'))assert.equal(g.rows.some(r=>r.extra&&r.item===item),rng(piece.side,piece.bayId+':extra:'+item,5)()<p);
   for(const r of ordinary.filter(r=>r.item==='tea_kit')){
    const table=g.rows.find(t=>t.id===r.supportId);assert.ok(table);assert.equal(table.item,'table_low_blue');
    assert.ok(Math.abs(r.pose.y-table.pose.y-.45)<1e-8);assert.equal(r.supportTop,r.pose.y);
    assert.ok(r.body.min[1]>=0,'kit origin rests on support, never at ground');
   }
   for(const r of g.rows.filter(r=>r.extra))assert.ok(Object.hasOwn(L.extra||{},r.item)||r.item.startsWith('umb_'));
  }
 });
 test('every source cart and all four umbrella IDs are reachable without injected item choices',t=>{
  need();const carts=new Set(),umbrellas=new Set();
  for(const kind of ['mixed','market','park','office','grocery'])for(const hour of [7,12,19]){
   const s=run({count:12,kind,hour});for(const r of rows(s)){const I=STREET_KIT.items.find(I=>I.id===r.item);if(I.cat==='cart')carts.add(I.id);if(I.cat==='umbrella')umbrellas.add(I.id);}
  }
  assert.deepEqual([...carts].sort(),STREET_KIT.items.filter(I=>I.cat==='cart').map(I=>I.id).sort());
  assert.deepEqual([...umbrellas].sort(),STREET_KIT.items.filter(I=>I.cat==='umbrella').map(I=>I.id).sort());
  t.diagnostic('XB5b3_COVERAGE carts='+[...carts].sort().join(',')+' umbrellas='+[...umbrellas].sort().join(','));
 });
 test('source hour curves: closed tables become the seeded 0.5 stool stack or nothing; missing clock omits schedules',()=>{
  need();for(const hour of [0,7,12,19,23]){
   const s=run({count:4,hour});let closedCount=0;
   for(const B of s.bays){const C=B.choice,shop=STREET_SIGN_SYSTEM.shop_types[C.shopType];if(!shop?.quan)continue;
    const factor=STREET_RULES.hours[shop.hours][hour],pieces=s.seats.filter(r=>r.bayId===B.id&&!r.anchorKind);
    if(factor===0){assert.ok(pieces.every(r=>r.item==='stools_stack'));const draw=rng(B.side,B.id+':closed',5)();assert.ok(draw<.5||pieces.length===0);closedCount+=pieces.length;}
   }
   for(const r of rows(s).filter(r=>r.hourCurve&&r.item!=='stools_stack'))assert.ok(STREET_RULES.hours[r.hourCurve][hour]>0);
   if(hour===0)assert.ok(closedCount>0,'free closed shops actually produce seeded stool stacks');
  }
  const noClock=run({count:2,hour:null});assert.equal(noClock.seats.length,0);assert.ok(rows(noClock).every(r=>r.schedule===false));
  const day=run({count:2,hour:7}),night=run({count:2,hour:23});assert.deepEqual(day.items.filter(r=>r.schedule===false),night.items.filter(r=>r.schedule===false));
 });
 test('shop-owned seafood carts use the dinner source curve rather than the market curve',()=>{
  need();const states=[7,19].map(hour=>{
   const input=scene({count:1,hour,width:12}),bays=input.bays.filter((B,i)=>i%4===1).map(B=>({...B,groundUse:'food',shopType:'hai_san'}));
   const s=createDressingState({...input,bays});kerbPass.run(s);return s;
  });
  const carts=s=>helpers.proposedGroups(s).flatMap(g=>g.rows).filter(r=>r.item==='seafood_basins');
  assert.equal(carts(states[0]).length,0,'seafood dinner shops are closed at 07h');
  assert.ok(carts(states[1]).length>0,'real corner shops offer dinner carts at 19h');
  for(const r of carts(states[1]))assert.equal(r.hourCurve,STREET_SIGN_SYSTEM.shop_types.hai_san.hours);
  for(const s of states)for(const r of rows(s).filter(r=>r.schedule===false)){
   const peer=rows(states[1]).find(p=>p.id===r.id);assert.deepEqual(r,peer);
  }
 });
 test('T0 removes whole carts and integrated table-umbrella stalls rather than retaining their table',()=>{
  need();const s=run({count:1,hour:7,kind:'market',length:180});
  assert.ok(s.items.some(r=>r.item==='stall_table_umb'),'full-T3 fixture actually contains the integrated stall');
  const plan=finishDressingPlan(s,'T0');assert.equal(plan.seats.length,0);
  for(const r of fullRows(plan))assert.equal(STREET_KIT.items.find(I=>I.id===r.item).cat,'umbrella',r.item);
 });
 test('per-cell caps count pieces, groups trim coherently, profiles and nested transforms are strict subsets',()=>{
  need();const s=createDressingState(scene({count:1,length:276,width:260,hour:19}));
  // Repeat distinct source-seeded streets in one canonical cell to exercise the 120-piece T1 cap.
  const B=s.input.bays[0];
  for(let i=0;i<70;i++){
   const group=helpers.expandQuan(s,{...s.bays.find(b=>b.id===B.id),id:'cap-'+i,pose:{x:24+(i%14)*18,y:2,z:-20-Math.floor(i/14)*42,yaw:.31,pitch:.02,roll:.01}},'food_inox',{repeat:1,rows:1});
   helpers.reserveGroups(s,[group]);
  }
  const occupancy=s.privateOccupancy.size,plans=profiles.map(p=>finishDressingPlan(s,p));
  for(let i=0;i<plans.length;i++){
   const p=plans[i],counts=new Map();for(const r of fullRows(p)){const k=r.cell+'|'+r.bucket;counts.set(k,(counts.get(k)||0)+(r.count||1));}
   for(const [k,n]of counts){const cap=STREET_RULES.caps.instances[p.profile][k.split('|')[1]];if(typeof cap==='number')assert.ok(n<=cap);}
   for(const g of p.groups){const expected=rows(s).filter(r=>r.groupId===g.id).map(r=>r.id).sort();assert.deepEqual(g.members,expected);}
   if(i){const above=new Map(fullRows(plans[i-1]).map(r=>[r.id,r]));for(const r of fullRows(p))assert.deepEqual(r,above.get(r.id));}
   finite(p);assert.ok(Object.isFrozen(p));
  }
  assert.equal(plans.at(-1).seats.length,0);assert.equal(s.privateOccupancy.size,occupancy);
  assert.ok(plans[3].capReasons.some(r=>r.failures.some(f=>f.bucket==='quan_items')));
 });
 test('complete footprints reject tight sidewalk, door, pole, tree, pano, walk, body and low tilted canopy atomically',()=>{
  need();const failures=[
   ['tight',{width:.8}],['door',{extra:{nearPano:()=>false},door:true}],
   ['pole',{obstacle:'pole'}],['tree',{obstacle:'tree'}],['pano',{extra:{nearPano:()=>true}}],
   ['walk',{width:2}],['body',{extra:{onCarriage:()=>true}}],['canopy',{canopy:true}]
  ];
  for(const [name,options]of failures){
   let input=scene({count:1,...options}),s=createDressingState(input),B=s.bays[0];
   if(options.door){const door={id:'door',x:B.pose.x,z:B.pose.z,normal:B.normal,width:3,depth:20,isShop:false};s.input={...input,nearDoors:()=>[door]};}
   if(options.obstacle)s.input={...input,obstHit:(x,z)=>Math.hypot(x-B.pose.x,z-(B.pose.z+1))<.6};
   const g=helpers.expandQuan(s,B,'tra_da',{repeat:1,rows:1,ignoreSchedule:true,umbrella:options.canopy?'umb_round_20_tilt':null});
   if(options.canopy)for(const r of g.rows)if(r.canopyBounds)r.pose.roll=.6;
   helpers.reserveGroups(s,[g]);assert.equal(rows(s).filter(r=>r.groupId===g.id).length,0,name);
   assert.ok(s.stats.xb5b3.rejected.some(r=>r.groupId===g.id),name+' diagnosed');
  }
 });
 test('a high canopy protects pano space even when its shaft is clear, with atomic cross-pass rejection',()=>{
  need();
  const make=blocked=>{
   const input=scene({count:1,width:8,extra:{nearPano:(x,z,r)=>blocked&&Math.hypot(x-84.1,z-10)<r}}),s=createDressingState(input),side=input.sides[0].id,id='canopy-pano';
   const umbrella=helpers.itemCandidate(s,{id:id+'/umbrella',groupId:id,pass:4,item:'umb_round_24',pose:{x:80,y:2,z:10,yaw:0},side});
   const stool=helpers.itemCandidate(s,{id:id+'/stool',groupId:id,pass:5,item:'stool_low_red',pose:{x:80,y:2,z:10.6,yaw:0},side});
   const group={id,phase:5,side,rows:[umbrella,stool]};
   assert.ok(Math.hypot(umbrella.pose.x-84.1,umbrella.pose.z-10)>3);
   helpers.reserveGroups(s,[helpers.umbrellaPhase(group),helpers.furniturePhase(group)]);return s;
  };
  assert.equal(rows(make(false)).length,2,'the same full footprint fits without a pano');
  const blocked=make(true);assert.equal(rows(blocked).length,0);
  assert.ok(blocked.stats.xb5b3.rejected.some(r=>r.reason==='canopy-pano'));
 });
 test('waterfront chairs face water; French villa/warehouse, lobby and real gate/corner restrictions',()=>{
  need();const s=run({count:6,hour:12,kind:'water'});const chairs=s.seats.filter(r=>r.item==='chair_lowback_blue');assert.ok(chairs.length);
  for(const r of chairs){const B=s.bays.find(B=>B.id===r.bayId);assert.ok(Math.abs(Math.sin(r.pose.yaw-B.pose.yaw-Math.PI))<1e-9);assert.equal(r.seat.parentGroupId,r.groupId);}
  for(const family of ['french_villa','warehouse','civic','pagoda']){
   const input=scene({count:1,hour:19}),bays=input.bays.map(B=>({...B,family,isGate:false}));const x=createDressingState({...input,bays});kerbPass.run(x);seatingPass.run(x);
   assert.ok(!x.items.some(r=>r.kind==='umbrella'),family);assert.equal(x.seats.length,0,family);
  }
  const noFacts=run({count:1,extra:{poleI:[]}});for(const r of noFacts.items.filter(r=>r.kind==='cart'))assert.ok(r.anchorFact&&['corner','park-gate','lobby'].includes(r.anchorFact.kind));
  const park=run({count:6,kind:'park',hour:12}),offers=helpers.proposedGroups(park).filter(g=>g.rows.some(r=>r.kind==='cart'));assert.ok(offers.length);
  assert.ok(offers.flatMap(g=>g.rows).every(r=>r.anchorFact.kind==='park-gate'));assert.equal(park.items.filter(r=>r.kind==='cart').length,0,'wide fruit/sugarcane carts do not fit the strict 0.7m PARK kerb');
  for(const g of offers)assert.ok(park.stats.xb5b3.rejected.some(r=>r.groupId===g.id&&['outside-sidewalk','walk-lane'].includes(r.reason)));
 });
 test('MARKET morning reports free, target, admissible and rejected metres, never blocks a walkway for target',()=>{
  need();for(const width of [1.5,8]){
   const s=run({count:1,hour:7,kind:'market',width,length:180}),m=s.stats.xb5b3.market[0];assert.ok(m);
   assert.equal(m.targetM,m.freeM*.5);assert.ok(m.admissibleM>=0&&m.rejectedM>=0&&m.placedM<=m.admissibleM+1e-8);assert.ok(m.admissibleM<=m.freeM+1e-8);
   if(width===1.5){assert.equal(m.placedM,0);assert.ok(m.shortfallM>0);assert.ok(m.rejectedM>0);}else assert.ok(m.placedM>=m.targetM,'wide eligible market reaches target');
   for(const r of rows(s)){const S=s.input.sides.find(S=>S.id===r.side);for(const [x,,z]of helpers.worldBounds(r).bodyVertices){const lat=(x-S.ax)*S.nx+(z-S.az)*S.nz;if(r.kind==='stall')assert.ok(lat>=S.xs.curb+.7+S.walkWidth-1e-7);}}
  }
 });
 test('full-T3 denied slots remain denied for lower profiles, caller facts unchanged and umbrellas owned once',()=>{
  need();const input=scene({count:2,hour:12}),before=hash(input),s=createDressingState(input);kerbPass.run(s);seatingPass.run(s);const ids=rows(s).map(r=>r.id);
  assert.equal(new Set(ids).size,ids.length);for(const group of new Set(rows(s).map(r=>r.groupId))){const umbrellas=rows(s).filter(r=>r.groupId===group&&(r.kind==='umbrella'||r.integratedUmbrella));assert.ok(umbrellas.length<=1);}
  for(const profile of profiles)finishDressingPlan(s,profile);assert.equal(hash(input),before);
  assert.deepEqual(s.colliders,[]);assert.deepEqual(s.bikes,[]);assert.equal(s.seq,0);
  const canonical=createDressingState(scene({count:1,length:276,width:260,hour:12})),B=canonical.bays[0],bulk=[];
  for(let i=0;i<25;i++){
   const g=helpers.expandQuan(canonical,{...B,id:'bulk-'+i,pose:{x:30+(i%10)*20,y:2,z:-35-Math.floor(i/10)*40,yaw:0}},'food_inox',{repeat:1,rows:1,umbrella:null});
   for(const r of g.rows){r.groupId='a-canonical';if(r.seat)r.seat.parentGroupId='a-canonical';bulk.push(r);}
  }
  const denied=helpers.expandQuan(canonical,{...B,id:'b-denied',pose:{x:30,y:2,z:-35,yaw:0}},'food_inox',{repeat:1,rows:1,umbrella:null});
  helpers.reserveGroups(canonical,[{id:'a-canonical',phase:5,side:B.side,rows:bulk},denied]);
  assert.ok(canonical.rejections.some(r=>denied.rows.some(p=>p.id===r.id)&&r.reason==='private-occupancy'));
  assert.equal(finishDressingPlan(canonical,'T3').seats.length,125);assert.equal(finishDressingPlan(canonical,'T1').seats.length,0);
  for(const p of profiles)assert.ok(!finishDressingPlan(canonical,p).seats.some(r=>r.groupId===denied.id));
 });
 test('source bin runs, lobby bollard pitch and actual 40m cart spacing use canonical facts',()=>{
  need();const s=run({count:4,kind:'office',hour:12,length:252});
  for(const S of s.input.sides){
   const offers=helpers.proposedGroups(s).filter(g=>g.side===S.id&&g.id.includes('/bin/')).map(g=>g.rows[0]);
   const t=r=>(r.pose.x-S.ax)*S.ux+(r.pose.z-S.az)*S.uz;
   for(let i=1;i<offers.length;i++){const d=t(offers[i])-t(offers[i-1]);assert.ok(d>=60&&d<=90);}
   if(S.c==='r')assert.equal(offers.length,0);else assert.ok(offers.length>=2);
   const carts=s.items.filter(r=>r.side===S.id&&r.kind==='cart').sort((a,b)=>t(a)-t(b));for(let i=1;i<carts.length;i++)assert.ok(t(carts[i])-t(carts[i-1])>=40-1e-7);
  }
  const lobby=helpers.proposedGroups(s).find(g=>g.id.endsWith('/lobby-bollards'));assert.ok(lobby&&lobby.rows.length>2);
  for(let i=1;i<lobby.rows.length;i++)assert.ok(Math.abs(Math.hypot(lobby.rows[i].pose.x-lobby.rows[i-1].pose.x,lobby.rows[i].pose.z-lobby.rows[i-1].pose.z)-1.5)<1e-8);
  const isolated=scene({count:1,extra:{poleI:[]}}),withoutFacts={...isolated,bays:isolated.bays.map(B=>({...B,evidence:null})),sides:isolated.sides.map(S=>({...S,ev:S.ev.map(()=>null),parkGate:null}))};
  const noCorner=createDressingState(withoutFacts);kerbPass.run(noCorner);assert.equal(noCorner.items.filter(r=>r.kind==='cart').length,0,'isolated endpoints are not corner facts');
 });
 test('tea anchor probability is the source class.quan*0.15 and no wall is fabricated',()=>{
  need();const s=run({count:24,hour:12,width:12}),facts=helpers.anchorFacts(s),groups=helpers.proposedGroups(s);
  const reached=new Set();
  for(const F of facts){
   const S=s.input.sides.find(S=>S.id===F.side),expected=rng(S.id,F.id+':tea',5)()<STREET_RULES.classes[S.c.toUpperCase()].quan*.15;
   const actual=groups.some(g=>g.phase===5&&g.id===F.id+'/tea');assert.equal(actual,expected,F.id);if(rows(s).some(r=>r.anchorFact?.id===F.id&&r.pass===5))reached.add(F.kind);
  }
  assert.deepEqual([...reached].sort(),['corner','pole','tree']);
  const input=scene({count:24,hour:12,width:12}),bare=createDressingState({...input,bays:[],frontages:[]});seatingPass.run(bare);
  assert.ok(bare.seats.some(r=>r.anchorKind==='pole'));assert.equal(bare.facades.length,0);assert.equal(bare.signs.length,0);assert.equal(bare.input.frontages.length,0);
 });
 test('night spread follows source depth pitch; cafe row threshold and full source-cell availability are enforced',()=>{
  need();const s=createDressingState(scene({count:1,hour:19,width:12})),B=s.bays[0],night=helpers.expandQuan(s,B,'nhau',{repeat:3,rows:1,umbrella:null});
  const tables=night.rows.filter(r=>r.item==='table_low_blue');assert.equal(night.repeatAxis,'depth');
  for(let i=1;i<tables.length;i++){assert.ok(Math.abs(tables[i].pose.x-tables[i-1].pose.x)<1e-8);assert.ok(Math.abs(Math.abs(tables[i].pose.z-tables[i-1].pose.z)-1.6)<1e-8);}
  for(const [width,count]of [[3.4,1],[3.5,2]]){const t=createDressingState(scene({count:1,width})),g=helpers.expandQuan(t,t.bays[0],'cafe_lowback',{repeat:1,umbrella:null});assert.equal(g.rowCount,count);}
  for(const reason of ['unavailable-sidewalk','source-occupancy']){
   const input=scene({count:1,hour:7,kind:'market'}),side={...input.sides[0],ok:[...input.sides[0].ok],occ:[...input.sides[0].occ]};
   if(reason==='source-occupancy')side.occ[0]=16;else side.ok[0]=0;
   const x=createDressingState({...input,sides:[side]});kerbPass.run(x);assert.ok(x.stats.xb5b3.rejected.some(r=>r.reason===reason));assert.equal(x.stats.xb5b3.market[0].freeM,177);
  }
 });
 test('nested rotations agree with parent-times-child source transforms and ground/support heights are real',()=>{
  need();const s=createDressingState(scene({count:1,width:50})),B={...s.bays[0],id:'nested',pose:{x:80,y:2,z:-20,yaw:.47,pitch:.13,roll:-.09}};
  const g=helpers.expandQuan(s,B,'nhau',{repeat:1,rows:1,umbrella:null}),r=g.rows.find(r=>r.sourceIndex===1);
  const transform=(p,pose)=>{let [x,y,z]=p,a=pose.pitch||0,b=pose.roll||0,c=pose.yaw||0;[y,z]=[y*Math.cos(a)-z*Math.sin(a),y*Math.sin(a)+z*Math.cos(a)];[x,y]=[x*Math.cos(b)-y*Math.sin(b),x*Math.sin(b)+y*Math.cos(b)];return [pose.x+x*Math.cos(c)+z*Math.sin(c),pose.y+y,pose.z-x*Math.sin(c)+z*Math.cos(c)];};
  const local=[.12,.19,-.08],a=Math.PI/2,rotated=[local[0]*Math.cos(a)+local[2]*Math.sin(a),local[1],-local[0]*Math.sin(a)+local[2]*Math.cos(a)],offset=STREET_RULES.quan_sets.nhau.items[1][1];
  const expected=transform(rotated.map((v,i)=>v+offset[i]),g.origin),actual=transform(local,r.pose);for(let i=0;i<3;i++)assert.ok(Math.abs(expected[i]-actual[i])<1e-8);
  const height=(x,z)=>2+x*.001+z*.002,input=scene({count:1,width:12,kind:'water',extra:{groundY:height}}),ground=createDressingState(input);
  const tea=helpers.expandQuan(ground,ground.bays[0],'tra_da',{repeat:1,rows:1,umbrella:null});for(const p of tea.rows){if(p.supportId){const table=tea.rows.find(t=>t.id===p.supportId);assert.ok(Math.abs(p.pose.y-table.pose.y-.45)<1e-8);}else assert.equal(p.pose.y,height(p.pose.x,p.pose.z));}
 });
 test('full source geometry fits published body/canopy bounds, including 14-degree canopy tilt',()=>{
  need();const s=createDressingState(scene({count:1})),ids=STREET_KIT.items.filter(I=>['cart','quan','umbrella'].includes(I.cat)).map(I=>I.id);
  for(const item of ids){
   const candidate=helpers.itemCandidate(s,{id:item,groupId:item,pass:4,item,pose:{x:0,y:0,z:0,yaw:0},side:s.input.sides[0].id}),g=buildItemGeometry(item),position=g.attributes.position;
   const within=(p,B)=>B&&p.every((v,i)=>v>=B.min[i]-1e-6&&v<=B.max[i]+1e-6);
   try{for(let i=0;i<position.count;i++){const p=[position.getX(i),position.getY(i),position.getZ(i)];assert.ok(within(p,candidate.body)||within(p,candidate.canopyBounds),item+' vertex '+i);}}finally{g.dispose();}
   if(candidate.canopyBounds)assert.ok(candidate.canopyBounds.min[1]>=2.6);
  }
 });
 test('existing pass 1/2 streams and caller occupancy are unchanged by 4/5; repeat run is idempotent',()=>{
  need();const source=scene({count:2,hour:12}),second={...source.poleI[0],x:source.poleI[0].x+18},input={...source,poleI:[...source.poleI,second],spans:[[source.poleI[0],second]]},s=createDressingState(input);poles.run(s);wires.run(s);assert.ok(s.wires.length>0);
  const old=hash({items:s.items,wires:s.wires,colliders:s.colliders,seq:s.seq}),facts=hash(input);kerbPass.run(s);seatingPass.run(s);
  assert.equal(hash({items:s.items.filter(r=>r.pass!==4&&r.pass!==5),wires:s.wires,colliders:s.colliders,seq:s.seq}),old);
  const first=hash(finishDressingPlan(s));kerbPass.run(s);seatingPass.run(s);assert.equal(hash(finishDressingPlan(s)),first);assert.equal(hash(input),facts);
 });
}
