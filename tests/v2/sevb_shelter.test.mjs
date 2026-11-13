await import('../net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {default:fs}=await import('node:fs');
const {execFileSync}=await import('node:child_process');
const {randomUUID}=await import('node:crypto');
const {content,read}=await import('./fixtures/g12_content.mjs');
const {database}=await import('./fixtures/nx74/nx74_database.mjs');
const {migrate}=await import('../../server/src/db/migrate.js');
const {createNpcRel}=await import('../../server/src/game/npc_rel.js');
const {createNpcSolo}=await import('../../js/v2/solo/npc.js');
const {createMemorySoloStore}=await import('./harness.mjs');
const {npcStateAt}=await import('../../js/shared/v2/npc_schedule.js');
const {GAME_DAY_S,V2_CLOCK_EPOCH_MS,gameTime,gameHourFloat}=await import('../../js/shared/v2/clock.js');
const c=content(),{anchors,paths}=c,rec=id=>c.records.find(r=>r.id===id);
const tables={events:read('content/v2/events.json'),world_v2:read('content/v2/world_v2.json')};
const shelter=await import('../../js/shared/v2/npc80/shelter.js').then(m=>m.createStreetShelter(tables)).catch(()=>undefined);
const time=at=>({...gameTime(at),hourFloat:gameHourFloat(at)});
const instant=(day,hour)=>Math.ceil(V2_CLOCK_EPOCH_MS+(day*24+hour)*GAME_DAY_S*1000/24);
const witnessAt=1793563610938,witnessId='npc.n77_chi_loan';
const {streetEventsAt,streetScheduleForDay}=await import('../../js/shared/v2/world/street.js');
const zones=Array.from({length:8},(_,i)=>`K${i+1}`);
const withoutWet=({wet,...state})=>state;
const requireShelter=()=>assert.equal(typeof shelter?.zonesAt,'function','SEVb must publish a valid street shelter source');

test('SEVb shelter event moves zone NPCs to their wet anchors',()=>{
 const s=npcStateAt(rec('npc.n77_chi_loan'),anchors,paths,time(witnessAt),{raining:false,shelter});
 assert.equal(s.anchorId,'npc.n77_chi_loan.a0.rain','SEVb npc.n77_chi_loan stayed at '+s.anchorId+' during k8.1.1');
});

test('SEVb dry-weather server talk accepts the wet point, rejects the dry point, and matches solo',async t=>{
 const {db,owner}=await database(t);await migrate(db);
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 let position={...anchors.points['npc.n77_chi_loan.a0.rain']};
 const online=owner.own(createNpcRel({...c,shelter,db,now:()=>witnessAt,weather:()=>false,
  authority:()=>({sessionId:'sevb',canPlay:true,age:'18+',position})}),s=>s.stop(),'sevb-npc');
 const solo=createNpcSolo({...c,shelter,store:createMemorySoloStore(),now:()=>witnessAt,weather:()=>false,position:()=>position});
 t.after(()=>solo.dispose());
 const wetIntent={npcId:witnessId,requestId:randomUUID()},accepted=await online.talk(account,wetIntent);
 assert.equal(accepted.ok,true,accepted.code+' !== ok at the wet point');
 assert.deepEqual(solo.talk(wetIntent),accepted);
 assert.deepEqual(online.npcState(witnessId),solo.npcState(witnessId));
 position={...anchors.points['npc.n77_chi_loan.a0']};
 const dryIntent={npcId:witnessId,requestId:randomUUID()};
 assert.equal((await online.talk(account,dryIntent)).code,'NPC_TOO_FAR');
 assert.deepEqual(solo.talk(dryIntent),await online.talk(account,dryIntent));
});

test('SEVb zones match shelter-filtered G15 street events across eight zones and 480 instants',()=>{
 requireShelter();
 assert.ok(Object.isFrozen(shelter));
 const before=JSON.stringify(tables);
 for(let day=0;day<10;day++)for(let step=0;step<48;step++){
  const at=instant(day,step/2),expected=zones.filter(zone=>streetEventsAt(tables,zone,at).some(event=>
   tables.events.rows.find(row=>row.id===event.type).effects.shelter===true));
  const actual=shelter.zonesAt(time(at));
  assert.deepEqual(actual,expected,`${day}:${step}`);assert.ok(Object.isFrozen(actual));
 }
 for(let day=9;day>=0;day--)assert.deepEqual(shelter.zonesAt({day,hourFloat:13.5}),
  zones.filter(zone=>streetScheduleForDay(tables,zone,day).some(event=>event.type==='mua_rao'&&event.startHour<=13.5&&13.5<event.endHour)));
 assert.equal(JSON.stringify(tables),before);
});

test('SEVb sources reject invalid rules, seed and time and retain an immutable content snapshot',async()=>{
 requireShelter();
 const {createStreetShelter}=await import('../../js/shared/v2/npc80/shelter.js');
 for(const bad of [undefined,null,{}, {...tables,world_v2:{streetSeed:'wrong'}},
  {...tables,events:{rows:[]}}, {...tables,events:{rows:[...tables.events.rows,tables.events.rows[0]]}},
  {...tables,events:{rows:tables.events.rows.map(row=>({...row,zoneWeights:{...row.zoneWeights,K8:0}}))}},
  {...tables,events:{rows:tables.events.rows.map(row=>({...row,effects:{shelter:1}}))}}]){
  assert.throws(()=>createStreetShelter(bad),TypeError);
 }
 for(const bad of [undefined,null,[],{}, {day:0.1,hourFloat:1},{day:Infinity,hourFloat:1},
  {day:Number.MAX_SAFE_INTEGER+1,hourFloat:1},{day:1,hourFloat:-.1},{day:1,hourFloat:24},
  {day:1,hourFloat:NaN},{day:1,hourFloat:'13.5'},{get day(){throw Error('bad');},hourFloat:1}])assert.throws(()=>shelter.zonesAt(bad),TypeError);
 const borrowed=structuredClone(tables),source=createStreetShelter(borrowed);
 borrowed.world_v2.streetSeed='wrong';borrowed.events.rows.length=0;
 assert.deepEqual(source.zonesAt({day:1,hourFloat:13.5}),shelter.zonesAt({day:1,hourFloat:13.5}));
 assert.equal(Object.isFrozen(tables),false);
});

test('SEVb half-open occurrence boundaries flip exactly like global rain, with both authored witnesses',()=>{
 requireShelter();
 for(const [id,zone,day,start,end]of [[witnessId,'K8',1,13,14],['npc.n01_linh','K1',0,7,9]]){
  for(const [hour,wet]of [[start-1e-7,false],[start,true],[(start+end)/2,true],[end-1e-7,true],[end,false]]){
   const t={day,hourFloat:hour},actual=npcStateAt(rec(id),anchors,paths,t,{raining:false,shelter});
   assert.equal(shelter.zonesAt(t).includes(zone),wet);
   assert.equal(actual.wet,wet);assert.deepEqual(actual,npcStateAt(rec(id),anchors,paths,t,{raining:wet}));
  }
 }
});

test('SEVb selects the CURRENT block zone and preserves other zones, equal anchors and global rain',()=>{
 requireShelter();const t=time(witnessAt);let other=0,equal=0;
 for(const record of c.records){
  const dry=npcStateAt(record,anchors,paths,t,{raining:false}),actual=npcStateAt(record,anchors,paths,t,{raining:false,shelter});
  const block=record.schedule[dry.blockIndex],config=anchors.npcs[record.id].blocks[dry.blockIndex];
  if(!shelter.zonesAt(t).includes(block.place.zone)){assert.deepEqual(actual,dry);other++;}
  if(config.dry===config.wet){assert.deepEqual(withoutWet(actual),withoutWet(dry));equal++;}
  assert.deepEqual(npcStateAt(record,anchors,paths,t,{raining:true,shelter}),npcStateAt(record,anchors,paths,t,{raining:true}));
 }
 assert.ok(other>0);assert.ok(equal>0);
 const moved=structuredClone(rec(witnessId));moved.zone='K1';
 assert.equal(npcStateAt(moved,anchors,paths,t,{shelter}).anchorId,'npc.n77_chi_loan.a0.rain');
 moved.schedule.forEach(block=>{block.place.zone='K1';});
 assert.equal(npcStateAt(moved,anchors,paths,t,{shelter}).anchorId,'npc.n77_chi_loan.a0');
});

test('SEVb malformed shelter fails closed, including during global rain; proximity forwards it',async()=>{
 const {npcsNear}=await import('../../js/shared/v2/npc_schedule.js');
 const record=rec(witnessId),t=time(witnessAt),wet=anchors.points['npc.n77_chi_loan.a0.rain'];
 const bad=[null,{},true,()=>[],{zonesAt:[]},{zonesAt:()=>null},{zonesAt:()=>Promise.resolve([])},
  {zonesAt:()=>['K8','K8']},{zonesAt:()=>['k8']},{zonesAt:()=>['K9']},{zonesAt:()=>['K8\n']},{zonesAt:()=>[8]},
  {zonesAt:()=>Object.assign(['K9'],{[Symbol.iterator]:function*(){yield 'K8';}})},
  {zonesAt:()=>Array(1)},{zonesAt:()=>{throw Error('bad');}},{get zonesAt(){throw Error('bad');}}];
 for(const value of bad)for(const raining of [false,true]){
  const options={raining,shelter:value};
  assert.deepEqual(npcStateAt(record,anchors,paths,t,options),{ok:false,code:'NPC_STATE_UNAVAILABLE'});
  assert.deepEqual(npcsNear([record],anchors,paths,t,wet.x,wet.z,1,options),[]);
 }
 requireShelter();
 assert.equal(npcsNear([record],anchors,paths,t,wet.x,wet.z,.01,{shelter})[0].state.anchorId,'npc.n77_chi_loan.a0.rain');
});

async function clientFixture(t,{slots=0,at=witnessAt,mutate}={}){
 const THREE=await import('three'),{startNpc80}=await import('../../js/npc80/index.js');
 const {makeHumanoid}=await import('../../js/character.js'),{createDom}=await import('./fixtures/g12_dom.mjs');
 const previous=globalThis.document;globalThis.document=createDom();
 const scene=new THREE.Scene(),world={groundHeight:()=>2,footSurfaceY:()=>2,
  makeTextSprite:()=>new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.Texture()}))};
 const pool=Array.from({length:slots},()=>{const rig=makeHumanoid(),sprite=world.makeTextSprite();scene.add(rig.group,sprite);return {rig,sprite,data:{storyAnchor:{x:0,z:0}}};});
 const point=anchors.points['npc.n77_chi_loan.a0.rain'],game={tier:0,scene,world,pState:{pos:{...point}},camera:{position:slots?{...point}:{x:1e6,z:1e6}},weather:{current:{precipitation:0}}};
 let now=at,tick=0;const fetches=[];
 const service=startNpc80({game,npcs:pool,scene,world,options:{store:createMemorySoloStore(),now:()=>now,monotonic:()=>tick,
  fetch:async url=>{const file=new URL(url).pathname.split('/content/')[1],value=read('content/'+file);fetches.push(file);mutate?.(file,value);return {ok:true,json:async()=>value};}}});
 t.after(()=>{service.dispose();globalThis.document=previous;});
 await service.ready;
 return {service,pool,game,fetches,setAt(value){now=value;tick+=300;service.update(.016,tick/1000);}};
}

test('SEVb real startNpc80 renders a pooled slot at the wet anchor and flips without interpolation',async t=>{
 const f=await clientFixture(t,{slots:8});assert.equal(f.service.snapshot().status,'ready');
 assert.equal(f.fetches.length,85);assert.equal(typeof f.service.streetShelter()?.zonesAt,'function');
 const check=expected=>{
  const slot=f.pool.find(slot=>slot.npc80Record?.id===witnessId);assert.ok(slot);
  const point=anchors.points[expected];assert.equal(slot.npc80State.anchorId,expected);
  assert.equal(slot.rig.group.position.x,point.x);assert.equal(slot.rig.group.position.z,point.z);assert.equal(slot.rig.group.visible,true);
 };
 check('npc.n77_chi_loan.a0.rain');
 f.setAt(instant(1,14));check('npc.n77_chi_loan.a0');
 f.setAt(witnessAt);check('npc.n77_chi_loan.a0.rain');
});

test('SEVb invalid street content prevents client ready status',async t=>{
 const f=await clientFixture(t,{mutate:(file,value)=>{if(file==='v2/world_v2.json')value.streetSeed='wrong';}});
 assert.equal(f.service.snapshot().status,'unavailable');assert.equal(f.service.streetShelter(),undefined);
});

test('SEVb every shelter midpoint over days 0-9 agrees on client, solo and the default server loader',async t=>{
 requireShelter();
 const f=await clientFixture(t);assert.equal(f.service.snapshot().status,'ready',f.service.snapshot().stats.unavailable);
 const {register}=await import('../../server/src/api/npc.js');
 const {db}=await database(t),services=new Map(),stops=[];let at=witnessAt;
 register({db,config:{v2:{enabled:true}},nowMs:()=>at,get:name=>services.get(name),provide:(name,value)=>services.set(name,value),
  onStop:stop=>stops.push(stop),http:{get(){},post(){}}},{weather:()=>false});
 t.after(async()=>{for(const stop of stops.reverse())await stop();});
 const online=services.get('npcRel'),solo=createNpcSolo({...c,shelter:f.service.streetShelter(),store:createMemorySoloStore(),now:()=>at});
 t.after(()=>solo.dispose());
 const rows=[];let checked=0,movedTotal=0;
 for(let day=0;day<10;day++)for(const zone of zones)for(const event of streetScheduleForDay(tables,zone,day)){
  if(tables.events.rows.find(row=>row.id===event.type).effects.shelter!==true)continue;
  const hourFloat=(event.startHour+event.endHour)/2;at=instant(day,hourFloat);f.setAt(at);
  const states=f.service.snapshot().states;let moved=0,wetAnchors=0;
  for(const [i,record]of c.records.entries()){
   const client=states[i],server=online.npcState(record.id,at),local=solo.npcState(record.id,at);
   assert.deepEqual(client,server,`${event.id}:${record.id}:server`);assert.deepEqual(client,local,`${event.id}:${record.id}:solo`);
   const dry=npcStateAt(record,anchors,paths,time(at));
   if(record.schedule[dry.blockIndex].place.zone===zone){
    if(client.anchorId!==dry.anchorId)wetAnchors++;
    if(Math.hypot(client.x-dry.x,client.z-dry.z)>1e-9)moved++;
   }
   checked++;
  }
  movedTotal+=moved;rows.push({day,zone,occurrenceId:event.id,startHour:event.startHour,endHour:event.endHour,hourFloat,at,moved,wetAnchors,checked:c.records.length,equal:c.records.length});
 }
 assert.ok(rows.length>0);assert.ok(movedTotal>0);
 if(process.env.SEVB_WITNESS_OUT)fs.writeFileSync(process.env.SEVB_WITNESS_OUT,JSON.stringify({days:[0,9],zones:8,rows,checked,equal:checked,equalityPercent:100,movedTotal},null,2)+'\n');
});

test('SEVb schedule and story adapters use shelter while a supplied story snapshot remains authoritative',async()=>{
 requireShelter();
 const {scheduleNpc}=await import('../../js/npc80/schedule.js');
 const {resolveStoryNpcTarget}=await import('../../js/shared/v2/story/npc_targets.js');
 const record=rec(witnessId),state=npcStateAt(record,anchors,paths,time(witnessAt),{shelter});
 assert.deepEqual(scheduleNpc(record,anchors,paths,{}, {now:()=>witnessAt,raining:()=>false,shelter}),state);
 const target={npcId:witnessId},p=resolveStoryNpcTarget(target,{records:c.records,anchors,paths,time:time(witnessAt),shelter});
 assert.equal(p.x,state.x);assert.equal(p.z,state.z);
 const dry=npcStateAt(record,anchors,paths,time(witnessAt));
 const fromSnapshot=resolveStoryNpcTarget(target,{snapshot:{status:'ready',records:[record],states:[dry]},shelter});
 assert.equal(fromSnapshot.x,dry.x);assert.equal(fromSnapshot.z,dry.z);
});

test('SEVb meeting planning and reminder use shelter without adding a content fetch',async()=>{
 requireShelter();
 const {planMeeting,createNpcMeet}=await import('../../js/v2/npc_meet.js');
 const record=rec(witnessId),plan=planMeeting(record,anchors,paths,witnessAt,{shelter});
 assert.equal(plan.anchorId,'npc.n77_chi_loan.a0.rain');assert.equal(plan.now,true);
 const fetched=[],waypoints=[],notices=[];
 const meet=createNpcMeet({now:()=>witnessAt,shelter:()=>shelter,raining:()=>false,notify:value=>notices.push(value),
  setDestination:point=>{waypoints.push(point);return true;},fetch:async url=>{
   const file=new URL(url).pathname.split('/content/')[1];fetched.push(file);
   assert.ok(['v2/npc80/anchors.json','v2/npc80/paths.json'].includes(file));
   return {ok:true,json:async()=>read('content/'+file)};
  }});
 try{
  assert.deepEqual(await meet.plan(record),plan);
  assert.deepEqual(await meet.arm({id:record.id,name:record.name,unlocks:{meetings:true}},record,read('content/v2/npc/n77_chi_loan.json')),plan);
  assert.equal(waypoints[0].x,plan.x);assert.equal(waypoints[0].z,plan.z);
  assert.equal(meet.tick(anchors.points['npc.n77_chi_loan.a0']),true);
  assert.equal(meet.tick(anchors.points['npc.n77_chi_loan.a0.rain']),false);
  assert.equal(fetched.length,2);assert.ok(notices.length>0);
 }finally{meet.dispose();}
 // The next K1 work block begins tomorrow; do not reuse today's shelter day.
 const linh=rec('npc.n01_linh'),tomorrow=planMeeting(linh,anchors,paths,instant(0,23),{shelter});
 const expected=npcStateAt(linh,anchors,paths,{day:1,hourFloat:tomorrow.fromHour},{shelter});
 assert.equal(tomorrow.anchorId,expected.anchorId);
});

test('SEVb street help keeps the authored off-shelter dry and wet positions',async()=>{
 const {makeStreetHelpTask}=await import('../../js/shared/v2/world/street_help.js');
 const all=Object.fromEntries(['jobs','economy','ranks','events','world_v2','objects','transit_geo'].map(key=>[key,read(`content/v2/${key}.json`)]));
 const data={policy:read('content/v2/street_help.json'),tables:all,records:c.records,anchors,paths};
 for(const raining of [false,true])for(const [zone,day,hour,id]of [['K2',2,8,'npc.n18_chu_tam'],['K5',0,20,'npc.n45_anh_dat']]){
  const nowMs=instant(day,hour)+1000,occurrence=streetEventsAt(all,zone,nowMs).find(event=>event.type==='xe_chet_may');
  assert.ok(occurrence);assert.equal(shelter?.zonesAt(time(nowMs)).includes(zone),false);
  const position=npcStateAt(rec(id),anchors,paths,time(nowMs),{raining});
  const made=makeStreetHelpTask({occurrence,seed:'sevb-help',nowMs,position,raining,data});
  assert.equal(made.ok,true,JSON.stringify(made));assert.equal(made.leadNpcId,id);
 }
});

test('SEVb real food proof producers agree at a sheltered vendor, including the default server content loader',async t=>{
 requireShelter();
 const {createFoodCatalog}=await import('../../js/shared/v2/jobs/food/catalog.js');
 const {createFoodProofs}=await import('../../server/src/game/v2/food_proofs.js');
 const {createSoloFoodProofs}=await import('../../js/v2/solo/food_proofs.js');
 const {createLocalSoloStore}=await import('../../js/v2/solo/store.js');
 const catalog=createFoodCatalog({foods:read('content/v2/foods.json'),recipes:read('content/v2/recipes.json'),
  shops:read('content/v2/shops.json'),details:read('content/v2/jobs_food.json'),soFood:read('content/v2/so/am_thuc.json')});
 assert.ok(catalog.byFood);
 let witness;
 search:for(let day=0;day<10;day++)for(const zone of zones)for(const event of streetScheduleForDay(tables,zone,day)){
  if(event.type!=='mua_rao')continue;
  const at=instant(day,(event.startHour+event.endHour)/2);
  for(const food of Object.values(catalog.byFood)){
   const record=rec('npc.'+(food.seller??food.teacher));
   const dry=npcStateAt(record,anchors,paths,time(at)),wet=npcStateAt(record,anchors,paths,time(at),{shelter});
   if(wet.atWork&&!wet.moving&&Math.hypot(wet.x-dry.x,wet.z-dry.z)>4.1){witness={at,food,dry,wet};break search;}
  }
 }
 assert.ok(witness,'real sheltered food vendor must be present');
 const {at,food,dry,wet}=witness,{db}=await database(t);await migrate(db);
 const account=(await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
 const session={id:'sevb-food',accountId:account,state:'active',conn:{closed:false},v:{pending:false},entity:{x:wet.x,z:wet.z},lastAcceptT:at,connectedAt:at-10000};
 const common={catalog,now:()=>at,raining:()=>false,sessions:{byAccount:new Map([[account,session]])}};
 const online=createFoodProofs(common),injected=createFoodProofs({...common,npcs:c.records,anchors,paths,shelter});
 const legacy=createFoodProofs({...common,npcs:c.records,anchors,paths});
 const values=new Map(),store=createLocalSoloStore({storage:{getItem:key=>values.get(key)??null,setItem:(key,value)=>values.set(key,value)}});
 const solo=createSoloFoodProofs({store,catalog,npcs:c.records,anchors,paths,shelter,now:()=>at,raining:()=>false,position:()=>session.entity});
 t.after(()=>solo.dispose());
 const input={foodId:food.id,evidenceId:'sevb-find'};
 await db.tx(async q=>{
  assert.deepEqual(await online.find({q},account,input),{npcId:food.seller??food.teacher,atMs:at,verified:true});
  assert.deepEqual(await injected.find({q},account,input),await online.find({q},account,input));
  assert.equal(await legacy.find({q},account,input),null,'content injected without shelter preserves the old dry behavior');
 });
 assert.equal(solo.captureFind({foodId:food.id,requestId:'sevb-wet'}).ok,true);
 session.entity.x=dry.x;session.entity.z=dry.z;
 await db.tx(async q=>assert.equal(await online.find({q},account,input),null));
 assert.equal(solo.captureFind({foodId:food.id,requestId:'sevb-dry'}).code,'npc_absent');
});

test('SEVb server story target resolves to the same wet anchor',async()=>{
 requireShelter();
 const {createQuest3World}=await import('../../server/src/game/quest3_world.js');
 const world=createQuest3World({content:{npcs:{npcs:[]}},points:[],now:()=>witnessAt,
  npcTargets:{...c,shelter,clockReady:()=>true,raining:()=>false}});
 const actual=world.resolveTarget({npcId:witnessId}),point=anchors.points['npc.n77_chi_loan.a0.rain'];
 assert.ok(actual);assert.equal(actual.x,point.x);assert.equal(actual.z,point.z);
});

test('SEVb changed JavaScript adds no translated literal, watch token or interval',async()=>{
 const {BRAND_WATCH}=await import('../../js/brands.js');
 // SEVb's production scope (eb1d0897241); later features own their UI copy.
 const paths=[
  'js/npc80/index.js',
  'js/npc80/schedule.js',
  'js/phone/npc_contacts.js',
  'js/shared/v2/npc80/shelter.js',
  'js/shared/v2/npc_schedule.js',
  'js/shared/v2/story/npc_targets.js',
  'js/shared/v2/world/street_help.js',
  'js/v2/npc_meet.js',
  'js/v2/solo/food_proofs.js',
  'js/v2/solo/npc.js',
  'js/v2/solo/npc_gift.js',
  'server/src/api/npc.js',
  'server/src/game/npc_rel.js',
  'server/src/game/quest3_world.js',
  'server/src/game/v2/food_proofs.js',
 ];
 const diff=execFileSync('git',['diff','5a3d75c049b1d2fd84a0b33dcd1f362f6671fd99','--',...paths],
  {cwd:new URL('../../',import.meta.url),encoding:'utf8',timeout:10000});
 const shelterPath=new URL('../../js/shared/v2/npc80/shelter.js',import.meta.url);
 const source=fs.existsSync(shelterPath)?fs.readFileSync(shelterPath,'utf8'):'';
 const added=diff.split('\n').filter(line=>line.startsWith('+')&&!line.startsWith('+++')).map(line=>line.slice(1)).join('\n')+source;
 assert.doesNotMatch(added,/[\u00c0-\u024f\u1e00-\u1eff]/u);assert.doesNotMatch(added,/\bsetInterval\s*\(/);
 for(const token of BRAND_WATCH){
  const escaped=token.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  assert.doesNotMatch(added,new RegExp('(?<![\\p{L}\\p{N}])'+escaped+'(?![\\p{L}\\p{N}])','iu'));
 }
 assert.doesNotMatch(source,/\b(?:Date\.now|Math\.random|fetch|setTimeout|setInterval)\s*\(/);
});
