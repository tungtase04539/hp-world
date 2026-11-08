import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {Worker,isMainThread,parentPort,workerData} from 'node:worker_threads';
import {createDressingState,finishDressingPlan} from '../js/gfx/street/context.js';
import {reservePlacement} from '../js/gfx/street/layout.js';
import {STREET_KIT as KIT,STREET_RULES as RULES,STREET_SIGN_SYSTEM as SIGNS} from '../js/gfx/street/street_data.js';
import {poles} from '../js/gfx/street/poles.js';
import {wires} from '../js/gfx/street/wires.js';
import {rng} from '../js/gfx/street/seed.js';
import {world,immutable,emptyFP} from './fixtures/gfx_xb5b3/pavement.mjs';
import {treeTeaOptions,inputIdentityCases} from './fixtures/gfx_xb5b3/tree_tea.mjs';
import {TREES,LM} from '../js/mapdata.js';
import {groundHeightNoDeck,riverFactor} from '../js/terrain.js';
import {prepareStreetInput} from '../js/gfx/street/input.js';
const root=new URL('../',import.meta.url),hash=x=>createHash('sha256').update(typeof x==='string'||Buffer.isBuffer(x)?x:JSON.stringify(x)).digest('hex');
const ready=['kerb','seating'].every(n=>fs.existsSync(new URL(`js/gfx/street/${n}.js`,root)));
let kerbPass,seatingPass,collectProposals,collectDiagnostics,mergeDiagnostics;
if(ready){({collectProposals,collectDiagnostics,mergeDiagnostics}=await import('../js/gfx/street/stalls.js'));({kerbPass}=await import('../js/gfx/street/kerb.js'));({seatingPass}=await import('../js/gfx/street/seating.js'));}
function need(){assert.ok(ready,'Missing XB5b3 kerbPass / seatingPass objects on dispatch base');}
function run(input=world(),order=null){need();const s=createDressingState(input);if(order)s.bays=order(s.bays);kerbPass.run(s);seatingPass.run(s);return s;}
const rows=s=>[...s.items,...s.seats].filter(r=>[4,5].includes(r.pass));
const plan=s=>finishDressingPlan(s,'T3');
const groupRows=s=>{const m=new Map();for(const r of rows(s)){if(!m.has(r.groupId))m.set(r.groupId,[]);m.get(r.groupId).push(r);}return m;};
function shuffled(a){const r=rng('fixture','visit',5),out=[...a];for(let i=out.length-1;i>0;i--){const j=Math.floor(r()*(i+1));[out[i],out[j]]=[out[j],out[i]];}return out;}
function worldFilteredTrees(){
  // The net loader stubs world.js. Execute its real OSM loop with an accepting
  // collision gate instead of importing that stub or copying the pure filter.
  const source=fs.readFileSync(new URL('js/world.js',root),'utf8');
  const loop=source.match(/for \(const \[tx, tz\] of TREES\) \{\n[\s\S]*?\n    \}/)?.[0];
  assert.ok(loop,'find the actual OSM tree loop');
  const landH=Number(source.match(/^const LAND_H = ([\d.]+);$/m)?.[1]);assert.ok(Number.isFinite(landH));
  const accepted=[];
  Function('TREES','groundHeightNoDeck','riverFactor','lmPts','LAND_H','freeSpot','streetTree',loop)(
   TREES,groundHeightNoDeck,riverFactor,Object.values(LM),landH,()=>true,(x,z)=>accepted.push([x,z]));
  return accepted;
}
const worker=(cells,opts)=>new Promise((resolve,reject)=>{const w=new Worker(new URL(import.meta.url),{workerData:{cells,opts}});w.once('message',resolve);w.once('error',reject);w.once('exit',c=>{if(c)reject(Error('worker exit '+c));});});
if(!isMainThread){const s=run(world(workerData.opts),bs=>shuffled(bs).filter(b=>workerData.cells.includes(b.cell)));parentPort.postMessage({proposals:collectProposals(s),diagnostics:collectDiagnostics(s)});}
else {
 test('XB5b3 exact pass objects 4/5 import and execute through the shipped ABI',()=>{
  need();for(const [p,id,name] of [[kerbPass,4,'kerb'],[seatingPass,5,'seating']]){assert.equal(p.id,id);assert.equal(p.name,name);assert.equal(typeof p.run,'function');}
  const s=run();assert.ok(s.items.some(r=>r.pass===4));assert.ok(s.seats.some(r=>r.pass===5));assert.ok(rows(s).every(r=>!Object.hasOwn(r,'seq')));
  const p=plan(s);assert.ok(p.passCounts[4]>0&&p.passCounts[5]>0);assert.equal(p.colliders.length,0);
 });
 test('two runs, shuffled canonical cells and shards over 1, 2, 4 worker_threads have identical full plan hashes',async t=>{
  // Adjacent groups on one side cross 300m ownership boundaries; other sides
  // are disjoint. All workers see the same canonical side/choice facts.
  for(const opts of [{count:2,length:540,baysPerSide:46,use:'tea',shop:'tra',hour:17,poleLateral:10},{count:2,length:540,baysPerSide:12,use:'market',shop:'sap_cho',overlays:['MARKET'],hour:7}]){
  const input=world(opts),s=run(input),expected=hash(plan(s));
  assert.equal(hash(plan(run(input))),expected);assert.equal(hash(plan(run(input,shuffled))),expected);
  const cells=shuffled([...new Set(input.bays.map(b=>b.cell))]);assert.ok(cells.length>=4);
  for(const n of [1,2,4]){
   const parts=await Promise.all(Array.from({length:n},(_,i)=>worker(cells.filter((_,j)=>j%n===i),opts)));
   const merged=createDressingState(input);
   for(const row of shuffled([...new Map(parts.flatMap(p=>p.proposals).map(r=>[r.id,r])).values()]))reservePlacement(merged,row);
   const all=[...merged.items,...merged.seats];
   mergeDiagnostics(merged,parts.map(p=>p.diagnostics));
   assert.equal(hash(plan(merged)),expected,`workers=${n}`);
   assert.ok(all.length>0);t.diagnostic(`use=${opts.use} workers=${n} full-plan-sha256=${expected}`);
  }
  }
 });
 test('all four source layouts: complete pieces, repeats, pitch, tea on the actual tabletop, extras and seat parents',()=>{
  const cases=[['tra_da','tea','tra',17],['food_inox','food','pho',7],['nhau','drink_night','bia',19],['cafe_lowback','cafe','ca_phe',7]];
  for(const [name,use,shop,hour] of cases){
   const s=run(world({count:10,use,shop,hour,baysPerSide:4,length:name==='nhau'?260:240})),groups=[...groupRows(s).values()].filter(g=>g.some(r=>r.layout===name&&r.pass===5&&r.item!=='stools_stack'));
   assert.ok(groups.length>0,name);
   for(const g of groups){
    const q=g.filter(r=>r.pass===5),base=q.filter(r=>Number.isInteger(r.partIndex)),source=RULES.quan_sets[name];
    assert.ok(base.length>=source.items.length);assert.equal(base.length%source.items.length,0);
    for(const r of base){
     assert.equal(r.item,source.items[r.partIndex][0]);assert.ok(r.groupId);assert.ok(r.repeatIndex>=0);assert.ok(r.rowIndex>=0);
     assert.equal(r.sourceYaw,source.items[r.partIndex][2]*Math.PI/180);
     const bay=s.input.bays.find(b=>b.id===r.bayId),side=s.input.sides.find(S=>S.id===r.side),baseYaw=Math.atan2(-side.nx,-side.nz),offset=source.items[r.partIndex][1];
     if(r.anchorKind==='facade'&&Array.isArray(offset)){
      const localX=(r.pose.x-bay.pose.x)*Math.cos(baseYaw)-(r.pose.z-bay.pose.z)*Math.sin(baseYaw);
      const localZ=(r.pose.x-bay.pose.x)*Math.sin(baseYaw)+(r.pose.z-bay.pose.z)*Math.cos(baseYaw);
      const n=1+Math.max(...base.map(x=>x.repeatIndex)),evening=name==='nhau'&&hour>=18;
      assert.ok(Math.abs(localX-(offset[0]+(evening?0:(r.repeatIndex-(n-1)/2)*(source.repeat_pitch_m||0))))<1e-8);
      assert.ok(Math.abs(localZ-(offset[2]+r.rowIndex*source.footprint_m[1]+(evening?r.repeatIndex*source.repeat_pitch_m:0)))<1e-8);
     }

     if(r.item==='tea_kit'){const table=g.find(t=>t.id===r.supportId);assert.ok(table);assert.equal(r.pose.y,table.pose.y+.45);assert.equal(r.pose.x,table.pose.x);assert.equal(r.pose.z,table.pose.z);}
     if(r.seatSlots)for(const slot of r.seatSlots){assert.equal(slot.groupId,r.groupId);assert.equal(slot.parentId,r.id);assert.ok(Number.isFinite(slot.pose.yaw));}
    }
    for(const a of base.filter(r=>r.partIndex===0&&r.rowIndex===0)){
     const b=base.find(r=>r.partIndex===0&&r.rowIndex===0&&r.repeatIndex===a.repeatIndex+1);
     if(b)assert.ok(Math.abs(Math.hypot(a.pose.x-b.pose.x,a.pose.z-b.pose.z)-source.repeat_pitch_m)<1e-8);
    }
    assert.ok(g.filter(r=>r.kind==='umbrella').length<=1,'one owner for set umbrellas');
    for(const [item,probability] of Object.entries(source.extra||{})){const present=rng(g[0].side,g[0].groupId+':extra:'+item,item.startsWith('umb_')?4:5)()<probability;assert.equal(g.some(r=>r.item===item),present);}
    const expectedSeats=source.people_slots*(1+Math.max(...base.map(r=>r.repeatIndex)))*(1+Math.max(...base.map(r=>r.rowIndex)));assert.equal(q.reduce((n,r)=>n+(r.seatSlots?.length||0),0),expectedSeats);
    for(const r of g)for(const t of r.partTransforms){const p=KIT.items.find(i=>i.id===r.item).parts[t.index];assert.equal(t.pitch,(p.rx||0)*Math.PI/180);assert.equal(t.yaw,(p.ry||0)*Math.PI/180);assert.equal(t.roll,(p.rz||0)*Math.PI/180);}
   }
   if(name==='tra_da')assert.ok(groups.some(g=>g.some(r=>r.item==='ice_box'))&&groups.some(g=>g.some(r=>r.item==='umb_round_20_tilt')));
   if(name==='nhau')for(const extra of Object.keys(RULES.quan_sets[name].extra))assert.ok(groups.some(g=>g.some(r=>r.item===extra)),extra);
  }
 });
 test('all eight cart/stall IDs and four umbrellas are reachable from source-seeded fixtures',()=>{
  const found=new Set();
  for(const opts of [
   {use:'market',shop:'sap_cho',overlays:['MARKET','PORT'],hour:7},
   {use:'food',shop:'banh_mi',hour:7},
   {use:'cafe',shop:'giai_khat',hour:18},
   {use:'office',family:'highrise',gate:true,hour:9},
   {use:'cafe',shop:'ca_phe',overlays:['PARK_EDGE'],gate:true,gateAlong:118,classCode:'r',hour:9,count:12},
   {use:'market',shop:'sap_cho',hour:7,count:12},
  ])for(const r of rows(run(world({count:4,baysPerSide:4,...opts}))))found.add(r.item);
  for(const item of KIT.items.filter(i=>['cart','umbrella'].includes(i.cat)))assert.ok(found.has(item.id),item.id);
 });
 test('hour curves use a stable threshold, closed shops leave only a source-probability stack, unrelated geometry stays fixed',()=>{
  const a=run(world({count:8,hour:7})),b=run(world({count:8,hour:8})),closed=run(world({count:8,hour:2})),missing=run(world({count:8,hour:null}));
  const openRows=rows(a).filter(r=>r.pass===5&&r.item!=='stools_stack');assert.ok(openRows.length>0);
  assert.ok(closed.seats.length>0);assert.ok(closed.seats.every(r=>r.item==='stools_stack'));
  assert.equal(missing.seats.length,0);assert.ok(!rows(missing).some(r=>KIT.items.find(i=>i.id===r.item)?.cat==='cart'));
  const bins=s=>s.items.filter(r=>r.item==='bin_120');assert.deepEqual(bins(a),bins(b));assert.deepEqual(bins(a),bins(closed));
  const old=new Map(openRows.map(r=>[r.id,r]));for(const r of rows(b).filter(r=>r.pass===5&&old.has(r.id)))assert.deepEqual(r,old.get(r.id));
  const c=createDressingState(world({count:8,hour:2}));const eligible=c.bays.filter(B=>SIGNS.shop_types[B.choice.shopType]?.quan);
  for(const B of eligible){const expected=rng(B.side,B.id+':closed',5)()<.5;assert.equal(closed.seats.some(r=>r.bayId===B.id),expected);}
 });
 test('source 60–90m bin runs, 1.5m lobby bollards and bounded carts require actual corner/gate facts',()=>{
  const s=run(world({count:2,length:240,use:'office',shop:'ngan_hang',family:'highrise',gate:true,hour:9}));
  for(const side of s.input.sides){
   const bins=s.items.filter(r=>r.side===side.id&&r.item==='bin_120').sort((a,b)=>a.along-b.along);assert.ok(bins.length>=2);
   for(let i=1;i<bins.length;i++)assert.ok(bins[i].along-bins[i-1].along>=60&&bins[i].along-bins[i-1].along<=90);
   const bollards=s.items.filter(r=>r.side===side.id&&r.item==='bollard');assert.ok(bollards.length>0);assert.ok(bollards.every(r=>r.pitch===1.5));
  }
  const noGate=run(world({count:1,overlays:['PARK_EDGE'],use:'retail',shop:'cua_hang',hour:10}));
  assert.ok(!rows(noGate).some(r=>r.kind==='cart'));assert.ok(noGate.stats.kerb.missingParkGates>0);
  const carts=s.items.filter(r=>r.kind==='cart');for(let i=0;i<carts.length;i++)for(let j=0;j<i;j++)if(carts[i].side===carts[j].side)assert.ok(Math.abs(carts[i].along-carts[j].along)>=40);
 });
 test('complete footprints reject tight pavement, door, pole, tree, pano, walk, carriage body and low canopy atomically',()=>{
  const input=world({count:1,use:'tea',shop:'tra',hour:17,baysPerSide:4}),clear=run(input),g=[...groupRows(clear).values()].find(g=>g.some(r=>r.item==='tea_kit'));
  assert.ok(g);const target=g.find(r=>r.item==='stool_low_red'),gid=target.groupId;
  for(const [label,cb] of [
   ['pole',{obstHit:(x,z)=>Math.hypot(x-target.pose.x,z-target.pose.z)<.12}],
   ['tree',{obstHit:(x,z)=>Math.hypot(x-target.pose.x,z-target.pose.z)<.5}],
   ['pano',{nearPano:(x,z)=>Math.hypot(x-target.pose.x,z-target.pose.z)<3}],
   ['body',{onCarriage:(x,z)=>Math.hypot(x-target.pose.x,z-target.pose.z)<.3}],
  ]){const s=run(world({count:1,use:'tea',shop:'tra',hour:17,baysPerSide:4,...cb}));assert.ok(!rows(s).some(r=>r.groupId===gid),label);}
  const occupied={...input,sides:input.sides.map(S=>({...S,occ:S.occ.map(()=>4)}))};assert.equal(run(occupied).seats.length,0);
  const narrow=run(world({count:3,width:1.6,use:'tea',shop:'tra',hour:17}));assert.equal(narrow.seats.filter(r=>r.item!=='stools_stack').length,0);
  const door=run(world({count:1,use:'tea',shop:'tra',hour:17,baysPerSide:4,doors:[{x:target.pose.x,z:53,width:1.2,depth:10,isShop:false,normal:[0,0,-1]}]}));assert.ok(!rows(door).some(r=>r.groupId===gid));
  for(const r of rows(clear).filter(r=>r.kind==='umbrella')){assert.ok(r.canopyBounds.min[1]+(r.canopyBounds.space==='world'?0:r.pose.y)>=4.6-1e-8);assert.ok(Math.abs(r.geometryBody.min[1])<1e-8);}
 });
 test('waterfront seating faces water; villa, warehouse, civic and alley hard rules survive all profiles',()=>{
  for(const family of ['french_villa','warehouse','civic','pagoda']){
   const s=run(world({family,use:'cafe',shop:'ca_phe',hour:9}));
   if(family==='french_villa'||family==='warehouse')assert.ok(!rows(s).some(r=>r.kind==='umbrella'));
   if(family!=='warehouse')assert.equal(s.seats.length,0);
  }
  const s=run(world({count:6,use:'cafe',shop:'ca_phe',hour:7,overlays:['WATERFRONT'],angle:.3}));
  const chairs=s.seats.filter(r=>r.item==='chair_lowback_blue');assert.ok(chairs.length);
  for(const r of chairs){const S=s.input.sides.find(x=>x.id===r.side);assert.ok(Math.abs(Math.sin(r.pose.yaw)-S.nx)<1e-9);assert.ok(Math.abs(Math.cos(r.pose.yaw)-S.nz)<1e-9);}
 });
 test('MARKET morning target, admissible, accepted and rejected metres remain separate on insufficient pavement',()=>{
  const wide=run(world({count:1,use:'market',shop:'sap_cho',overlays:['MARKET'],hour:7,baysPerSide:4}));
  const narrow=run(world({count:1,use:'market',shop:'sap_cho',overlays:['MARKET'],hour:7,width:1.6,baysPerSide:4}));
  for(const s of [wide,narrow])for(const m of s.stats.kerb.market){assert.equal(m.targetMetres,m.freeMetres*.5);assert.ok(m.admissibleMetres>=m.acceptedMetres-1e-8);assert.ok(Math.abs(m.rejectedMetres-(m.attemptedMetres-m.acceptedMetres))<1e-8);}
  assert.ok(wide.stats.kerb.market[0].acceptedMetres>=wide.stats.kerb.market[0].targetMetres);
  assert.ok(narrow.stats.kerb.market[0].targetMetres>0);assert.equal(narrow.stats.kerb.market[0].admissibleMetres,0);assert.equal(narrow.stats.kerb.market[0].acceptedMetres,0);
 });
 test('profiles count pieces per cell, trim whole groups with unchanged nested transforms and retain denied T3 slots',()=>{
  const s=run(world({count:2,length:240,width:12,baysPerSide:70,use:'cafe',shop:'ca_phe',hour:7}));
  const target=s.seats.find(r=>r.partIndex===0);assert.ok(target);
  reservePlacement(s,{id:'canonical-blocker',groupId:'canonical-blocker',pass:6,kind:'bike',side:target.side,pose:{...target.pose},body:target.body});
  assert.ok(!s.seats.some(r=>r.groupId===target.groupId));
  const before=hash([...s.privateOccupancy]);let above=null;
  for(const profile of ['T3','T2','T2M','T1','T0']){
   const p=finishDressingPlan(s,profile),all=rows(p),ids=new Map(all.map(r=>[r.id,r]));
   if(above)for(const r of all)assert.deepEqual(r,above.get(r.id));above=ids;
   for(const cell of new Set(all.map(r=>r.cell)))for(const bucket of ['quan_items','umbrellas','clutter'])assert.ok(all.filter(r=>r.cell===cell&&r.bucket===bucket).reduce((n,r)=>n+r.count,0)<=RULES.caps.instances[profile][bucket]);
   for(const g of p.groups){const full=s.groups.find(x=>x.id===g.id);assert.deepEqual(g.members,full.members);}
   if(profile==='T0')assert.equal(p.seats.length,0);
  }
  assert.equal(hash([...s.privateOccupancy]),before);assert.ok(s.rejectionCounts['private-occupancy']>0);
  const denied=new Set(s.rejections.map(r=>r.id));assert.ok(rows(finishDressingPlan(s,'T1')).every(r=>!denied.has(r.id)));
 });
 test('actual corner/gate facts and nearby free poles; missing trees are diagnosed, never fabricated',()=>{
  const corners=run(world({count:2,length:90,junction:true,use:'food',shop:'banh_mi',hour:7,baysPerSide:1}));
  assert.ok(corners.items.some(r=>r.anchorKind==='corner'));
  const noCorner=run(world({count:2,length:90,use:'retail',shop:'cua_hang',hour:7}));assert.ok(!noCorner.items.some(r=>r.anchorKind==='corner'));
  const opts={count:10,use:'residential',shop:null,hour:17,poleLateral:10};
  const tea=run(world(opts)),teaGroups=[...groupRows(tea).values()].filter(g=>g.some(r=>r.anchorKind==='pole'));
  assert.ok(teaGroups.length>0);assert.ok(tea.stats.seating.treeAnchorsUnavailable);
  for(const g of teaGroups){const table=g.find(r=>r.item==='table_low_blue');assert.ok(table);const source=tea.input.poleI.find(p=>g[0].groupId.includes('/pole/'+p.x+':'+p.z+'/'));assert.ok(source);assert.ok(Math.hypot(source.x-table.pose.x,source.z-table.pose.z)<3);}
  const closed=run(world({...opts,hour:2}));assert.equal(closed.seats.length,0);
 });
 test('park carts remain at the kerb and reject a continuous walk lane; R/H/W keep their authored gaps',()=>{
  const opts={count:12,overlays:['PARK_EDGE'],gate:true,gateAlong:118,use:'cafe',shop:'ca_phe',hour:9};
  const residential=run(world({...opts,classCode:'r'})),carts=residential.items.filter(r=>r.anchorKind==='park-gate');assert.ok(carts.length);
  for(const r of carts){const S=residential.input.sides.find(s=>s.id===r.side),lat=(r.pose.x-S.ax)*S.nx+(r.pose.z-S.az)*S.nz;assert.ok(lat>=S.xs.curb&&lat<=S.xs.curb+.7);}
  const through=run(world({...opts,classCode:'t'}));assert.ok(!through.items.some(r=>r.anchorKind==='park-gate'));
  for(const classCode of ['h','w']){const s=run(world({count:2,width:1.5,classCode,use:'tea',shop:'tra',hour:17}));assert.equal(s.seats.length,0);assert.ok(s.stats.dressingRejections.some(r=>r.reason==='alley-walk-lane'));}
  const r=run(world({count:4,width:3,classCode:'r',use:'tea',shop:'tra',hour:17}));
  for(const row of r.seats){const S=r.input.sides.find(s=>s.id===row.side);const along=(row.pose.x-S.ax)*S.ux+(row.pose.z-S.az)*S.uz;assert.ok(along%10>=.8-1e-8);}
 });
 test('evening nhau leaves a 0.8m cross-gap every 10m on T and uses source spill direction only on R/T',()=>{
  const t=run(world({count:2,baysPerSide:12,use:'drink_night',shop:'bia',hour:19}));
  assert.ok(t.stats.dressingRejections.some(r=>r.reason==='evening-gap'));
  const clear=run(world({count:2,baysPerSide:24,use:'drink_night',shop:'bia',hour:19}));assert.ok(clear.seats.length);
  for(const row of clear.seats){const S=clear.input.sides.find(s=>s.id===row.side);const along=(row.pose.x-S.ax)*S.ux+(row.pose.z-S.az)*S.uz;assert.ok(along%10>=.8-1e-8);}
  const s=run(world({count:2,baysPerSide:4,classCode:'s',use:'drink_night',shop:'bia',hour:19}));
  const g=[...groupRows(s).values()].find(g=>g.filter(r=>r.partIndex===0).length>=2);assert.ok(g);
  const tables=g.filter(r=>r.partIndex===0);assert.ok(Math.abs(tables[0].pose.z-tables[1].pose.z)<1e-8);
 });
 test('earlier pass 1/2 descriptors, sequences, wires and colliders remain byte-identical',()=>{
  need();const input=world({count:2}),s=createDressingState(input);poles.run(s);wires.run(s);
  const before=hash({items:s.items,wires:s.wires,colliders:s.colliders,seq:s.seq}),ids=new Set(s.items.map(r=>r.id));
  kerbPass.run(s);seatingPass.run(s);
  assert.equal(hash({items:s.items.filter(r=>ids.has(r.id)),wires:s.wires,colliders:s.colliders,seq:s.seq}),before);
 });
 test('canopy rim checks include ground height and tall obstacles beyond the supporting pole',()=>{
  const opts={count:3,use:'tea',shop:'tra',hour:17,baysPerSide:4},s=run(world(opts));
  const u=s.items.find(r=>r.kind==='umbrella');assert.ok(u);const b=u.canopyBounds;
  assert.equal(b.space,'world');const x=b.min[0]+.05,z=b.min[2]+.05;
  for(const facts of [{groundY:(a,c)=>2+(Math.hypot(a-x,c-z)<.25?.2:0)},{obstHit:(a,c)=>Math.hypot(a-x,c-z)<.25}]){
   const blocked=run(world({...opts,...facts}));assert.ok(!rows(blocked).some(r=>r.groupId===u.groupId));
  }
 });
 test('free tea needs no invented facade, and twin-pole shafts reject their actual full footprint',()=>{
  const bare=run(world({count:8,frontages:false,poleLateral:10,hour:17}));assert.equal(bare.bays.length,0);assert.ok(bare.seats.length);assert.ok(bare.seats.every(r=>!r.bayId&&r.shopType==='tra'));
  const input=world({count:1}),clear=run(input),bin=clear.items.find(r=>r.item==='bin_120'),S=input.sides[0];assert.ok(bin);
  const blocked=run({...input,trafoI:[{x:bin.pose.x+1.1*S.ux,z:bin.pose.z+1.1*S.uz,y:2,heading:0,kind:2,S}]});
  assert.ok(!blocked.items.some(r=>r.id===bin.id));assert.ok(blocked.stats.dressingRejections.some(r=>r.id===bin.groupId&&r.reason==='pole'));
 });
 test('source provenance, no caller mutation, no NPC/renderer/registry dependencies and finite plan data',()=>{
  need();const pins={street_kit:'cd5197b6507ad2d82d4c01e5f180f60ac04a2f2b6a897aeb5e04509a1bc9e89d',street_rules:'60aa1afd8bee51e6d0d266ff7d96b85fc570a8a08bc8d2d81eede79c757411b7',sign_system:'464335ead546a49da31475d35c1cb3c6bc54e055da1f0ca1223303317b582b8b'};
  for(const [name,pin] of Object.entries(pins))assert.equal(hash(fs.readFileSync(new URL('content/gfx/'+name+'.json',root))),pin);
  const input=world(),before=JSON.stringify(input);immutable(input);const p=plan(run(input));assert.equal(JSON.stringify(input),before);assert.ok(Object.isFrozen(p));
  const walk=x=>{if(typeof x==='number')assert.ok(Number.isFinite(x));else if(x&&typeof x==='object'){assert.ok(!(x instanceof Map));for(const v of Object.values(x))walk(v);}else assert.notEqual(typeof x,'function');};walk(p);
  for(const file of ['kerb','seating','stalls']){const src=fs.readFileSync(new URL(`js/gfx/street/${file}.js`,root),'utf8');assert.doesNotMatch(src,/Math\.random|Date\.now|window\.|document\.|from ['"][^'"]*(?:renderer|traffic|actors|facade|parked|clutter)\.js/);}
 });
 test('XB5b3BFU real OSM tree positions become optional sorted frozen anchors without collision inference',()=>{
  const cases=inputIdentityCases(),expected=[...new Set(worldFilteredTrees().map(([x,z])=>'tree:'+x+':'+z))].sort();
  const adaptedSL=world({count:0,sides:cases.sl.sides,SL:{sides:cases.sl.sides}});
  for(const input of [cases.road,cases.sl,adaptedSL]){
   assert.ok(Array.isArray(input.treeAnchors),'world/SL adapter must expose real tree facts');
   assert.deepEqual(input.treeAnchors.map(t=>t.id),expected);
   assert.ok(Object.isFrozen(input.treeAnchors));assert.ok(!Object.hasOwn(input,'trees'),'keep the pre-existing parked input independent');
   for(const T of input.treeAnchors){assert.equal(T.kind,'tree');assert.ok(Object.isFrozen(T));assert.ok(TREES.some(([x,z])=>x===T.x&&z===T.z));}
  }
  const source=[...TREES.slice(0,4),TREES[0],{id:'ambiguous',x:1,z:2},{id:'ambiguous',x:3,z:4},[NaN,0],{x:0,z:0,kind:'pole'}],before=JSON.stringify(source);
  const prepare=treeAnchors=>world({count:1,treeAnchors,obstHit:()=>{throw Error('cannot enumerate trees from collision queries');}});
  const a=prepare(source),b=prepare([...source].reverse());
  assert.equal(JSON.stringify(source),before);assert.ok(!Object.isFrozen(source));assert.equal(hash(a.treeAnchors),hash(b.treeAnchors));
  assert.equal(a.treeAnchors.length,4);assert.deepEqual(a.treeAnchors.map(t=>[t.x,t.z]).sort(),TREES.slice(0,4).slice().sort());
  assert.ok(!Object.hasOwn(cases.supplied,'treeAnchors'),'custom sides must not inherit unrelated world coordinates');
 });
 test('XB5b3BFU pre-existing input fields and nonempty pass 1/2 bytes match captured base pins',()=>{
  const baseline=JSON.parse(fs.readFileSync(new URL('tests/fixtures/gfx_xb5b3/input_before_tree.json',root),'utf8'));
  for(const [name,input] of Object.entries(inputIdentityCases(treeTeaOptions().treeAnchors))){
   const old=Object.fromEntries(Object.entries(input).filter(([key])=>key!=='treeAnchors')),bytes=JSON.stringify(old),pin=baseline[name];
   assert.deepEqual(Object.keys(old),pin.keys,name);assert.equal(Buffer.byteLength(bytes),pin.bytes,name);assert.equal(hash(bytes),pin.sha256,name);
   const s=createDressingState(input);poles.run(s);wires.run(s);
   assert.equal(s.items.length,pin.pass12Items);assert.equal(s.wires.length,pin.pass12Wires);
   assert.equal(hash({items:s.items,wires:s.wires,colliders:s.colliders,seq:s.seq}),pin.pass12Sha256,name);
  }
  assert.ok(baseline.supplied.pass12Items>0&&baseline.supplied.pass12Wires>0,'identity includes real earlier-pass output');
 });
 test('XB5b3BFU positive tea at source trees reserves complete groups and a shared pass-4 umbrella',()=>{
  const opts=treeTeaOptions(),before=JSON.stringify(opts),input=world(opts),s=run(input),groups=[...groupRows(s).values()].filter(g=>g.some(r=>r.anchorKind==='tree'));
  assert.equal(groups.length,4,'positive tree-tea fixture must actually place tea');
  assert.equal(JSON.stringify(opts),before);assert.ok(!Object.hasOwn(s.stats.seating,'treeAnchorsUnavailable'));
  assert.ok(groups.some(g=>g.some(r=>r.pass===4&&r.kind==='umbrella')));
  for(const g of groups){
   const source=input.treeAnchors.find(t=>t.id===g[0].anchorId),table=g.find(r=>r.item==='table_low_blue');
   assert.ok(source&&table);assert.ok(TREES.some(([x,z])=>x===source.x&&z===source.z));
   assert.ok(Math.hypot(source.x-table.pose.x,source.z-table.pose.z)<3);
   assert.ok(g.every(r=>r.anchorId===source.id&&r.anchorKind==='tree'&&r.layout==='tra_da'&&r.groundUse==='tea'&&r.shopType==='tra'&&r.hourCurve==='tea'));
   assert.equal(g.filter(r=>Number.isInteger(r.partIndex)).length,RULES.quan_sets.tra_da.items.length);
   assert.equal(g.reduce((n,r)=>n+(r.seatSlots?.length||0),0),RULES.quan_sets.tra_da.people_slots);
   for(const pass of [4,5])if(g.some(r=>r.pass===pass))assert.ok(g.some(r=>r.pass===pass&&r.body.space==='world'));
  }
  const bare=run(world({...opts,facades:[]}));assert.equal(bare.bays.length,0);assert.ok(bare.seats.some(r=>r.anchorKind==='tree'));assert.ok(bare.seats.every(r=>!r.bayId));
  const p=plan(s);assert.equal(new Set(rows(p).map(r=>r.id)).size,rows(p).length);assert.ok(p.seats.some(r=>r.anchorKind==='tree'));
 });
 test('XB5b3BFU blocked tree tea rejects the full floor, canopy and occupied pavement atomically',()=>{
  const opts=treeTeaOptions(),clear=run(world(opts)),g=[...groupRows(clear).values()].find(g=>g.some(r=>r.anchorKind==='tree'&&r.kind==='umbrella'));
  assert.ok(g,'blocked fixture needs a positive tree group including its umbrella');
  const gid=g[0].groupId,body=g[0].body,canopy=g.find(r=>r.kind==='umbrella').canopyBounds;
  const bodyPoint=[body.max[0]-.1,body.max[2]-.1],canopyPoint=[canopy.min[0]+.05,canopy.max[2]-.05];
  assert.ok(canopyPoint[0]<body.min[0],'canopy test reaches beyond the body envelope');
  for(const [point,reason] of [[bodyPoint,'ground-obstacle'],[canopyPoint,'canopy-obstacle']]){
   const blocked=run(world({...opts,obstHit:(x,z)=>Math.hypot(x-point[0],z-point[1])<.25}));
   assert.ok(!rows(blocked).some(r=>r.groupId===gid),reason);
   assert.ok(blocked.stats.dressingRejections.some(r=>r.id===gid&&r.reason===reason),reason);
  }
  const occupied=run(world({...opts,sides:opts.sides.map(S=>({...S,occ:Array(S.n).fill(4)}))}));
  assert.ok(!rows(occupied).some(r=>r.anchorKind==='tree'));assert.ok(occupied.stats.dressingRejections.some(r=>r.id===gid&&r.reason==='canonical-occupancy'));
 });
 test('XB5b3BFU tree candidates use class.quan times 0.15 and the independent source tea curve',async()=>{
  const {quanGroups}=await import('../js/gfx/street/stalls.js');let present=0,absent=0;
  for(const c of ['p','s','t','r','h','w'])for(const hour of [null,2,7,17,23]){
   const opts=treeTeaOptions(),input=world({...opts,hour,sides:opts.sides.map(S=>({...S,c}))}),state=createDressingState(input);
   const expected=[];
   for(const S of input.sides)for(const T of input.treeAnchors){
    const along=T.x-S.ax,lateral=T.z-S.az;if(along<0||along>S.L||lateral<S.xs.curb||lateral>S.xs.fac)continue;
    const id=S.id+'/tree/'+T.id;
    if(hour!==null&&rng(S.id,id+':tea',5)()<RULES.classes[c.toUpperCase()].quan*.15&&rng(S.id,id+':hour',5)()<RULES.hours.tea[Math.floor(hour)])expected.push(id+'/quan');
   }
   const actual=quanGroups(state).filter(g=>g.rows.some(r=>r.anchorKind==='tree')).map(g=>g.id);
   assert.deepEqual(actual,expected.sort(),`${c} hour=${hour}`);present+=actual.length;absent+=input.treeAnchors.length-actual.length;
  }
  assert.ok(present>0&&absent>0,'exercise both sides of the source thresholds');
 });
 test('XB5b3BFU missing, empty, unrelated and legacy tree facts remain distinct',()=>{
  const missing=run(world({count:1,hour:17,poleI:[]}));assert.equal(missing.stats.seating.treeAnchorsUnavailable,true);assert.ok(!missing.seats.some(r=>r.anchorKind==='tree'));
  const opts=treeTeaOptions(),empty=run(world({...opts,treeAnchors:[]}));assert.ok(!Object.hasOwn(empty.stats.seating,'treeAnchorsUnavailable'));assert.ok(!rows(empty).some(r=>r.anchorKind==='tree'));
  const outside=run(world({...opts,sides:opts.sides.map(S=>({...S,az:S.az-100}))}));assert.ok(!rows(outside).some(r=>r.anchorKind==='tree'));
  for(const callback of ['inBuilding','onCarriage','nearPano']){const blocked=run(world({...opts,[callback]:()=>true}));assert.ok(!rows(blocked).some(r=>r.anchorKind==='tree'),callback);}
 });
 test('XB5b3BFU tree tea keeps full-plan hash parity across shuffled input and 1/2/4 worker shards',async t=>{
  const opts=treeTeaOptions(),input=world(opts),s=run(input),expected=hash(plan(s));
  assert.ok(s.seats.some(r=>r.anchorKind==='tree'));assert.equal(hash(plan(run(input,shuffled))),expected);
  assert.equal(hash(plan(run(world({...opts,treeAnchors:[...opts.treeAnchors].reverse(),sides:[...opts.sides].reverse(),facades:[...opts.facades].reverse()})))),expected);
  const cells=shuffled([...new Set(input.bays.map(b=>b.cell))]);assert.ok(cells.length>=4);
  for(const n of [1,2,4]){
   const parts=await Promise.all(Array.from({length:n},(_,i)=>worker(cells.filter((_,j)=>j%n===i),opts))),merged=createDressingState(input);
   for(const row of shuffled([...new Map(parts.flatMap(p=>p.proposals).map(r=>[r.id,r])).values()]))reservePlacement(merged,row);
   mergeDiagnostics(merged,parts.map(p=>p.diagnostics));
   assert.equal(hash(plan(merged)),expected,`tree workers=${n}`);t.diagnostic(`tree workers=${n} full-plan-sha256=${expected}`);
  }
 });
 test('XB5b3BFUFU every default anchor passes the actual world OSM pure filter and is marked candidate',()=>{
  const before=JSON.stringify(TREES),accepted=worldFilteredTrees();
  const expected=[...new Set(accepted.map(([x,z])=>'tree:'+x+':'+z))].sort();
  assert.ok(expected.length>0&&expected.length<TREES.length,'exercise both accepted and rejected real trees');
  const cases=inputIdentityCases();
  const alias=world({count:0,sides:cases.sl.sides,SL:{sides:cases.sl.sides},groundHeightNoDeck:()=>99,isWater:()=>true,
   obstHit:()=>{throw Error('the pure adapter cannot resolve runtime tree collisions');}});
  for(const input of [cases.road,cases.sl,alias]){
   assert.deepEqual(input.treeAnchors.map(t=>t.id),expected,'default anchors equal the world pure-filter set');
   assert.ok(Object.isFrozen(input.treeAnchors));
   for(const T of input.treeAnchors){assert.equal(T.candidate,true);assert.ok(Object.isFrozen(T));}
  }
  assert.equal(JSON.stringify(TREES),before,'never mutate generated source positions');
 });
 test('XB5b3BFUFU explicit tree facts retain caller authority, candidate flags and source precedence',()=>{
  const [x,z]=LM.opera,source=[{id:'caller-tree',kind:'tree',x,z,candidate:true}],before=JSON.stringify(source);
  const ctx={footprints:emptyFP(),treeAnchors:source},raw={roadIndices:[],panoSpots:[]};
  const fromContext=prepareStreetInput(raw,ctx);
  assert.deepEqual(fromContext.treeAnchors,source,'explicit facts are not reinterpreted as default world trees');
  const plain=prepareStreetInput({...raw,treeAnchors:[[x,z]]},ctx);
  assert.deepEqual(plain.treeAnchors,[{id:'tree:'+x+':'+z,kind:'tree',x,z}]);
  assert.deepEqual(prepareStreetInput({...raw,treeAnchors:[]},ctx).treeAnchors,[]);
  assert.ok(!Object.hasOwn(prepareStreetInput({...raw,treeAnchors:null},ctx),'treeAnchors'));
  assert.equal(JSON.stringify(source),before);assert.ok(!Object.isFrozen(source));assert.ok(!Object.isFrozen(source[0]));
  const roundTrip=prepareStreetInput({...raw,treeAnchors:fromContext.treeAnchors},{footprints:emptyFP()});
  assert.deepEqual(roundTrip.treeAnchors,source,'normalizing a candidate again must retain its flag');
  const duplicates=[source[0],{...source[0],candidate:false}];
  for(const treeAnchors of [duplicates,[...duplicates].reverse()]){
   assert.deepEqual(prepareStreetInput({...raw,treeAnchors},ctx).treeAnchors,source,'duplicate candidate flags merge conservatively in either order');
  }
 });
}
