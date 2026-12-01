import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from '../src/db/db.js';
import { migrate } from '../src/db/migrate.js';
import { scoreSession, encodeTrace, decodeTrace, register } from '../src/game/anticheat.js';
import { createBus, createTimers, createServices } from '../src/app.js';
import { createMetrics } from '../src/metrics.js';
import { nullLogger } from '../src/log.js';
import { createRouter, httpError } from '../src/http/router.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { privateStorage } from '../src/api/private_storage.js';
import { s3Storage } from '../src/api/storage_s3.js';
import { COPY } from '../../js/demo_content_online.js';

test('both VI/EN privacy and terms disclose in-game evidence, 30/180 retention and erasure', () => {
  for (const lang of ['vi','en']) for (const section of ['privacyBody','termsBody']) {
    const text=COPY[lang][section].join(' ');
    assert.match(text,/30/);assert.match(text,/180/);assert.match(text,/IP/);
    // LEGAL1 19/11/2026: final wording uses sentence case; the disclosures themselves are unchanged.
    if(lang==='vi'){assert.match(text,/trong game/i);assert.match(text,/Xoá tài khoản|xoá tài khoản/);assert.match(text,/dưới 18/);assert.match(text,/chỉ quản trị/i);}
    else{assert.match(text,/in-game/i);assert.match(text,/account deletion/i);assert.match(text,/under 18/);assert.match(text,/only administrators/);}
  }
});

test('anti-cheat score explains a regular player, a bot cadence and movement violations', () => {
  const normal = scoreSession({ startedAt: 0, endedAt: 60_000, positions: [0, 1, 2, 3].map((x, i) => ({ at: i * 2000, x, z: i % 2, speed: 1 })), actions: [{}, {}] });
  assert.equal(normal.category, 'normal');
  const bot = scoreSession({ startedAt: 0, endedAt: 60 * 60_000, positions: Array.from({ length: 40 }, (_, i) => ({ at: i * 2000, x: i, z: 0, speed: 1 })), actions: Array.from({ length: 40 }, (_, i) => ({ at: i * 1370 })) });
  assert.equal(bot.category, 'bot');
  assert.ok(bot.reasons.some(x => /đều|thẳng|lặp/.test(x)));
  const hack = scoreSession({ startedAt: 0, endedAt: 10_000, positions: [{ at: 0, x: 0, z: 0 }, { at: 1000, x: 200, z: 0 }], violations: [{ kind: 'teleport' }, { kind: 'speed' }] });
  assert.equal(hack.category, 'hack');
  assert.ok(hack.reasons.length >= 1);
});

test('human idle and sampled positions alone never imply a regular action cadence', () => {
  const positions = Array.from({ length: 200 }, (_, i) => ({ at: i * 2000, x: 5, z: 7, speed: 0 }));
  assert.equal(scoreSession({ positions, startedAt: 0, endedAt: 10 * 3600000 }).category, 'normal');
  const actions = Array.from({ length: 40 }, (_, i) => ({ at: i * i * 500 + (i % 3) * 300 }));
  assert.equal(scoreSession({ positions, actions, startedAt: 0, endedAt: 3600000 }).category, 'normal');
});

test('delta gzip roundtrip does not accumulate centimetre drift or leak an account UUID', async () => {
  const id = '00000000-0000-4000-8000-000000000001', hour = Math.floor(Date.now() / 3600000) * 3600000;
  const points = Array.from({ length: 1800 }, (_, i) => ({ at: hour + i * 2000, x: 10.006 + i * .006, z: -i * .006, speed: 2, zone: 'square', epoch: 1 }));
  const payload = await encodeTrace(id, hour, points), result = await decodeTrace(payload);
  assert.equal(result.length, 1800);
  for (let i = 0; i < result.length; i++) { assert.ok(Math.abs(result[i].x - points[i].x) <= .00501); assert.ok(Math.abs(result[i].z - points[i].z) <= .00501); }
  const { gunzipSync } = await import('node:zlib');
  assert.ok(!gunzipSync(payload).toString().includes(id));
});

test('private Storage keeps existing PNG MIME, retries gzip by upsert, rejects public buckets and signs nested S3 keys', async () => {
  const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-anticheat-storage-')),oldFetch=globalThis.fetch,calls=[];
  try {
    const configFile=path.join(scratch,'config.json'),keyFile=path.join(scratch,'key.txt'),s3File=path.join(scratch,'s3.json');
    fs.writeFileSync(configFile,JSON.stringify({url:'https://fixture.invalid'}));fs.writeFileSync(keyFile,'qa-not-a-provider-key');
    let isPublic=false;
    globalThis.fetch=async(url,opts)=>{calls.push({url,opts});return Response.json(String(url).endsWith('/bucket')?[{id:'private',public:isPublic}]:{ok:true});};
    const store=privateStorage({disableS3:true,configFile,keyFile,bucket:'private'});
    await store.ensureBucket();await store.put('0'.repeat(32)+'.png',Buffer.from([0]));
    await store.putNamed('anticheat/short/2026-10-27-09/generation.json.gz',Buffer.from([1]),'application/gzip');
    assert.equal(calls[1].opts.headers['Content-Type'],'image/png');
    assert.equal(calls[2].opts.headers['Content-Type'],'application/gzip');
    assert.equal(calls[2].opts.headers['x-upsert'],'true');
    isPublic=true;await assert.rejects(()=>store.ensureBucket(),/must be private/);
    fs.writeFileSync(s3File,JSON.stringify({endpoint:'https://fixture.invalid/storage/v1/s3',accessKeyId:'qa-key',secretAccessKey:'qa-fake',region:'ap-south-1'}));
    const s3=s3Storage({s3File,bucket:'private'}),url=new URL(await s3.signedNamed('anticheat/short/hour/trace.json.gz'));
    assert.equal(url.pathname,'/storage/v1/s3/private/anticheat/short/hour/trace.json.gz');
    assert.equal(url.searchParams.get('X-Amz-Expires'),'60');
    await assert.rejects(()=>s3.signedNamed('../escape'),/Invalid private object/);
  } finally {globalThis.fetch=oldFetch;assert.equal(path.dirname(scratch),os.tmpdir());fs.rmSync(scratch,{recursive:true,force:true});}
});

test('enabled collector persists/retries/rotates, isolates sessions and erases queued and remote evidence', async () => {
  const db = await createDb({ driver: 'pglite' });
  const metrics = createMetrics({ processMetrics: false }), bus = createBus(nullLogger), timers = createTimers(nullLogger, metrics), services = createServices(), hooks = [];
  let remoteFails = true, deleted = [], stored = new Map();
  const storage = { ensureBucket: async () => {}, putNamed: async (key, payload) => { if (remoteFails) throw new Error('offline'); stored.set(key, payload); }, removeNamed: async key => { deleted.push(key); stored.delete(key); }, signedNamed: async key => 'https://fixture.invalid/' + key };
  const http = createRouter();
  services.provide('auth',{verifyAccess:async token=>({sub:token})});
  const app = { db, metrics, bus, timers, http, log: nullLogger, config: { anticheat: { enabled: true } }, ...services, onStop: fn => hooks.push(fn) };
  try {
    await migrate(db);
    register(app, { storage });
    const svc = services.get('anticheat'), id = (await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
    const hour = Math.floor(Date.now() / 3600000) * 3600000, session = { accountId: id, joinedAt: hour, corrEpoch: 0 };
    svc.recordPosition(session, { at: hour + 1000, x: 1, z: 2 });
    svc.recordPosition(session, { at: hour + 1500, x: 2, z: 3 });
    svc.recordAction(session, 'buy', 'ok', { objectId: 'hat' });
    svc.recordViolation(session, 'speed');
    await svc.flush({ traces: true, scores: true });
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_events')).n, 2);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_trace_queue')).n, 1);
    assert.equal(metrics.get('anticheat_position_samples_total').get(), 1);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_features')).n, 1);
    const queued = await db.one('SELECT payload FROM anticheat_trace_queue');
    const queuedPoints = await decodeTrace(queued.payload); assert.equal(queuedPoints.length, 1);
    const firstKey = (await db.one('SELECT storage_key FROM anticheat_traces')).storage_key;
    remoteFails = false; await db.exec('UPDATE anticheat_trace_queue SET next_attempt=now()'); await svc.flush();
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_trace_queue')).n, 0);
    assert.ok(stored.has(firstKey));
    svc.recordPosition(session, { at: hour + 4000, x: 2, z: 3 });
    await svc.flush({ traces: true });
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_traces')).n, 1, 'checkpoint replaces the same account/hour object');
    assert.equal((await decodeTrace(stored.get(firstKey))).length, 2);
    // Another connection is another scoring session and another immutable trace
    // segment, even during the same account/hour and after a process restart.
    const second = { accountId: id, joinedAt: hour + 3600000 };
    svc.recordPosition(second, { at: hour + 3602000, x: 3, z: 4 });
    await svc.flush({ traces: true, scores: true });
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_features')).n, 2);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_traces')).n, 2);
    svc.recordAction(session, 'claim');
    await db.tx(q => svc.erase(q, id));
    await db.query("UPDATE accounts SET status='deleted' WHERE id=$1", [id]);
    svc.recordAction(session, 'claim'); await svc.flush({ traces: true, scores: true });
    for (const table of ['events','features','traces','trace_queue']) assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_' + table)).n, 0);
    assert.equal(stored.size, 0); assert.ok(deleted.includes(firstKey));
    // A Storage outage must not consume unlimited DB space; after the quota is
    // raised/recovered, the retained RAM job is retried rather than discarded.
    const otherId = (await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
    const third = { accountId: otherId, joinedAt: hour }, originalTx = db.tx.bind(db);
    app.config.anticheat.queueMaxBytes = 1024;
    for (let i=0;i<1000;i++) svc.recordPosition(third,{at:hour+i*2000,x:Math.sin(i*3)*1000,z:Math.cos(i*7)*1000});
    await svc.flush({traces:true});
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_traces')).n,0);
    assert.ok(metrics.get('anticheat_queue_dropped_total').get()>0);
    app.config.anticheat.queueMaxBytes = 1024*1024;
    // Exercise a complete DB failure once. There is no immediate retry loop.
    db.tx = async () => { throw Error('offline'); };
    svc.recordAction(third,'buy'); await svc.flush();
    db.tx = originalTx; await svc.flush({traces:true});
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_traces')).n,1);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_events')).n,1);
    http.post('/v1/economy',(req,res)=>{
      if(req.json.action==='reuse')throw httpError(409,'idempotency_conflict');
      if(req.json.action==='badtext')return res.text('rejected',400);
      if(req.json.action==='failed')return {ok:false};
      return {ok:true};
    });
    const call = async body => {
      let status;
      await http.handle({path:'/v1/economy',method:'POST',ip:'203.0.113.99',headers:{authorization:'Bearer '+otherId},body:async()=>Buffer.from(JSON.stringify(body))},{sent:false,send(code){this.sent=true;status=code;}});
      await new Promise(resolve=>setTimeout(resolve,10));return status;
    };
    assert.equal(await call({action:'buy',item:'hat',text:'never-record-chat',ip:'203.0.113.99'}),200);
    assert.equal(await call({action:'reuse'}),409);
    assert.equal(await call({action:'badtext'}),400);
    assert.equal(await call({action:'failed'}),200);
    await svc.flush();
    const recorded = (await db.query('SELECT * FROM anticheat_events')).rows;
    assert.ok(recorded.some(e=>e.kind==='economy:buy'&&e.object_id==='hat'));
    assert.ok(recorded.some(e=>e.kind==='idempotency_reuse'));
    assert.ok(recorded.some(e=>e.kind==='payload_invalid'));
    assert.ok(!recorded.some(e=>e.kind==='economy:failed'||e.kind==='economy:badtext'));
    assert.ok(!JSON.stringify(recorded).includes('never-record-chat'));
    assert.ok(!JSON.stringify(recorded).includes('203.0.113.99'));
  } finally { for (const fn of hooks.reverse()) await fn(); timers.clearAll(); metrics.stop(); await db.close(); }
});

test('migration creates private anti-cheat event, feature and durable trace queue tables', async () => {
  const db = await createDb({ driver: 'pglite' });
  try {
    await migrate(db);
    const names = (await db.query(`SELECT table_name FROM information_schema.tables WHERE table_name LIKE 'anticheat_%' ORDER BY table_name`)).rows.map(x => x.table_name);
    assert.deepEqual(names, ['anticheat_events', 'anticheat_features', 'anticheat_storage_deletions', 'anticheat_trace_queue', 'anticheat_traces']);
    const cols = (await db.query(`SELECT column_name FROM information_schema.columns WHERE table_name='anticheat_events'`)).rows.map(x => x.column_name);
    assert.ok(cols.includes('detail')); assert.ok(!cols.some(x => /ip|voice|chat/i.test(x)));
    const flags = (await db.query("SELECT relrowsecurity,relforcerowsecurity FROM pg_class WHERE relname LIKE 'anticheat_%' AND relkind='r'")).rows;
    assert.ok(flags.length === 5 && flags.every(row => row.relrowsecurity && row.relforcerowsecurity));
    const id = (await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
    await db.query("INSERT INTO anticheat_events(event_id,account_id,event_type,kind,occurred_at) VALUES(gen_random_uuid(),$1,'violation','speed',now()-interval '31 days'),(gen_random_uuid(),$1,'action','buy',now())",[id]);
    await db.query("INSERT INTO anticheat_features(account_id,session_key,started_at,ended_at,feature,score,category) VALUES($1,'old',now()-interval '182 days',now()-interval '181 days','{}',0,'normal'),($1,'new',now(),now(),'{}',0,'normal')",[id]);
    await db.query("INSERT INTO anticheat_traces(storage_key,account_id,hour,bytes) VALUES('old',$1,now()-interval '31 days',10),('new',$1,now(),20)",[id]);
    const purged = await db.one("SELECT * FROM anticheat_purge(now()-interval '30 days',now()-interval '180 days')");
    assert.deepEqual(purged, {events_deleted:1,features_deleted:1,traces_deleted:1});
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_storage_deletions')).n, 1);
    await db.query("UPDATE accounts SET status='deleted' WHERE id=$1",[id]);
    for(const table of ['events','features','traces'])assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_'+table)).n,0);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_storage_deletions')).n,2);
  } finally { await db.close(); }
});

test('turning collection off still purges expired rows and removes erased Storage objects', async () => {
  const db=await createDb({driver:'pglite'}),metrics=createMetrics({processMetrics:false}),services=createServices(),hooks=[],periodic=new Map(),removed=[];
  const oldFetch=globalThis.fetch;
  try {
    await migrate(db);
    const id=(await db.one("INSERT INTO accounts(kind) VALUES('guest') RETURNING id")).id;
    await db.query("INSERT INTO anticheat_traces(storage_key,account_id,hour,bytes) VALUES('expired',$1,now()-interval '31 days',5)",[id]);
    let verified=0;
    const storage={ensureBucket:async()=>{verified++;},removeNamed:async key=>removed.push(key),signedNamed:async key=>'https://fixture.invalid/'+key};
    register({db,metrics,config:{anticheat:{enabled:false}},log:nullLogger,bus:createBus(nullLogger),timers:{every:(ms,name,fn)=>periodic.set(name,fn)},...services,onStop:fn=>hooks.push(fn)},{storage});
    const svc=services.get('anticheat');svc.recordAction({accountId:id},'buy');
    const hour=Math.floor(Date.now()/3600000)*3600000,at=hour+1000;
    const payload=await encodeTrace(id,hour,[{at,x:12,z:34}]);
    await db.query("INSERT INTO anticheat_traces(storage_key,account_id,hour,bytes) VALUES('historical',$1,$2,$3)",[id,new Date(hour),payload.length]);
    globalThis.fetch=async()=>new Response(payload);
    const trail=await svc.trail(id,hour,hour+2000);
    assert.equal(verified,1);assert.equal(trail.unavailable,0);assert.equal(trail.positions[0].x,12);
    await periodic.get('anticheat_purge')();await periodic.get('anticheat_deletions')();
    assert.deepEqual(removed,['expired']);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_events')).n,0);
    assert.equal((await db.one('SELECT count(*) AS n FROM anticheat_storage_deletions')).n,0);
  } finally{globalThis.fetch=oldFetch;for(const fn of hooks.reverse())await fn();metrics.stop();await db.close();}
});
