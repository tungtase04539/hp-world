import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

// Offline only: each case imports an isolated copy with fake credentials and storage.
const sourcePath = path.resolve('tools/ai/ai33.mjs');
const brandPath = path.resolve('js/brands.js');
const source = await fs.readFile(sourcePath, 'utf8');
const sandbox = await fs.mkdtemp(path.join(os.tmpdir(), 'ai33-client-tests-'));
const originalFetch = globalThis.fetch;
const originalTimer = globalThis.setTimeout;
const delays = [];
globalThis.setTimeout = (fn, ms, ...args) => { delays.push(ms); return originalTimer(fn, 0, ...args); };
let caseId = 0;
let passed = 0;
const json = (data, status = 200, headers = {}) => new Response(JSON.stringify(data), { status, headers });
async function setup() {
  const dir = path.join(sandbox, String(++caseId));
  await fs.mkdir(dir, { recursive: true });
  const root = path.join(dir, 'state');
  const key = path.join(dir, 'fake-key');
  await fs.writeFile(key, 'offline-test-key');
  const copy = source.replace("'C:/Users/Admin/hp-world-work/ai33'", JSON.stringify(root))
    .replace("'C:/Users/Admin/.ai33/key'", JSON.stringify(key))
    .replace("'../../js/brands.js'", JSON.stringify(pathToFileURL(brandPath).href));
  const modulePath = path.join(dir, 'client.mjs');
  await fs.writeFile(modulePath, copy);
  const client = await import(pathToFileURL(modulePath).href);
  let calls = [];
  let queue = () => json({ data: [], total: 0, page: 1 });
  let handler = () => { throw new Error('Unexpected offline fetch'); };
  globalThis.fetch = async (url, options = {}) => {
    if (String(url).includes('/v1/tasks?')) return queue(String(url));
    calls.push({ url: String(url), options });
    return handler(String(url), options);
  };
  return { client, root, calls, queue(fn) { queue = fn; }, mock(fn) { handler = fn; },
    state: async () => JSON.parse(await fs.readFile(path.join(root, 'budget.json'), 'utf8')),
    rows: async name => (await fs.readFile(path.join(root, name), 'utf8')).trim().split('\n').filter(Boolean).map(JSON.parse) };
}
const payload = { text: 'A quiet welcoming introduction.', voice_id: 'elevenlabs_fixture' };
const opts = (assetId = 'fixture', estimate = 500) => ({ assetId, estimate });
async function check(name, run) {
  try { await run(); passed++; console.log('PASS ' + name); }
  catch (error) { console.error('FAIL ' + name + ': ' + error.stack); process.exitCode = 1; }
}
try {
  await check('identity and style guards', async () => {
    const t = await setup();
    for (const text of ['Đen Vâu', 'in the style of a singer', 'Nintendo']) assert.throws(() => t.client.guard(text));
    t.client.guard(payload.text);
    assert.equal(t.calls.length, 0);
  });
  await check('invalid budget rejected before fetching', async () => {
    const t = await setup();
    await assert.rejects(t.client.create('tts', payload, { ...opts(), budget: NaN }), /Invalid budget/);
    assert.equal(t.calls.length, 0);
  });
  await check('ambiguous timeout never retries and duplicate asset blocked', async () => {
    const t = await setup();
    t.mock(() => { throw new Error('simulated timeout'); });
    await assert.rejects(t.client.create('tts', payload, opts()), /DO NOT repeat creation/);
    assert.equal(t.calls.length, 1);
    assert.equal(Object.keys((await t.state()).reservations).length, 1);
    await assert.rejects(t.client.create('tts', payload, opts()), /already reserved/);
    assert.equal(t.calls.length, 1);
  });
  await check('explicit 429 retries with Retry-After and jitter', async () => {
    const t = await setup();
    const delayStart = delays.length;
    t.mock(() => t.calls.length === 1 ? json({ error: 'rate_limit' }, 429, { 'retry-after': '2' }) : json({ task_id: 'retry-task' }));
    const record = await t.client.create('tts', payload, opts());
    assert.equal(record.taskId, 'retry-task');
    assert.equal(t.calls.length, 2);
    assert(delays.slice(delayStart).some(ms => ms >= 2000 && ms < 2800));
  });
  await check('doing task books charge and downloads immediately, polling is idempotent', async () => {
    const t = await setup();
    t.mock((url, o) => o.method === 'POST' ? json({ task_id: 'doing-task' }) : url.endsWith('/credits') ? json({ credits: 99920 }) : url.startsWith('https://fixture.invalid/') ? new Response('audio-fixture') : json({ status: 'doing', credit_cost: 80, metadata: { audio_url: 'https://fixture.invalid/audio.mp3' } }));
    const r = await t.client.create('tts', payload, opts());
    await t.client.task(r.taskId, { wait: false });
    await t.client.task(r.taskId, { wait: false });
    const s = await t.state();
    assert.equal(s.spent, 80);
    assert.equal(s.reservations[r.requestId].estimate, 420);
    assert.equal((await t.rows('spend.jsonl')).length, 1);
    assert.equal((await t.rows('provenance.jsonl')).length, 1);
    assert.equal((await t.rows('downloads.jsonl')).length, 1);
    assert.equal(await fs.readFile(path.join(r.out, 'result-1.mp3'), 'utf8'), 'audio-fixture');
  });
  await check('zero-cost completed task settles exactly once', async () => {
    const t = await setup();
    t.mock((url, o) => o.method === 'POST' ? json({ task_id: 'zero-task' }) : url.endsWith('/credits') ? json({ credits: 100000 }) : json({ status: 'done', credit_cost: 0 }));
    const r = await t.client.create('tts', payload, opts());
    await t.client.task(r.taskId);
    await t.client.task(r.taskId);
    assert.equal((await t.rows('spend.jsonl')).length, 1);
    assert.equal((await t.rows('provenance.jsonl')).length, 1);
    assert.equal(Object.keys((await t.state()).reservations).length, 0);
  });
  await check('negative cost cannot reduce budget', async () => {
    const t = await setup();
    t.mock((url, o) => o.method === 'POST' ? json({ task_id: 'negative-task' }) : json({ status: 'done', credit_cost: -80 }));
    const r = await t.client.create('tts', payload, opts());
    await assert.rejects(t.client.task(r.taskId), /Invalid task credit cost/);
    assert.equal((await t.state()).spent, 0);
    assert.equal(Object.keys((await t.state()).reservations).length, 1);
  });
  await check('pricing overrun persists creation block', async () => {
    const t = await setup();
    t.mock((url, o) => o.method === 'POST' ? json({ task_id: 'overrun-task' }) : url.endsWith('/credits') ? json({ credits: 99400 }) : json({ status: 'done', credit_cost: 600 }));
    const r = await t.client.create('tts', payload, opts());
    await assert.rejects(t.client.task(r.taskId), /exceeded reserved/);
    assert.equal((await t.state()).spent, 600);
    const before = t.calls.length;
    await assert.rejects(t.client.create('tts', payload, opts('second')), /Creation blocked/);
    assert.equal(t.calls.length, before);
  });
  await check('recovery binds original request and downloads own task', async () => {
    const t = await setup();
    t.mock(() => { throw new Error('simulated timeout'); });
    await assert.rejects(t.client.create('tts', payload, opts()), /DO NOT repeat/);
    const [requestId] = Object.keys((await t.state()).reservations);
    t.mock(url => url.startsWith('https://fixture.invalid/') ? new Response('recovered-audio') : url.endsWith('/credits') ? json({ credits: 99920 }) : json({ status: 'done', credit_cost: 80, text: payload.text, metadata: { v3: { raw_voice_id: 'fixture' }, audio_url: 'https://fixture.invalid/recovered.mp3' } }));
    const r = await t.client.recover(requestId, 'recovered-task');
    const result = await t.client.task(r.taskId);
    assert.equal(result.cost, 80);
    assert.equal(await fs.readFile(result.files[0], 'utf8'), 'recovered-audio');
    assert.equal((await t.state()).spent, 80);
    assert.equal(Object.keys((await t.state()).reservations).length, 0);
    assert.equal(t.calls.filter(c => c.options.method === 'POST').length, 1);
  });
  await check('recovery rejects a task already bound to another request', async () => {
    const t = await setup();
    t.mock(() => json({ task_id: 'bound-task' }));
    const first = await t.client.create('tts', payload, opts('first'));
    t.mock(() => { throw new Error('simulated timeout'); });
    await assert.rejects(t.client.create('tts', payload, opts('second')), /DO NOT repeat/);
    const requests = await t.rows('requests.jsonl');
    const second = requests.find(r => r.assetId === 'second');
    t.mock(() => json({ text: payload.text, metadata: { voice_setting: { voice_id: payload.voice_id } } }));
    await assert.rejects(t.client.recover(second.requestId, first.taskId), /already bound/);
    const saved = JSON.parse(await fs.readFile(path.join(t.root, 'tasks', 'bound-task.json'), 'utf8'));
    assert.equal(saved.requestId, first.requestId);
    assert.equal((await t.state()).reservations[second.requestId].taskId, undefined);
  });
  await check('recovery rejects a different voice for matching text', async () => {
    const t = await setup();
    t.mock(() => { throw new Error('simulated timeout'); });
    await assert.rejects(t.client.create('tts', payload, opts()), /DO NOT repeat/);
    const [requestId] = Object.keys((await t.state()).reservations);
    t.mock(() => json({ text: payload.text, metadata: { v3: { raw_voice_id: 'other-voice' } } }));
    await assert.rejects(t.client.recover(requestId, 'wrong-voice-task'), /voice mismatch/);
    assert.equal((await t.state()).reservations[requestId].taskId, undefined);
  });
  await check('credits failure still preserves ready audio and download ledger', async () => {
    const t = await setup();
    t.mock((url, o) => {
      if (o.method === 'POST') return json({ task_id: 'credits-down-task' });
      if (url.endsWith('/credits')) throw new Error('simulated credits outage');
      if (url.startsWith('https://fixture.invalid/')) return new Response('ready-audio');
      return json({ status: 'doing', credit_cost: 80, metadata: { audio_url: 'https://fixture.invalid/ready.mp3' } });
    });
    const r = await t.client.create('tts', payload, opts());
    await assert.rejects(t.client.task(r.taskId, { wait: false }), /connection\/timeout/);
    assert.equal(await fs.readFile(path.join(r.out, 'result-1.mp3'), 'utf8'), 'ready-audio');
    assert.equal((await t.rows('downloads.jsonl')).length, 1);
    assert.equal(Object.keys((await t.state()).reservations).length, 1);
    assert(t.calls.findIndex(c => c.url.startsWith('https://fixture.invalid/')) < t.calls.findIndex(c => c.url.endsWith('/credits')));
  });
  await check('ambiguous 503 submits once and retains reservation', async () => {
    const t = await setup();
    t.mock(() => new Response('gateway unavailable', { status: 503 }));
    await assert.rejects(t.client.create('tts', payload, opts()), /Ambiguous HTTP 503/);
    assert.equal(t.calls.length, 1);
    assert.equal(Object.keys((await t.state()).reservations).length, 1);
    await assert.rejects(t.client.create('tts', payload, opts()), /already reserved/);
    assert.equal(t.calls.length, 1);
  });
  await check('underestimated request is rejected before fetching', async () => {
    const t = await setup();
    await assert.rejects(t.client.create('tts', payload, opts('underestimate', 1)), /Estimate must reserve at least/);
    assert.equal(t.calls.length, 0);
  });
  await check('download failure still books overrun and blocks further creation', async () => {
    const t = await setup();
    t.mock((url, o) => {
      if (o.method === 'POST') return json({ task_id: 'failed-download-task' });
      if (url.endsWith('/credits')) return json({ credits: 99400 });
      if (url.startsWith('https://fixture.invalid/')) return new Response('expired', { status: 403 });
      return json({ status: 'done', credit_cost: 600, metadata: { audio_url: 'https://fixture.invalid/expired.mp3' } });
    });
    const r = await t.client.create('tts', payload, opts());
    await assert.rejects(t.client.task(r.taskId), /exceeded reserved/);
    assert.equal((await t.state()).spent, 600);
    assert.equal((await t.state()).creationBlocked, true);
    assert.equal((await t.rows('spend.jsonl'))[0].credit_cost, 600);
    const before = t.calls.length;
    await assert.rejects(t.client.create('tts', payload, opts('next')), /Creation blocked/);
    assert.equal(t.calls.length, before);
  });
  await check('transcript rejected or stripped', async () => {
    const t = await setup();
    for (const value of [true, 'false', 1]) await assert.rejects(t.client.create('tts', { ...payload, with_transcript: value }, opts()), /with_transcript forbidden/);
    t.mock((url, o) => { assert.equal(o.body.has('with_transcript'), false); return json({ task_id: 'clean' }); });
    await t.client.create('tts', { ...payload, with_transcript: false }, opts());
  });
  await check('pagination counts eight slots', async () => {
    const t = await setup(); const pages = [];
    t.queue(url => { const page = Number(new URL(url).searchParams.get('page')); pages.push(page); return json({ data: Array.from({length:4}, (_,i) => ({id: `${page}-${i}`, status:'doing', type:'tts'})), total:'8', page }); });
    await assert.rejects(t.client.create('tts',payload,opts()), /concurrency limit/);
    assert.deepEqual(pages,[1,2]); assert.equal(t.calls.length,0);
  });
  await check('unknown counts/status fail closed', async () => {
    const t = await setup();
    for (const response of [{data:[]},{data:[{id:'a',status:'unknown',type:'tts'}],total:1},{data:[],total:1}]) {
      t.queue(() => json(response)); await assert.rejects(t.client.create('tts',payload,opts()), /queue|Queue/);
    }
    assert.equal(t.calls.length,0);
  });
  await check('STT count includes ambiguous local reservation', async () => {
    const t = await setup();
    t.queue(() => json({data:[{id:'a',status:'doing',type:'stt'},{id:'b',status:'doing',type:'speech-to-text'}],total:2}));
    t.mock(() => { throw new Error('timeout'); });
    await assert.rejects(t.client.create('stt',{},opts('first')), /DO NOT repeat/);
    await assert.rejects(t.client.create('stt',{},opts('second')), /concurrency limit/);
    assert.equal(t.calls.length,1);
  });
  await check('concurrent admission serialized', async () => {
    const t = await setup();
    t.queue(() => json({data:Array.from({length:7},(_,i)=>({id:String(i),status:'doing',type:'tts'})),total:7}));
    t.mock(() => json({task_id:'last-slot'}));
    const results = await Promise.allSettled([t.client.create('tts',payload,opts('one')),t.client.create('tts',payload,opts('two'))]);
    assert.equal(results.filter(r=>r.status==='fulfilled').length,1); assert.equal(t.calls.length,1);
    assert.match(results.find(r=>r.status==='rejected').reason.message,/concurrency limit/);
  });
  await check('poll 503 busy retries with jitter', async () => {
    const t=await setup(); let polls=0; const start=delays.length;
    t.mock((url,o)=>o.method==='POST'?json({task_id:'busy'}):url.endsWith('/credits')?json({credits:100000}):++polls===1?json({code:'server_busy'},503):json({status:'done',credit_cost:0}));
    const r=await t.client.create('tts',payload,opts()); await t.client.task(r.taskId);
    assert.equal(t.calls.filter(c=>c.options.method==='POST').length,1);
    assert(delays.slice(start).some(ms=>ms>=1000&&ms<1800));
  });
  for (const ambiguous of [false,true]) await check('stuck salvage, deletion ambiguity '+ambiguous, async () => {
    const t=await setup(); let deletes=0;
    t.mock((url,o)=> {
      if(url.endsWith('/delete')) { deletes++; assert.deepEqual(JSON.parse(o.body),{task_ids:['stuck']}); if(ambiguous) throw new Error('timeout'); return json({success:true}); }
      if(o.method==='POST') return json({task_id:'stuck'});
      if(url.endsWith('/credits')) return json({credits:99920});
      if(url.startsWith('https://fixture.invalid/')) return new Response('RIFF1234WAVEsaved-audio');
      return json({status:'doing',created_at:'2020-01-01T00:00:00Z',credit_cost:80,text:payload.text,voice_id:payload.voice_id,audio_url:'https://fixture.invalid/old.mp3'});
    });
    const r=await t.client.create('tts',payload,opts());
    if(ambiguous) await assert.rejects(t.client.task(r.taskId,{wait:false}),/DO NOT repeat/);
    else assert.equal((await t.client.task(r.taskId,{wait:false})).status,'salvaged');
    assert.equal(await fs.readFile(path.join(r.out,'result-1.mp3'),'utf8'),'RIFF1234WAVEsaved-audio');
    if(ambiguous) await assert.rejects(t.client.task(r.taskId,{wait:false}),/Deletion already attempted/);
    else {
      const before=t.calls.length;
      const cached=await t.client.task(r.taskId,{wait:false,record:r});
      assert.equal(cached.status,'salvaged'); assert.equal(t.calls.length,before);
      await fs.unlink(cached.files[0]);
      await assert.rejects(t.client.task(r.taskId,{wait:false}),error=>error.code==='ENOENT');
      assert.equal(t.calls.length,before);
    }
    await assert.rejects(t.client.recover(r.requestId,r.taskId),/Deletion already attempted/);
    assert.equal(deletes,1);
    assert.equal(Object.keys((await t.state()).reservations).length,ambiguous?1:0);
    assert(t.calls.findIndex(c=>c.url.startsWith('https://fixture.invalid/'))<t.calls.findIndex(c=>c.url.endsWith('/delete')));
  });
  await check('stale lock fails closed', async () => {
    const t=await setup(); await fs.mkdir(t.root,{recursive:true});
    await fs.writeFile(path.join(t.root,'.budget.lock'),'2147483647');
    await assert.rejects(t.client.create('tts',payload,opts()),/Stale budget lock/);
    assert.equal(t.calls.length,0);
  });
  for (const scenario of ['fallback-date','unknown-status','bad-audio','busy-delete','unconfirmed-delete']) await check('salvage boundary '+scenario, async () => {
    const t=await setup(); let deletes=0;
    t.mock((url,o)=> {
      if(url.endsWith('/delete')) { deletes++; return scenario==='busy-delete'?json({code:'server_busy'},503):scenario==='unconfirmed-delete'?json({}):json({success:true}); }
      if(o.method==='POST') return json({task_id:'boundary'});
      if(url.endsWith('/credits')) return json({credits:99920});
      if(url.startsWith('https://fixture.invalid/')) return new Response(scenario==='bad-audio'?'<html>error page</html>':'RIFF1234WAVEfixture');
      return json({status:scenario==='unknown-status'?'unknown':'doing',created_at:scenario==='fallback-date'?'malformed':'2020-01-01T00:00:00Z',credit_cost:80,audio_url:'https://fixture.invalid/audio.wav'});
    });
    const r=await t.client.create('tts',payload,opts()); r.created_utc='2020-01-01T00:00:00Z';
    await fs.writeFile(path.join(t.root,'tasks',r.taskId+'.json'),JSON.stringify(r));
    const run=()=>t.client.task(r.taskId,{wait:false,record:r});
    if(scenario==='bad-audio') await assert.rejects(run(),/audio signature/);
    else if(scenario==='busy-delete') await assert.rejects(run(),/Deletion response uncertain/);
    else if(scenario==='unconfirmed-delete') await assert.rejects(run(),/not explicitly confirmed/);
    else assert.equal((await run()).status,scenario==='unknown-status'?'unknown':'salvaged');
    assert.equal(deletes,['unknown-status','bad-audio'].includes(scenario)?0:1);
    if(['busy-delete','unconfirmed-delete'].includes(scenario)) {
      await assert.rejects(run(),/Deletion already attempted/); assert.equal(deletes,1);
      assert.equal(Object.keys((await t.state()).reservations).length,1);
    }
  });
  await check('STT input URL is neither output nor salvage evidence', async () => {
    const t=await setup();
    t.mock((url,o)=> {
      if(o.method==='POST') return json({task_id:'stt-input'});
      if(url.endsWith('/credits')) return json({credits:99990});
      assert(!url.startsWith('https://fixture.invalid/'),'STT input must not be fetched');
      return json({status:'doing',created_at:'2020-01-01T00:00:00Z',credit_cost:10,metadata:{input_file_url:'https://fixture.invalid/input.wav',audio_url:null}});
    });
    const r=await t.client.create('stt',{},opts());
    const result=await t.client.task(r.taskId,{wait:false});
    assert.equal(result.status,'doing'); assert.deepEqual(result.files,[]);
    assert.equal(t.calls.filter(c=>c.options.method==='POST').length,1);
    assert.equal(Object.keys((await t.state()).reservations).length,1);
  });
  await check('Windows sharing violations retry only for an existing lock', async () => {
    const t=await setup(); const lockPath=path.join(t.root,'.budget.lock');
    await fs.mkdir(t.root,{recursive:true}); await fs.writeFile(lockPath,String(process.pid));
    const nativeOpen=fs.open, nativeRead=fs.readFile; let opens=0, reads=0;
    fs.open=async (file,...args)=> {
      if(file===lockPath && ++opens===1) throw Object.assign(new Error('sharing'),{code:'EPERM'});
      if(file===lockPath && opens===2) await fs.unlink(lockPath);
      return nativeOpen(file,...args);
    };
    fs.readFile=async (file,...args)=> {
      if(file===lockPath && ++reads===1) throw Object.assign(new Error('sharing'),{code:'EACCES'});
      return nativeRead(file,...args);
    };
    t.mock(()=>json({task_id:'windows-lock'}));
    try { await t.client.create('tts',payload,opts()); }
    finally { fs.open=nativeOpen; fs.readFile=nativeRead; }
    assert(opens>=2); assert.equal(reads,1);
    fs.open=async (file,...args)=> {
      if(file===lockPath) throw Object.assign(new Error('permission denied'),{code:'EPERM'});
      return nativeOpen(file,...args);
    };
    try { await assert.rejects(t.client.create('tts',payload,opts('absent-lock')),error=>error.code==='EPERM'); }
    finally { fs.open=nativeOpen; }
  });
  await check('concurrent resumptions publish once without temporary collisions', async () => {
    const t=await setup(); let audioRequests=0, releaseAudio;
    const bothFetching=new Promise(resolve=>{releaseAudio=resolve;});
    const bytes=Buffer.from('RIFF1234WAVEconcurrent-fixture');
    t.mock(async (url,o)=> {
      if(o.method==='POST') return json({task_id:'concurrent-download'});
      if(url.endsWith('/credits')) return json({credits:99920});
      if(url.startsWith('https://fixture.invalid/')) {
        if(++audioRequests===2) releaseAudio();
        await bothFetching;
        return new Response(bytes);
      }
      return json({status:'done',credit_cost:80,audio_url:'https://fixture.invalid/same.wav'});
    });
    const r=await t.client.create('tts',payload,opts());
    const results=await Promise.all([t.client.task(r.taskId),t.client.task(r.taskId)]);
    assert.equal(audioRequests,2); assert.deepEqual(results[0].files,results[1].files);
    assert.deepEqual(await fs.readFile(results[0].files[0]),bytes);
    assert.equal((await fs.readdir(r.out)).filter(name=>name.endsWith('.part')).length,0);
    const rows=await t.rows('downloads.jsonl'); assert.equal(rows.length,1);
    assert.equal(rows[0].sha256,createHash('sha256').update(bytes).digest('hex'));
    assert.equal((await t.rows('spend.jsonl')).length,1);
  });
  await check('STT sidecars persist separately, without downloading input, once', async () => {
    const t=await setup(); const fetched=[];
    t.mock((url,o)=> {
      if(o.method==='POST') return json({task_id:'stt-sidecars'});
      if(url.endsWith('/credits')) return json({credits:99990});
      if(url.startsWith('https://fixture.invalid/')) {
        fetched.push(url); assert.equal(o.headers,undefined);
        assert(!url.endsWith('/input.wav'));
        return new Response(url.endsWith('.json')?JSON.stringify({text:'A fixture transcription.'}):'1\n00:00:00,000 --> 00:00:01,000\nA fixture transcription.\n');
      }
      return json({status:'done',credit_cost:10,text:null,metadata:{input_file_url:'https://fixture.invalid/input.wav',audio_url:null,json_url:'https://fixture.invalid/result.json',srt_url:'https://fixture.invalid/result.srt'}});
    });
    const r=await t.client.create('stt',{},opts());
    const first=await t.client.task(r.taskId); const second=await t.client.task(r.taskId);
    assert.deepEqual(first.files,[]); assert.deepEqual(second.files,[]);
    assert.deepEqual(first.artifacts.map(file=>path.basename(file)),['transcript.json','transcript.srt']);
    assert.deepEqual(first.artifacts,second.artifacts); assert.equal(fetched.length,2);
    assert.equal(JSON.parse(await fs.readFile(first.artifacts[0],'utf8')).text,'A fixture transcription.');
    const rows=await t.rows('downloads.jsonl'); assert.equal(rows.length,2);
    assert(rows.every(row=>row.artifact==='transcript'&&row.sha256.length===64));
  });
  for(const scenario of ['invalid-json','empty-srt','credits-outage']) await check('STT sidecar boundary '+scenario,async()=>{
    const t=await setup();
    t.mock((url,o)=>{
      if(o.method==='POST') return json({task_id:'sidecar-boundary'});
      if(url.endsWith('/credits')) { if(scenario==='credits-outage') throw new Error('outage'); return json({credits:99990}); }
      if(url.startsWith('https://fixture.invalid/')) return new Response(scenario==='invalid-json'?'not-json':scenario==='empty-srt'?'   ':JSON.stringify({text:'preserved'}));
      return json({status:'done',credit_cost:10,metadata:{[scenario==='empty-srt'?'srt_url':'json_url']:'https://fixture.invalid/result'}});
    });
    const r=await t.client.create('stt',{},opts());
    await assert.rejects(t.client.task(r.taskId),scenario==='credits-outage'?/connection\/timeout/:scenario==='empty-srt'?/Empty STT transcript/:SyntaxError);
    if(scenario==='credits-outage') {
      assert.equal(JSON.parse(await fs.readFile(path.join(r.out,'transcript.json'),'utf8')).text,'preserved');
      assert.equal((await t.rows('downloads.jsonl')).length,1);
      assert.equal(Object.keys((await t.state()).reservations).length,1);
    } else assert(!(await fs.readdir(r.out)).some(name=>name.startsWith('transcript.')));
  });
  for(const mismatch of [false,true]) await check('STT ambiguous creation recovery uses immutable input hash '+mismatch,async()=>{
    const t=await setup(); const file=path.join(t.root,'original.wav');
    await fs.mkdir(t.root,{recursive:true}); await fs.writeFile(file,'RIFF1234WAVEoriginal');
    t.mock(()=>{throw new Error('timeout');});
    await assert.rejects(t.client.create('stt',{file},opts()),/DO NOT repeat/);
    const request=(await t.rows('requests.jsonl'))[0];
    assert.equal(request.inputSha256,createHash('sha256').update('RIFF1234WAVEoriginal').digest('hex'));
    // Recovery must compare the upload snapshot, even after the local file changes.
    await fs.writeFile(file,'modified local input');
    t.mock((url,o)=>{
      assert.notEqual(o.method,'POST','Recovery must not create another task');
      if(url==='https://fixture.invalid/input.wav') {assert.equal(o.headers,undefined);return new Response(mismatch?'different remote input':'RIFF1234WAVEoriginal');}
      if(url==='https://fixture.invalid/transcript.json') return json({text:'Recovered independent transcription.'});
      if(url.endsWith('/credits')) return json({credits:99990});
      return json({status:'done',credit_cost:10,metadata:{input_file_url:'https://fixture.invalid/input.wav',json_url:'https://fixture.invalid/transcript.json',audio_url:null}});
    });
    if(mismatch) {
      await assert.rejects(t.client.recover(request.requestId,'recovered-stt'),/input hash mismatch/);
      assert.equal((await t.state()).reservations[request.requestId].taskId,undefined);
    } else {
      const recovered=await t.client.recover(request.requestId,'recovered-stt');
      const result=await t.client.task(recovered.taskId);
      assert.deepEqual(result.files,[]); assert.equal(result.artifacts.length,1);
      assert.equal((await t.state()).spent,10);
      assert.equal(Object.keys((await t.state()).reservations).length,0);
    }
    assert.equal(t.calls.filter(c=>c.options.method==='POST').length,1);
  });
} finally {
  globalThis.fetch = originalFetch;
  globalThis.setTimeout = originalTimer;
}
console.log(`${passed} offline cases passed; isolated artifacts: ${sandbox}`);
