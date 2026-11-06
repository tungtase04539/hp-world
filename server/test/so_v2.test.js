import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createDb} from '../src/db/db.js';
import {migrate, MIGRATIONS_DIR} from '../src/db/migrate.js';
import {buildSoCatalog} from '../../js/shared/v2/so16/catalog.js';
import {validateSoRequest, validateSoResponse} from '../../js/shared/v2/so16/api.js';
import {soProgress} from '../../js/shared/v2/so.js';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';
import {scoreMissionShot} from '../../js/shared/v2/so16/missions.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {createRouter} from '../src/http/router.js';
import {eraseAccount} from '../src/admin/erase.js';
import {startServer, FEATURES} from '../src/main.js';
import {testConfig} from './helpers/client.mjs';
import {nullLogger} from '../src/log.js';

const mod = () => import('../src/game/so.js');
const api = () => import('../src/api/so.js');
const json = file => JSON.parse(fs.readFileSync(new URL('../../content/v2/' + file, import.meta.url), 'utf8'));
function catalogFixture() {
  return buildSoCatalog({index: json('so_index.json'), rows16: json('so16/rows.json'), overlay: json('so16/overlay.json'),
    missions: json('so16/missions_src.json'), kites: json('so16/kites_extra.json'),
    art: {...json('so16/art.json'), layout: json('so16/layout.json'), frames: json('so16/frames.json'), rewards: json('so16/rewards.json')}});
}
const entryId = 'so.landmarks.passport_opera';
const fishId = 'so.ca.ca01';
const storyId = 'so.stories.cc01';
const foodId = 'so.am_thuc.mon01';
const tables = ['v2_so_entry','v2_so_evidence','v2_so_reward','v2_so_receipt','v2_so_told_story','v2_so_album','v2_so_claim'];
const write = sql => /^\s*(INSERT|UPDATE|DELETE|MERGE)\b/i.test(sql);
const copy = v => structuredClone(v);

async function fixture(t, options = {}) {
  const {createSo, soHttp} = await mod();
  const db = await createDb({driver:'pglite',pgliteDir:'memory'}); t.after(() => db.close());
  await migrate(db);
  const id = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const other = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
  const catalog = options.catalog ?? catalogFixture();
  let clock = Date.parse('2026-11-06T03:00:00Z'), h = 10, sky = {state:'clear',precipitation:0};
  let pose = {x:40,y:0,z:54,mode:0,age:0};
  const events = [], trace = [], bus = createV2Bus();
  for (const kind of ['v2.so.confirmed','v2.so.seen']) bus.on(kind, payload => events.push({kind,...payload}));
  const originalTx = db.tx.bind(db);
  const wrap = q => Object.fromEntries(['query','one','exec'].map(name => [name, (sql,...args) => {
    trace.push(sql); assert.doesNotMatch(sql,/wallet_ledger|economy_items|economy_vehicles|v2_job_xp/i);
    return q[name](sql,...args);
  }]));
  db.tx = fn => originalTx(q => fn(wrap(q)));
  const service = createSo({db,catalog,now:()=>clock,position:()=>copy(pose),hour:()=>h,weather:()=>copy(sky),bus});
  return {db,id,other,catalog,service,http:soHttp(service),events,trace,originalTx,
    now:()=>clock, hour:()=>h, weather:()=>copy(sky), position:()=>copy(pose),
    advance:ms=>{clock+=ms;}, setPose:p=>{pose=p;}, setHour:n=>{h=n;}, setWeather:w=>{sky=w;}};
}
const body = (action, fields) => ({action,requestId:randomUUID(),...fields});
const visit = (f,id=entryId) => f.http.command(f.id,body('visit',{entryId:id}));
async function count(db,table,id) { return (await db.one(`SELECT count(*)::int n FROM ${table} WHERE account_id=$1`,[id])).n; }
async function empty(db,id) { for (const name of tables) assert.equal(await count(db,name,id),0,name); }
function locks(trace) {
  const account = trace.findIndex(s=>/FROM accounts .*FOR UPDATE/i.test(s));
  const advisory = trace.findIndex(s=>/pg_advisory_xact_lock\(hashtext/i.test(s));
  assert.ok(account>=0&&advisory>account,trace.join('\n'));
  assert.ok(trace.findIndex(s=>write(s))>advisory);
}

test('G16c Provides and import side effects: explicit service only, no content I/O, DB or timers while off',async()=>{
  const {createSo,importLegacySo}=await mod(),{register}=await api();
  assert.equal(typeof createSo,'function');assert.equal(typeof importLegacySo,'function');assert.equal(typeof register,'function');
  assert.match(fs.readFileSync(new URL('../src/db/migrations/228_so.sql',import.meta.url),'utf8'),/CREATE TABLE[^;(]*\bv2_so\w*/);
  const script=`import fs from 'node:fs';
    const read=fs.readFileSync;fs.readFileSync=function(file,...args){if(String(file).includes('content/v2/'))throw Error('content I/O on import/off');return read.call(this,file,...args);};
    globalThis.setInterval=()=>{throw Error('import timer');};globalThis.setTimeout=()=>{throw Error('import timer');};
    const game=await import('./server/src/game/so.js');const {register}=await import('./server/src/api/so.js');
    await register(new Proxy({config:{v2:{enabled:false}}},{get(o,k){if(k==='config')return o.config;throw Error('app access while off');}}));
    if(typeof game.createSo!=='function'||typeof game.importLegacySo!=='function')throw Error('missing exports');`;
  execFileSync(process.execPath,['--input-type=module','--eval',script],{cwd:new URL('../../',import.meta.url),stdio:'pipe'});
});

for (const schema of ['public','game']) test(`G16c migration228 ${schema}: runner, rerun, RLS, bounds, account cascade and tombstone`,async t=>{
  await mod();
  const db=await createDb({driver:'pglite',pgliteDir:'memory'}); t.after(()=>db.close());
  if(schema==='game'){await db.exec('CREATE SCHEMA game; CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE hp_game; SET search_path=game,pg_catalog,pg_temp;');db.schema='game';}
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'g16c-migrations-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  for(const name of fs.readdirSync(MIGRATIONS_DIR))if(/^\d{3}_.*\.sql$/.test(name)&&name!=='228_so.sql')fs.copyFileSync(path.join(MIGRATIONS_DIR,name),path.join(dir,name));
  await migrate(db,{dir});
  const before=(await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1',[schema])).rows.map(r=>r.tablename);
  const first=await migrate(db);assert.deepEqual(first.applied,['228_so.sql']);assert.deepEqual((await migrate(db)).applied,[]);
  const after=(await db.query('SELECT tablename FROM pg_tables WHERE schemaname=$1',[schema])).rows.map(r=>r.tablename);
  assert.deepEqual(after.filter(n=>!before.includes(n)).sort(),[...tables].sort());
  for(const r of (await db.query('SELECT relname,relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname=ANY($1)',[tables])).rows){assert.equal(r.relrowsecurity,true);assert.equal(r.relforcerowsecurity,schema==='game');}
  assert.equal((await db.one("SELECT count(*)::int n FROM pg_constraint WHERE contype='f' AND conrelid=ANY($1::regclass[]) AND confdeltype<>'c'",[tables])).n,0);
  for(const physical of [true,false]){
    const id=(await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
    const {createSo,soHttp}=await mod(); const cat=catalogFixture(), shot=makeShot(cat,Date.now());
    const svc=createSo({db,catalog:cat,now:()=>shot.capturedAtMs,position:()=>({...shot.position,mode:0,age:0}),hour:()=>10,weather:()=>({state:'clear',precipitation:0})});
    await svc.confirm(id,fishId,{kind:'catch',weightG:500}); await svc.confirm(id,storyId,{kind:'story'});
    await soHttp(svc).command(id,body('tell',{entryId:storyId,enabled:true}));
    const saved=uploadBody(shot); await soHttp(svc).albumPost(id,saved);
    const mission=cat.rows.find(r=>r.kind==='mission'&&r.hours==='any'&&r.weather==='any');
    await soHttp(svc).command(id,body('mission',{missionId:mission.id,photoId:saved.photoId,shot}));
    for(const name of tables)assert.ok(await count(db,name,id)>0,name);
    if(physical)await db.query('DELETE FROM accounts WHERE id=$1',[id]);
    else await eraseAccount({db,config:{},has:()=>false,log:nullLogger},id);
    await empty(db,id);await assert.rejects(svc.confirm(id,entryId,{kind:'proximity'}),/not_eligible/);
  }
});

test('G16c G21 import: actual callback now, five sources, all titles, silent, idempotent zero writes and rollback',async t=>{
  const f=await fixture(t),{importLegacySo}=await mod();
  await f.db.query('INSERT INTO passport_stamps(account_id,landmark_id) VALUES($1,$2)',[f.id,'opera']);
  await f.db.query('INSERT INTO tour_stamps(account_id,stamp_id) VALUES($1,$2),($1,$3)',[f.id,'stamp.opera','stamp.unknown']);
  await f.db.query('INSERT INTO life2_stamps(account_id,stamp_id) VALUES($1,$2),($1,$3)',[f.id,'opera','unknown']);
  for(const title of Object.keys(LEGACY_MAPS.titles))await f.db.query('INSERT INTO economy_titles(account_id,title_id) VALUES($1,$2)',[f.id,title]);
  await f.db.query('INSERT INTO economy_titles(account_id,title_id) VALUES($1,$2)',[f.id,'unknown_title']);
  await f.db.query('INSERT INTO account_entitlements(account_id,item_id) VALUES($1,$2),($1,$3),($1,$4)',[f.id,'hoa_5','starter_hat','title_unknown']);
  const sourceNames=['passport_stamps','tour_stamps','life2_stamps','economy_titles','account_entitlements'];
  const sources=async()=>Promise.all(sourceNames.map(name=>f.db.query(`SELECT * FROM ${name} WHERE account_id=$1 ORDER BY 2`,[f.id]).then(r=>r.rows)));
  const before=await sources();let samples=0;
  const run=q=>importLegacySo(q,f.id,{now:()=>{samples++;return f.now();}});
  const first=await f.db.tx(run);assert.equal(samples,1);assert.equal(first.added.length,41);
  assert.deepEqual(first.unmapped,[{source:'account_entitlements',id:'title_unknown'},{source:'economy_titles',id:'unknown_title'},{source:'life2_stamps',id:'unknown'},{source:'tour_stamps',id:'stamp.unknown'}]);
  assert.equal(f.events.length,0);locks(f.trace);
  f.trace.length=0;const second=await f.db.tx(run);assert.deepEqual(second.added,[]);assert.equal(second.kept.length,41);assert.equal(f.trace.filter(write).length,0);
  assert.deepEqual(await sources(),before);
  const state=await f.service.state(f.id);assert.equal(state.entries[entryId].state,'confirmed');assert.equal(state.rewards.titles.length,38);assert.equal(state.progress.pages.stories.confirmed,0);assert.equal(state.progress.pages.landmarks.confirmed,1);
  await f.db.query('INSERT INTO life2_stamps(account_id,stamp_id) VALUES($1,$2)',[f.other,'museum']);
  await assert.rejects(f.db.tx(async q=>{await importLegacySo(q,f.other,{now:f.now});throw Error('dry_run');}),/dry_run/);await empty(f.db,f.other);
  await f.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[f.other]);
  assert.equal((await f.db.tx(q=>importLegacySo(q,f.other,{now:f.now}))).added.length,1);
});

test('G16c reconcile holdings: quantity positive only, no weights, all transitions emitted after commit once',async t=>{
  const f=await fixture(t);
  const items=['life2_kite_phuong','life2_kite_song','life2_kite_sao','fish_ca_doi','fish_ca_ro_phi','fish_ca_chep','fish_ca_bong'];
  for(const item of items)await f.db.query('INSERT INTO life2_items(account_id,item_id,quantity) VALUES($1,$2,0)',[f.id,item]);
  assert.equal(Object.keys((await f.service.state(f.id)).entries).length,0);
  await f.db.query("UPDATE life2_items SET quantity=1 WHERE account_id=$1 AND item_id='life2_kite_song'",[f.id]);
  const oneKite=await f.service.state(f.id);assert.deepEqual(Object.keys(oneKite.entries),['so.dieu.dk01']);
  assert.equal(oneKite.entries['so.dieu.dk02'],undefined);
  await f.db.query('UPDATE life2_items SET quantity=1 WHERE account_id=$1',[f.id]);
  await f.db.query('INSERT INTO passport_stamps(account_id,landmark_id) VALUES($1,$2)',[f.id,'opera']);
  const original=f.db.tx,beforeEvents=f.events.length;let resolved=false;
  f.db.tx=async fn=>{const result=await original(fn);assert.equal(f.events.length,beforeEvents);resolved=true;return result;};
  const state=await f.service.state(f.id);f.db.tx=original;assert.equal(resolved,true);assert.equal(f.events.length,8);
  assert.deepEqual(state.evidence,{fishMaxG:{},missions:{}});assert.equal(state.rewards.frames.includes('ca_ky_luc'),false);
  assert.equal(state.progress.pages.ca.confirmed,4);assert.equal(state.progress.pages.dieu.confirmed,3);
  await f.service.state(f.id);assert.equal(f.events.length,8);
  for(const e of f.events)assert.deepEqual(Object.keys(e).sort(),['accountId','entryId','kind']);
});

test('G16c confirm: kind/page/membership/waiting, stamps once, maximum weights survive G0',async t=>{
  const f=await fixture(t);assert.ok(f.catalog.byId[foodId]);
  for(const [id,proof] of [[entryId,{kind:'catch'}],[fishId,{kind:'proximity'}],['so.rare.flower_0',{kind:'proximity'}],['so.dieu.dk01',{kind:'flight_feat'}],['so.dieu.dt01',{kind:'model'}],['so.stories.cc01',{kind:'photo'}],['so.landmarks.lm_doson',{kind:'proximity'}],['so.ca.unknown',{kind:'catch'}],['so.photos.m_opera',{kind:'photo'}],[fishId,{kind:'catch',weightG:0}],[foodId,{kind:'cook',stamp:'tim'}]])await assert.rejects(f.service.confirm(f.id,id,proof),/invalid_so_proof|invalid_food_proof|invalid_so_request/);
  for(const kind of ['find','taste','cook']){await f.service.confirm(f.id,foodId,{kind});await f.service.confirm(f.id,foodId,{kind});}
  assert.equal(f.events.length,3);assert.equal((await f.service.state(f.id)).progress.pages.am_thuc.confirmed,1);
  await f.service.confirm(f.id,fishId,{kind:'catch',weightG:800});await f.service.confirm(f.id,fishId,{kind:'catch',weightG:500});await f.service.confirm(f.id,fishId,{kind:'catch',weightG:1200});
  assert.equal(f.events.length,4);
  await f.service.confirm(f.id,entryId,{kind:'proximity'});
  const state=await f.service.state(f.id);assert.equal(state.evidence.fishMaxG[fishId],1200);assert.equal(state.entries[fishId].weightG,undefined);assert.ok(state.rewards.frames.includes('ca_ky_luc'));assert.equal(validateSoResponse('state',state,f.catalog),true);
});

test('G16c external q: only supplied tx, one-shot callback, rollback and actual outer commit ordering',async t=>{
  const f=await fixture(t);let callback;
  const outer=await f.db.tx(async q=>{
    const own=f.db.tx;f.db.tx=()=>assert.fail('nested tx');
    try{const result=await f.service.confirm(f.id,entryId,{kind:'proximity'},q);assert.equal(result.changed,true);assert.equal(f.events.length,0);callback=result.afterCommit;return result;}
    finally{f.db.tx=own;}
  });
  assert.equal(f.events.length,0);assert.equal((await f.db.one('SELECT entry FROM v2_so_entry WHERE account_id=$1 AND entry_id=$2',[f.id,entryId])).entry.state,'confirmed');
  await callback();await callback();assert.equal(f.events.length,1);assert.equal(outer.state.entries[entryId].state,'confirmed');
  await assert.rejects(f.db.tx(async q=>{const result=await f.service.confirm(f.id,fishId,{kind:'catch',weightG:100},q);assert.equal(typeof result.afterCommit,'function');throw Error('rollback');}),/rollback/);
  assert.equal(f.events.length,1);assert.equal(await count(f.db,'v2_so_evidence',f.id),0);
  assert.equal((await f.service.state(f.id)).entries[fishId],undefined);locks(f.trace);
});

test('G16c Q7 and visits: exact request, inclusive radius, stale/pending, permitted kinds only, replay intent',async t=>{
  const f=await fixture(t);const seen=body('import',{ids:[entryId,'so.rare.flower_0']});
  const initial=await f.http.command(f.id,seen);assert.equal(initial.progress.overall.confirmed,0);assert.equal(initial.entries[entryId].state,'seen_unconfirmed');assert.equal(f.events.length,2);
  await f.http.command(f.id,seen);assert.equal(f.events.length,2);await assert.rejects(f.http.command(f.id,{...seen,ids:[entryId]}),/idempotency_conflict/);
  const place=f.catalog.places[entryId];f.setPose({x:place.x+place.visitRadiusM+.001,z:place.z,mode:0,age:0});await assert.rejects(visit(f),/position_unavailable/);
  for(const pose of [null,{x:place.x,z:place.z,age:2501},{x:place.x,z:place.z,age:-1},{x:place.x,z:place.z,age:NaN}]){f.setPose(pose);await assert.rejects(visit(f),/position_unavailable/);}
  f.setPose({x:place.x+place.visitRadiusM,z:place.z,age:2500,mode:0});const visited=await visit(f);assert.equal(visited.entries[entryId].state,'confirmed');assert.equal(f.events.length,3);
  const noDowngrade=await f.http.command(f.id,body('import',{ids:[entryId]}));assert.equal(noDowngrade.entries[entryId].state,'confirmed');
  for(const id of ['so.photos.m_opera',foodId,fishId,'so.dieu.dk01','so.dieu.dt01','so.rare.rh01',storyId,'so.rare.flower_0','so.landmarks.lm_doson'])await assert.rejects(visit(f,id),/invalid_so_request/);
  for(const b of [{...body('visit',{entryId}),hour:10},body('import',{ids:['so.ca.unknown']}),body('import',{ids:Array(401).fill(entryId)})])await assert.rejects(f.http.command(f.id,b),/invalid_so_request/);
});

test('G16c flowers: optional absent/empty, measured-only injection, radius and find proof',async t=>{
  const {loadSoCatalog}=await mod();const read=fs.readFileSync;
  try{fs.readFileSync=function(file,...args){if(String(file).endsWith('/so16/flowers.json'))throw Object.assign(Error('optional absent'),{code:'ENOENT'});return read.call(this,file,...args);};assert.equal(loadSoCatalog().places['so.rare.flower_0'],undefined);}finally{fs.readFileSync=read;}
  assert.equal(loadSoCatalog({flowers:null}).places['so.rare.flower_0'],undefined);
  assert.equal(loadSoCatalog({flowers:{format:'so16.flowers/1',spots:[]}}).places['so.rare.flower_0'],undefined);
  const flowers={format:'so16.flowers/1',source:{base:'dispatch',method:'runtime measurement'},spots:[{id:'so.rare.flower_0',x:12,y:3,z:9,visitRadiusM:6,src:'measured:fixture'}]};
  const catalog=loadSoCatalog({flowers}),f=await fixture(t,{catalog});
  f.setPose({x:18,z:9,age:0,mode:0});const state=await visit(f,'so.rare.flower_0');assert.equal(state.entries['so.rare.flower_0'].state,'confirmed');assert.equal(state.progress.pages.rare.confirmed,1);
  const bad=copy(flowers);bad.spots[0].src='estimated:unmeasured';assert.equal(loadSoCatalog({flowers:bad}).places['so.rare.flower_0'],undefined);
});

test('G16c visit cannot use a sourced point to bypass food/fish/rare/story/kite/mission proof kinds',async t=>{
  await mod();const catalog=copy(catalogFixture()),rare=catalog.rows.find(r=>r.page==='rare'&&r.legacySource!=='flowers').id;
  const ids=[foodId,fishId,rare,storyId,'so.dieu.dk01','so.dieu.dt01','so.photos.m_opera'];
  for(const id of ids)catalog.places[id]={...catalog.places[entryId],id};
  const f=await fixture(t,{catalog});
  for(const id of ids){const b=body('visit',{entryId:id});assert.equal(validateSoRequest('visit',b,catalog),true);await assert.rejects(f.http.command(f.id,b),/invalid_so_request/);}
  assert.equal(f.events.length,0);assert.equal(await count(f.db,'v2_so_entry',f.id),0);
});

test('G16c all30 foods retain tim/nem/hoc timestamps and emit each stamp only once',async t=>{
  const f=await fixture(t),foods=f.catalog.rows.filter(r=>r.page==='am_thuc');assert.equal(foods.length,30);
  for(const row of foods)for(const kind of ['find','taste','cook']){await f.service.confirm(f.id,row.id,{kind});f.advance(1);await f.service.confirm(f.id,row.id,{kind});}
  const state=await f.service.state(f.id);assert.equal(state.progress.pages.am_thuc.confirmed,30);assert.equal(f.events.length,90);
  for(const row of foods){const e=state.entries[row.id];assert.deepEqual(Object.keys(e.stamps).sort(),['hoc','nem','tim']);assert.ok(e.stamps.tim<e.stamps.nem&&e.stamps.nem<e.stamps.hoc);}
});

test('G16c reward thresholds: alias dedup,24 active places,10 buildings/flowers,30 verified missions and3 night',async t=>{
  const f=await fixture(t);const places=[];const keys=new Set();
  for(const row of f.catalog.rows)if(row.page==='landmarks'&&row.countsTowardProgress!==false&&f.catalog.places[row.id]?.waiting===false&&!keys.has(row.progressKey)){keys.add(row.progressKey);places.push(row);}
  assert.equal(places.length,24);
  for(let i=0;i<places.length;i++){
    await f.service.confirm(f.id,places[i].id,{kind:'proximity'});
    if([6,7,10,11,14,15,22,23].includes(i)){
      const r=await f.service.rewards(f.id);for(const n of [8,16,24])assert.equal(r.titles.includes('so_landmarks_'+n),i+1>=n);assert.equal(r.frames.includes('danh_hieu'),i+1>=12);
    }
  }
  await f.service.confirm(f.id,'so.landmarks.tour_opera',{kind:'legacy'});assert.equal((await f.service.state(f.id)).progress.pages.landmarks.confirmed,24);
  for(let i=1;i<=10;i++){await f.service.confirm(f.id,'so.cong_trinh.ct'+String(i).padStart(2,'0'),{kind:'proximity'});const r=await f.service.rewards(f.id);assert.equal(r.frames.includes('go_cham'),i>=10);assert.equal(r.prints.length,i);}
  for(let i=0;i<10;i++){await f.service.confirm(f.id,'so.rare.flower_'+i,{kind:'find'});assert.equal((await f.service.rewards(f.id)).frames.includes('hoa_phuong'),i===9);}
  for(const id of Object.values(LEGACY_MAPS.checkins))await f.service.confirm(f.id,id,{kind:'legacy'});
  let rewards=await f.service.rewards(f.id);assert.equal(rewards.frames.includes('tem'),false);assert.equal(rewards.frames.includes('cang_dem'),false);
  const missions=f.catalog.rows.filter(r=>r.kind==='mission');const night=missions.filter(r=>r.hours==='night').slice(0,3);
  const selected=[...night,...missions.filter(r=>!night.includes(r))].slice(0,30);let countNight=0;
  for(let i=0;i<selected.length;i++){
    const m=selected[i],hour=m.hours==='night'?21:m.hours==='golden_am'?6.5:m.hours==='golden_pm'?17.5:10;
    f.setHour(hour);f.setWeather({state:m.weather==='mua'?'showers':'clear',precipitation:m.weather==='mua'?.2:0});
    const b=await saved(f,m);const result=await f.http.command(f.id,body('mission',{missionId:m.id,photoId:b.photoId,shot:b.shot}));assert.equal(result.verdict.pass,true,m.id);
    if(hour>=18||hour<6)countNight++;rewards=result.state.rewards;
    assert.equal(rewards.frames.includes('tem'),true);assert.equal(rewards.frames.includes('cang_dem'),countNight>=3);assert.equal(rewards.frames.includes('la_bang'),i===29);
  }
  assert.equal((await f.service.state(f.id)).evidence.missions[selected[0].id].hour,21);
});

test('G16c legacy night photo and building visits; tell confirmed stories only; collector G0 percent/rare cap',async t=>{
  const f=await fixture(t);const night='so.photos.checkin_tam_bac_night',p=f.catalog.places[night];
  f.setPose({...p,mode:0,age:0});await assert.rejects(visit(f,night),/night_required/);f.setHour(18);await visit(f,night);
  const building='so.cong_trinh.ct01';f.setPose({...f.catalog.places[building],age:0,mode:0});await visit(f,building);
  assert.ok((await f.service.rewards(f.id)).prints.some(r=>r.entryId===building));
  await assert.rejects(f.http.command(f.id,body('tell',{entryId:storyId,enabled:true})),/invalid_so_request/);
  await f.service.confirm(f.id,storyId,{kind:'story'});await f.http.command(f.id,body('tell',{entryId:storyId,enabled:true}));assert.deepEqual(await f.service.toldStories(f.id),[storyId]);
  await f.http.command(f.id,body('tell',{entryId:storyId,enabled:false}));assert.deepEqual(await f.service.toldStories(f.id),[]);
  await f.http.command(f.id,body('import',{ids:['so.rare.flower_0','so.rare.rh01'].filter(id=>Object.hasOwn(f.catalog.byId,id))}));
  assert.equal((await f.db.tx(q=>f.service.collector(q))).find(r=>r.accountId===f.id).rareItems,0);
  for(const row of f.catalog.rows.filter(r=>r.page==='rare'))await f.service.confirm(f.id,row.id,{kind:'find'});
  await f.http.command(f.id,body('import',{ids:['so.landmarks.passport_station']}));
  await f.service.confirm(f.id,'so.stories.title_hoa_5',{kind:'legacy'});
  const state=await f.service.state(f.id),result=await f.db.tx(q=>f.service.collector(q)),row=result.find(r=>r.accountId===f.id);
  assert.deepEqual(row,{accountId:f.id,confirmedPct:state.progress.overall.pct,rareItems:30});assert.deepEqual(state.progress,soProgress({entries:state.entries},f.catalog));
  assert.equal(state.rewards.frames.includes('tem'),false);assert.equal(state.evidence.missions[night],undefined);
});

// Original uniform-gray baseline JPEG: zero DCT coefficients, one-bit DC0/EOB
// Huffman codes and a unit quantization table. No external image fixture/art.
function jpeg(w=320,h=240,length){
  const table=kind=>[kind,1,...Array(15).fill(0),0];
  const head=Buffer.from([255,216,255,219,0,67,0,...Array(64).fill(1),
    255,192,0,11,8,h>>8,h&255,w>>8,w&255,1,1,17,0,
    255,196,0,38,...table(0),...table(16),255,218,0,8,1,1,0,0,63,0]);
  const bits=2*Math.ceil(w/8)*Math.ceil(h/8),entropy=Buffer.alloc(Math.ceil(bits/8));
  if(bits%8)entropy[entropy.length-1]=(1<<(8-bits%8))-1;
  let padding=Buffer.alloc(0);
  if(length!==undefined){const extra=length-head.length-entropy.length-2;assert.ok(extra>=4&&extra<=65537);padding=Buffer.concat([Buffer.from([255,254,(extra-2)>>8,(extra-2)&255]),Buffer.alloc(extra-4)]);}
  return Buffer.concat([head,entropy,padding,Buffer.from([255,217])]);
}
function makeShot(catalog,at,mission){
  const m=mission??catalog.rows.find(r=>r.kind==='mission'&&r.hours==='any'&&r.weather==='any'),p=catalog.places[m.id];
  const fill=catalog.pages.layout.rules.sizeBands[m.size].reduce((a,b)=>a+b)/2;
  const d=p.subjectRadiusM/Math.tan(fill*(60*Math.PI/180)/2);
  return {capturedAtMs:at,width:320,height:240,position:{x:p.x,y:p.y,z:p.z+d},camera:{x:p.x,y:p.y,z:p.z+d,qx:0,qy:0,qz:0,qw:1,fov:60},landmarkId:null,tags:[]};
}
const uploadBody=shot=>({requestId:randomUUID(),photoId:randomUUID(),shot:copy(shot),image:jpeg().toString('base64'),tile:jpeg(160,160).toString('base64')});
function align(f,shot){f.setPose({...shot.position,mode:0,age:0});}
async function saved(f,mission,alter=()=>{}){
  const shot=makeShot(f.catalog,f.now(),mission);alter(shot);align(f,shot);const b=uploadBody(shot);await f.http.albumPost(f.id,b);return b;
}

test('G16c album: canonical JPEG, byte and SOF bounds, metadata/body bounds, capacity100, delete frees slot',async t=>{
  const f=await fixture(t),shot=makeShot(f.catalog,f.now());align(f,shot);
  const invalid=[b=>{b.image=jpeg(320,240,60001).toString('base64');},b=>{b.tile=jpeg(160,160,8001).toString('base64');},b=>{b.image=Buffer.from('not an image').toString('base64');},b=>{b.image=jpeg(513,240).toString('base64');},b=>{b.tile=jpeg(159,160).toString('base64');},b=>{b.image=b.image.slice(0,-4);},b=>{b.image='data:image/jpeg;base64,'+b.image;},b=>{const bytes=jpeg();bytes[4]=127;b.image=bytes.toString('base64');},b=>{const bytes=jpeg(),sof=bytes.indexOf(Buffer.from([255,192]));bytes[sof+3]=2;b.image=bytes.toString('base64');},b=>{b.image=b.image.slice(0,-1)+'A';},b=>{b.shot.tags=['a'.repeat(16400)];},b=>{b.hour=10;}];
  for(const edit of invalid){const b=uploadBody(shot);edit(b);await assert.rejects(f.http.albumPost(f.id,b),/invalid_so_image|invalid_so_request|so_metadata_too_large/);}
  assert.equal(await count(f.db,'v2_so_album',f.id),0);assert.equal(await count(f.db,'v2_so_receipt',f.id),0);
  let first;
  for(let i=0;i<100;i++){const b=uploadBody(shot);if(i===0){b.image=jpeg(512,320,60000).toString('base64');b.tile=jpeg(160,160,8000).toString('base64');first=b;}await f.http.albumPost(f.id,b);}
  assert.equal((await f.http.albumList(f.id)).photos.length,100);await assert.rejects(f.http.albumPost(f.id,uploadBody(shot)),/album_full/);
  const replay=await f.http.albumPost(f.id,first);assert.equal(replay.photo.id,first.photoId);assert.equal(await count(f.db,'v2_so_album',f.id),100);
  assert.deepEqual(await f.http.albumDelete(f.id,first.photoId,{requestId:randomUUID()}),{deleted:first.photoId});
  assert.equal((await f.http.albumList(f.id)).photos.length,99);await f.http.albumPost(f.id,uploadBody(shot));
  assert.equal((await f.http.albumList(f.id)).photos.length,100);
  await assert.rejects(f.http.albumPost(f.id,{...first,requestId:randomUUID()}),/idempotency_conflict/);
});

test('G16c album snapshot authority: stale/future capture, fresh session, camera8m, no client weather or pose replacement',async t=>{
  const f=await fixture(t),shot=makeShot(f.catalog,f.now());align(f,shot);
  for(const age of [-90001,2001]){const b=uploadBody(shot);b.shot.capturedAtMs+=age;await assert.rejects(f.http.albumPost(f.id,b),/invalid_so_request/);}
  f.setPose({...shot.position,x:shot.position.x+8.001,age:0});await assert.rejects(f.http.albumPost(f.id,uploadBody(shot)),/position_unavailable/);
  f.setPose({...shot.position,age:2501});await assert.rejects(f.http.albumPost(f.id,uploadBody(shot)),/position_unavailable/);
  f.setPose({...shot.position,x:shot.position.x+8,age:2500});const b=uploadBody(shot);await f.http.albumPost(f.id,b);
  f.advance(100000);f.setPose(null);assert.equal((await f.http.albumPost(f.id,b)).photo.id,b.photoId);
  await assert.rejects(f.http.albumPost(f.id,{...b,shot:{...b.shot,tags:['changed']}}),/idempotency_conflict/);
  const row=await f.db.one('SELECT shot,authority FROM v2_so_album WHERE photo_id=$1',[b.photoId]);assert.deepEqual(row.shot,shot);assert.equal(row.authority.position.x,shot.position.x+8);assert.equal(row.authority.hour,10);assert.deepEqual(row.authority.weather,{state:'clear',precipitation:0});
});

test('G16c rollback is atomic across album/claim/evidence/reward/receipt; failed intent and images never escape',async t=>{
  const f=await fixture(t),shot=makeShot(f.catalog,f.now());align(f,shot);const b=uploadBody(shot),original=f.db.tx;
  f.db.tx=fn=>original(async q=>{await fn(q);throw Error('forced rollback');});
  await assert.rejects(f.http.albumPost(f.id,b),/forced rollback/);f.db.tx=original;await empty(f.db,f.id);assert.equal(f.events.length,0);
  await f.http.albumPost(f.id,b);const baseline=await f.service.state(f.id),rewards=await count(f.db,'v2_so_reward',f.id),receipts=await count(f.db,'v2_so_receipt',f.id);
  const mission=f.catalog.rows.find(r=>r.kind==='mission'&&r.hours==='any'&&r.weather==='any');const claim=body('mission',{missionId:mission.id,photoId:b.photoId,shot:b.shot});
  f.db.tx=fn=>original(async q=>{await fn(q);throw Error('forced rollback');});
  await assert.rejects(f.http.command(f.id,claim),/forced rollback/);f.db.tx=original;
  assert.deepEqual(await f.service.state(f.id),baseline);assert.equal(await count(f.db,'v2_so_claim',f.id),0);assert.equal(await count(f.db,'v2_so_evidence',f.id),0);assert.equal(await count(f.db,'v2_so_reward',f.id),rewards);assert.equal(await count(f.db,'v2_so_receipt',f.id),receipts);assert.equal(f.events.length,0);
  assert.equal((await f.http.command(f.id,claim)).verdict.pass,true);assert.equal(f.events.length,1);
});

test('G16c mission: owned saved matching shot, shared scorer, immutable snapshot, one mission/photo and receipt after deletion',async t=>{
  const f=await fixture(t),mission=f.catalog.rows.find(r=>r.kind==='mission'&&r.hours==='day'&&r.weather==='kho');
  assert.ok(mission);const b=await saved(f,mission);const claim=body('mission',{missionId:mission.id,photoId:b.photoId,shot:b.shot});
  await assert.rejects(f.http.command(f.other,claim),/not_found/);await assert.rejects(f.http.command(f.id,{...claim,shot:{...b.shot,tags:['wrong']}}),/invalid_so_request/);
  await assert.rejects(f.http.command(f.id,{...claim,photoId:randomUUID()}),/not_found/);
  f.advance(1000);f.setHour(23);f.setWeather({state:'showers',precipitation:1});f.setPose({x:5000,z:5000,age:0});
  const result=await f.http.command(f.id,claim);assert.equal(result.verdict.pass,true);
  assert.deepEqual(result.verdict,scoreMissionShot(mission,b.shot,{target:f.catalog.places[mission.id],hour:10,precipitation:0,rules:f.catalog.pages.layout.rules}));
  assert.equal(result.state.evidence.missions[mission.id].hour,10);assert.ok(result.state.rewards.frames.includes('tem'));assert.equal(validateSoResponse('mission',result,f.catalog),true);
  assert.equal((await f.http.albumList(f.id)).photos[0].missionId,mission.id);
  await assert.rejects(f.http.command(f.id,body('mission',{missionId:'so.photos.m_opera',photoId:b.photoId,shot:b.shot})),/idempotency_conflict/);
  const deletion={requestId:randomUUID()};await f.http.albumDelete(f.id,b.photoId,deletion);
  f.advance(200000);assert.deepEqual(await f.http.command(f.id,claim),result);assert.deepEqual(await f.http.albumPost(f.id,b),{photo:{id:b.photoId,capturedAtMs:b.shot.capturedAtMs,hour:10,weather:{state:'clear',precipitation:0},landmarkId:null,missionId:null,frameId:'polaroid'}});
  assert.equal((await f.http.albumList(f.id)).photos.length,0);assert.deepEqual(await f.http.albumDelete(f.id,b.photoId,deletion),{deleted:b.photoId});
  assert.ok((await f.service.rewards(f.id)).frames.includes('tem'));await assert.rejects(f.service.albumImage(b.photoId,'image'),/not_found/);
  const receipts=(await f.db.query('SELECT fingerprint,result FROM v2_so_receipt WHERE account_id=$1',[f.id])).rows;
  for(const r of receipts){assert.match(r.fingerprint,/^[a-f0-9]{64}$/);assert.ok(!JSON.stringify(r).includes(b.image));}
});

for(const flaw of ['yaw','distance','roll','hour','weather','stale'])test(`G16c mission failure ${flaw}: retains saved photo, no entry or mission reward`,async t=>{
  const f=await fixture(t),mission=f.catalog.rows.find(r=>r.kind==='mission'&&r.hours==='day'&&r.weather==='kho'&&r.level);
  if(flaw==='hour')f.setHour(23);if(flaw==='weather')f.setWeather({state:'showers',precipitation:.16});
  const b=await saved(f,mission,s=>{
    if(flaw==='yaw'){s.camera.qy=1;s.camera.qw=0;}
    if(flaw==='distance'){s.camera.z=f.catalog.places[mission.id].z+301;s.position.z=s.camera.z;}
    if(flaw==='roll'){s.camera.qz=Math.sin(.1);s.camera.qw=Math.cos(.1);}
  });
  if(flaw==='stale'){f.advance(90001);await assert.rejects(f.http.command(f.id,body('mission',{missionId:mission.id,photoId:b.photoId,shot:b.shot})),/invalid_so_request/);}
  else{const result=await f.http.command(f.id,body('mission',{missionId:mission.id,photoId:b.photoId,shot:b.shot}));assert.equal(result.verdict.pass,false);assert.equal(result.state.entries[mission.id],undefined);assert.equal(result.state.rewards.frames.includes('tem'),false);assert.equal(validateSoResponse('mission',result,f.catalog),true);}
  assert.equal((await f.http.albumList(f.id)).photos.length,1);
});

test('G16c eight concurrent requests: one entry/receipt/reward, slot race cannot exceed100',async t=>{
  const f=await fixture(t),shot=makeShot(f.catalog,f.now());align(f,shot);const b=uploadBody(shot);
  const replay=await Promise.all(Array.from({length:8},()=>f.http.albumPost(f.id,b)));assert.ok(replay.every(r=>r.photo.id===b.photoId));assert.equal(await count(f.db,'v2_so_receipt',f.id),1);
  for(let i=1;i<99;i++)await f.http.albumPost(f.id,uploadBody(shot));
  const race=await Promise.allSettled(Array.from({length:8},()=>f.http.albumPost(f.id,uploadBody(shot))));assert.equal(race.filter(r=>r.status==='fulfilled').length,1);assert.equal(await count(f.db,'v2_so_album',f.id),100);
  for(const r of race.filter(r=>r.status==='rejected'))assert.match(r.reason.message,/album_full/);
  const v=body('visit',{entryId});f.setPose({x:40,z:54,age:0,mode:0});await Promise.all(Array.from({length:8},()=>f.http.command(f.id,v)));assert.equal(f.events.length,1);assert.equal(await count(f.db,'v2_so_entry',f.id),1);
});

test('G16c tombstone/write interleaving: in-flight commit cleaned, waiting write rechecks status, no resurrection',async t=>{
  const f=await fixture(t);let entered,release;const enteredP=new Promise(r=>{entered=r;}),releaseP=new Promise(r=>{release=r;});
  const original=f.db.tx;
  f.db.tx=fn=>original(async q=>{const result=await fn(q);entered();await releaseP;return result;});
  const writing=f.http.command(f.id,body('visit',{entryId}));await enteredP;f.db.tx=original;
  const erasing=eraseAccount({db:{...f.db,tx:f.originalTx},config:{},has:()=>false,log:nullLogger},f.id);
  release();await writing;await erasing;await empty(f.db,f.id);
  await assert.rejects(f.http.command(f.id,body('visit',{entryId})),/not_eligible/);await assert.rejects(f.service.state(f.id),/not_eligible/);await empty(f.db,f.id);
  let tombstoned,finish;const tombstonedP=new Promise(r=>{tombstoned=r;}),finishP=new Promise(r=>{finish=r;});
  const tombstone=f.originalTx(async q=>{await q.query("UPDATE accounts SET status='deleted' WHERE id=$1",[f.other]);tombstoned();await finishP;});
  await tombstonedP;const waiting=f.http.command(f.other,body('visit',{entryId}));
  // Attach rejection handling before releasing the queued transaction.
  const rejected=assert.rejects(waiting,/not_eligible/);finish();await tombstone;await rejected;await empty(f.db,f.other);
  // PGlite serializes transactions; actual multi-connection PostgreSQL row-lock scheduling needs host evidence.
});

async function fakeApp(f,config={v2:{enabled:true}}){
  const stops=[],services=new Map(),eligibility={canPlay:true,dailyLimitReached:false};let who=f.id;
  const session={state:'active',lastAcceptT:f.now(),v:{pending:false},entity:{x:40,y:0,z:54,mode:0}};
  services.set('auth',{verifyAccess:async token=>{if(token!=='good')throw Error('bad');return {sub:who};}});
  services.set('sessions',{byAccount:new Map([[f.id,session]])});services.set('quest3Authority',{context:async()=>eligibility});services.set('v2bus',createV2Bus());
  const app={db:f.db,config,http:createRouter(),nowMs:f.now,log:nullLogger,has:k=>services.has(k),get:k=>services.get(k),provide:(k,v)=>services.set(k,v),onStop:fn=>stops.push(fn),timers:new Proxy({}, {get(){throw Error('G16c timer');}})};
  const request=async(method='GET',url='/v1/so',b,token='good',raw)=>{
    let result;const [pathname,query='']=url.split('?'),res={sent:false,send(status,headers,data){this.sent=true;result={status,headers,bytes:Buffer.from(data),body:headers['content-type']?.startsWith('application/json')?JSON.parse(data):data};}};
    await app.http.handle({method,path:pathname,query,headers:token?{authorization:'Bearer '+token}:{},body:async()=>raw??Buffer.from(JSON.stringify(b??{}))},res);return result;
  };
  return {app,session,eligibility,services,request,stops,setWho:id=>{who=id;},stop:async()=>{for(const fn of stops.reverse())await fn();}};
}

test('G16c register off: trap app zero calls/I/O, opts/config/env precedence and exact boolean true',async()=>{
  const {register}=await api();const old=process.env.V2_ENABLED;
  try{
    for(const [opts,config,env]of [[{},undefined,undefined],[{},undefined,'0'],[{enabled:false},{v2:{enabled:true}},'true'],[{}, {v2:{enabled:false}},'true'],[{enabled:'true'},undefined,'true']]){
      if(env===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=env;
      const trap=new Proxy({config},{get(o,k){if(k==='config')return o.config;throw Error('disabled app access '+String(k));}});await register(trap,opts);
    }
  }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});

test('G16c enabled precedence opts/config/env and async checkin rejection cleanup',async t=>{
  const f=await fixture(t),{register}=await api(),old=process.env.V2_ENABLED;
  try{
    for(const [options,config,env]of [[{enabled:true},{v2:{enabled:false}},'false'],[{}, {v2:{enabled:true}},'false'],[{}, {},'true']]){
      process.env.V2_ENABLED=env;const a=await fakeApp(f,config);await register(a.app,{...options,catalog:f.catalog});assert.ok(a.services.has('so'));assert.equal(a.services.get('v2bus').size(),1);
      const original=f.db.tx;f.db.tx=async()=>{throw Error('injected asynchronous DB rejection');};
      a.services.get('v2bus').emit('v2.legacy.life2.checkin',{accountId:f.id,pointId:'opera',requestId:'legacy-rejection'});
      await a.stop();f.db.tx=original;assert.equal(a.services.get('v2bus').size(),0);
    }
  }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});

test('G16c full FEATURES tuple off: same routes/subscribers/timers, GET404, no provide',async()=>{
  const feature=await api(),old=process.env.V2_ENABLED;delete process.env.V2_ENABLED;
  try{
    const results=[];
    for(const extra of [false,true]){
      const observed={subscriptions:[],timers:[]};const inspect={register(app){
        const on=app.bus.on;app.bus.on=(kind,fn)=>{observed.subscriptions.push(kind);return on(kind,fn);};
        for(const method of ['after','every','loop']){const old=app.timers[method];app.timers[method]=(...args)=>{observed.timers.push([method,...args.filter(a=>typeof a!=='function')]);return old(...args);};}
      }};
      const app=await startServer({config:{...testConfig({TRANSPORT:'ws'}),v2:{enabled:false}},log:nullLogger,ports:{game:0,admin:0},features:[['g16c-inspect',inspect],...FEATURES,...(extra?[['api/so',feature]]:[])]});
      try{assert.equal((await fetch(`http://127.0.0.1:${app.ports.game}/v1/so`)).status,404);assert.equal(app.has('so'),false);results.push({routes:app.http.routes,admin:app.admin.routes,subscriptions:observed.subscriptions,timers:observed.timers,count:app.timers.count});}finally{await app.stop('G16c test');}
    }
    assert.deepEqual(results[1],results[0]);
  }finally{if(old===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=old;}
});

test('G16c full FEATURES enabled HTTP:107052B accepted,107053B rejected, real JPEG res.send and delete',async()=>{
  const config={...testConfig({TRANSPORT:'ws',INVITE_REQUIRED:'false'}),v2:{enabled:true}};
  // game/v2 in FEATURES discovers the so adapter and owns registration.
  const app=await startServer({config,log:nullLogger,ports:{game:0,admin:0},features:FEATURES});
  let id;
  try{
    id=(await app.db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
    const token=await app.get('auth').issueAccess({id,kind:'guest'}),url=`http://127.0.0.1:${app.ports.game}`;
    const headers={authorization:'Bearer '+token,'content-type':'application/json'};
    const catalog=catalogFixture(),shot=makeShot(catalog,Math.floor(app.nowMs())),b=uploadBody(shot);
    b.image=jpeg(320,240,60000).toString('base64');b.tile=jpeg(160,160,8000).toString('base64');b.shot.tags=[''];
    const metadata=()=>Buffer.byteLength(JSON.stringify({...b,image:'',tile:''}));b.shot.tags[0]='x'.repeat(16384-metadata());
    assert.equal(Buffer.byteLength(JSON.stringify(b)),107052);
    app.get('sessions').byAccount.set(id,{id:randomUUID(),accountId:id,state:'active',ageBand:'18+',conn:{},entity:{...shot.position,mode:0},lastAcceptT:app.nowMs(),lastActiveMs:app.nowMs(),v:{pending:false}});
    const response=await fetch(url+'/v1/so/album',{method:'POST',headers,body:JSON.stringify(b)});assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
    const saved=await response.json();assert.equal(validateSoResponse('albumPost',saved,catalog),true);
    const image=await fetch(url+'/v1/so/album/'+b.photoId,{headers});assert.equal(image.status,200);assert.equal(image.headers.get('content-type'),'image/jpeg');assert.equal(image.headers.get('cache-control'),'private, no-store');assert.deepEqual(Buffer.from(await image.arrayBuffer()),jpeg(320,240,60000));
    assert.equal((await fetch(url+'/v1/so/album',{method:'POST',headers,body:Buffer.alloc(107053,32)})).status,413);
    const deleted=await fetch(url+'/v1/so/album/'+b.photoId,{method:'DELETE',headers,body:JSON.stringify({requestId:randomUUID()})});assert.equal(deleted.status,200);assert.deepEqual(await deleted.json(),{deleted:b.photoId});
  }finally{if(id)app.get('sessions').byAccount.delete(id);await app.stop('G16c enabled HTTP test');}
});

test('G16c enabled API: eligibility/auth, fresh session, exact keys, owner bytes/no-store, body107053 and limits',async t=>{
  const f=await fixture(t),a=await fakeApp(f);t.after(()=>a.stop());const {register}=await api();await register(a.app,{catalog:f.catalog});
  assert.deepEqual(Object.keys(a.app.get('so')).sort(),['albumImage','collector','confirm','rewards','state','toldStories']);
  assert.equal((await a.request('GET','/v1/so',undefined,'')).status,401);assert.equal((await a.request('GET','/v1/so',undefined,'bad')).status,401);
  a.eligibility.canPlay=false;assert.equal((await a.request()).status,403);a.eligibility.canPlay=true;a.eligibility.dailyLimitReached=true;assert.equal((await a.request()).status,403);a.eligibility.dailyLimitReached=false;
  await f.db.query("UPDATE accounts SET age_band='14-15' WHERE id=$1",[f.id]);assert.equal((await a.request()).status,403);await f.db.query("UPDATE accounts SET age_band='16-17' WHERE id=$1",[f.id]);
  assert.equal((await a.request('POST','/v1/so',{...body('visit',{entryId}),proof:{kind:'proximity'}})).status,400);
  a.session.v.pending=true;assert.equal((await a.request('POST','/v1/so',body('visit',{entryId}))).status,409);a.session.v.pending=false;
  a.session.lastAcceptT=f.now()-2501;assert.equal((await a.request('POST','/v1/so',body('visit',{entryId}))).status,409);a.session.lastAcceptT=f.now();
  f.advance(5000);a.session.lastAcceptT=f.now();assert.equal((await a.request()).status,200);
  const shot=makeShot(f.catalog,f.now());Object.assign(a.session.entity,shot.position);const b=uploadBody(shot);
  const upload=await a.request('POST','/v1/so/album',b);assert.equal(upload.status,200);assert.equal(validateSoResponse('albumPost',upload.body,f.catalog),true);
  const bytes=await a.request('GET',`/v1/so/album/${b.photoId}`);assert.equal(bytes.status,200);assert.deepEqual(bytes.bytes,jpeg());assert.equal(bytes.headers['content-type'],'image/jpeg');assert.equal(bytes.headers['cache-control'],'private, no-store');
  const tile=await a.request('GET',`/v1/so/album/${b.photoId}?size=tile`);assert.deepEqual(tile.bytes,jpeg(160,160));
  a.setWho(f.other);assert.equal((await a.request('GET',`/v1/so/album/${b.photoId}`)).status,404);a.setWho(f.id);
  assert.equal((await a.request('GET',`/v1/so/album/${b.photoId}?size=huge`)).status,400);
  assert.equal((await a.request('POST','/v1/so/album',null,'good',Buffer.alloc(107053,32))).status,413);
  f.advance(60000);a.session.lastAcceptT=f.now();b.shot.capturedAtMs=f.now();
  for(let i=0;i<6;i++){const next={...b,photoId:randomUUID(),requestId:randomUUID()};assert.equal((await a.request('POST','/v1/so/album',next)).status,200);}
  assert.equal((await a.request('POST','/v1/so/album',{...b,photoId:randomUUID(),requestId:randomUUID()})).status,429);
  f.advance(60000);const general=[];for(let i=0;i<13;i++)general.push((await a.request()).status);assert.deepEqual(general,[...Array(12).fill(200),429]);
});

test('G16c API locks active status again after HTTP eligibility and checkin rereads durable fact with stop cleanup',async t=>{
  const f=await fixture(t),a=await fakeApp(f);t.after(()=>a.stop());const {register}=await api();await register(a.app,{catalog:f.catalog});
  const bus=a.services.get('v2bus');assert.equal(bus.size(),1);
  bus.emit('v2.legacy.life2.checkin',{accountId:f.id,pointId:'museum',requestId:'legacy-museum-1'});await new Promise(r=>setTimeout(r,30));assert.equal(await count(f.db,'v2_so_entry',f.id),0);
  await f.db.query('INSERT INTO life2_stamps(account_id,stamp_id) VALUES($1,$2)',[f.id,'museum']);
  bus.emit('v2.legacy.life2.checkin',{accountId:f.id,pointId:'museum',requestId:'legacy-museum-2'});
  for(let i=0;i<100&&await count(f.db,'v2_so_entry',f.id)===0;i++)await new Promise(r=>setTimeout(r,10));
  assert.equal(await count(f.db,'v2_so_entry',f.id),1);await a.stop();assert.equal(bus.size(),0);
  const old=f.db.tx;let once=true;f.db.tx=async fn=>{if(once){once=false;await f.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[f.id]);}return old(fn);};
  assert.equal((await a.request('POST','/v1/so',body('visit',{entryId}))).status,403);assert.equal(await count(f.db,'v2_so_receipt',f.id),0);
});
