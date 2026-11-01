import { test } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import sharp from 'sharp';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { openWs } from './helpers/client.mjs';
import { encrypt, decrypt, probe, withWatchAction, isolateTestEnvironment, assertTestEnvFile } from '../ops/reliable.mjs';
import { ageFromYear, makeProof, verifyTurnstile, turnstileFileKeys, parseTurnstileFile } from '../src/api/operations.js';
import { safeImage } from '../src/api/feedback_image.js';
import { bootCore, post, deviceId } from './core_util.mjs';
function solve(p) {
  for (let n=0;;n++) if (!(crypto.createHash('sha256').update(p.nonce+':'+n).digest().readUInt32BE(0) >>> (32-p.bits))) return String(n);
}
test('encrypted backup authenticates payload, key and header; no plaintext', () => {
  const key=crypto.randomBytes(32), plain=Buffer.from('private player data'), e=encrypt(plain,key);
  assert.deepEqual(decrypt(e,key),plain); assert.equal(e.includes(plain),false);
  assert.throws(()=>decrypt(e,crypto.randomBytes(32)));
  for (const i of [0,4,16,32]) { const bad=Buffer.from(e); bad[i]^=1; assert.throws(()=>decrypt(bad,key)); }
});
test('test mode rejects live env/ports and strips inherited secrets and live Docker overrides',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'hp-d3-env-'));
  const envFile=path.join(temp,'test.env');
  const c={test:true,project:'hp-d3-isolated',envFile,baseUrl:'http://127.0.0.1:9668'};
  try {
    await fs.writeFile(envFile,'HPMP_GAME_PORT=9668\nHPMP_ADMIN_PORT=9669\n');
    const env={PATH:'keep',DB_PASSWORD:'fixture',TURNSTILE_SECRET:'fixture',TELEGRAM_BOT_TOKEN:'fixture',HPMP_IMAGE:'hpworld-game:local',HPMP_GAME_PORT:'9100',DOCKER_HOST:'tcp://example.invalid:2375'};
    await isolateTestEnvironment(c,env);
    assert.equal(env.PATH,'keep'); assert.equal(env.DB_PASSWORD,undefined); assert.equal(env.TURNSTILE_SECRET,undefined); assert.equal(env.TELEGRAM_BOT_TOKEN,undefined); assert.equal(env.DOCKER_HOST,undefined);
    assert.equal(env.HPMP_GAME_PORT,'9668'); assert.equal(env.HPMP_IMAGE,'hp-d3-isolated:local');
    await fs.writeFile(envFile,'HPMP_GAME_PORT=9100\nHPMP_ADMIN_PORT=9669\n');
    await assert.rejects(isolateTestEnvironment(c,{}),/Unsafe test ports/);
    await assert.rejects(isolateTestEnvironment({...c,envFile:new URL('../.env',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')},{}),/Production env file/);
  }finally{await fs.rm(temp,{recursive:true,force:true});}
});
test('J15: pre-Docker guard (port 0 fixtures) rejects hpworld/production/oversized env before any Docker call',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'hp-d3-pre-'));
  const envFile=path.join(temp,'test.env');
  const c={test:true,project:'hp-d3-test-1',envFile};
  try {
    await fs.writeFile(envFile,'HPMP_GAME_PORT=0\nHPMP_ADMIN_PORT=0\n');
    assert.equal(await assertTestEnvFile(c),await fs.realpath(envFile));
    await assert.rejects(assertTestEnvFile({...c,project:'hpworld'}),/Explicit isolated/);
    await assert.rejects(assertTestEnvFile({...c,test:false}),/Explicit isolated/);
    await assert.rejects(assertTestEnvFile({...c,envFile:''}),/Explicit isolated/);
    await assert.rejects(assertTestEnvFile({...c,envFile:new URL('../.env',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')}),/Production env file/);
    await fs.writeFile(envFile,'X='+'a'.repeat(70000)+'\n');
    await assert.rejects(assertTestEnvFile(c),/Unsafe test env file/);
    await assert.rejects(isolateTestEnvironment({...c,baseUrl:'http://127.0.0.1:1'},{}),/Unsafe test env file/);
  }finally{await fs.rm(temp,{recursive:true,force:true});}
});
test('supervisor actions serialize; disabling supervision prevents any later recovery action',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'hp-d3-lock-'));
  const c={enabledFile:path.join(temp,'enabled')};
  try {
    await fs.writeFile(c.enabledFile,'on');
    let release, entered;
    const started=new Promise(r=>{entered=r;});
    const first=withWatchAction(c,async()=>{entered(); await new Promise(r=>{release=r;});});
    await started;
    assert.equal(await withWatchAction(c,async()=>assert.fail('concurrent supervisor')),false);
    await fs.unlink(c.enabledFile); release(); assert.equal(await first,true);
    assert.equal(await withWatchAction(c,async()=>assert.fail('disabled supervisor')),false);
    await assert.rejects(fs.stat(c.enabledFile+'.action.lock'),e=>e.code==='ENOENT');
    await fs.writeFile(c.enabledFile,'on');
    await fs.writeFile(c.enabledFile+'.action.lock','999999999');
    assert.equal(await withWatchAction(c,async()=>assert.fail('stale owner must be cleared first')),false);
    assert.equal(await withWatchAction(c,async()=>{}),true);
  }finally{await fs.rm(temp,{recursive:true,force:true});}
});
test('age floor and bands, invalid years', () => {
  const now=new Date('2026-10-24');
  assert.equal(ageFromYear(2009,now),'16-17');
  assert.equal(ageFromYear(2008,now),'16-17');
  assert.equal(ageFromYear(2007,now),'18+');
  for(const y of [2010,2011,2027,1900,null,'2000',NaN,2000.5]) assert.throws(()=>ageFromYear(y,now));
  for(const date of ['2026-01-01T00:00:00Z','2026-12-31T23:59:59Z']) {
    assert.throws(()=>ageFromYear(2010,new Date(date)));
    assert.equal(ageFromYear(2009,new Date(date)),'16-17');
    assert.equal(ageFromYear(2008,new Date(date)),'16-17');
  }
});
test('PoW is bounded, IP bound, single use, expires, cannot consume with bad answer', () => {
  let now=0; const p=makeProof({bits:8,now:()=>now,max:1}), c=p.issue('a'), answer=solve(c);
  assert.throws(()=>p.issue('b'));
  assert.equal(p.consume('b',c.nonce,answer),false); assert.equal(p.consume('a',c.nonce,'x'),false);
  assert.equal(p.consume('a',c.nonce,answer),true); assert.equal(p.consume('a',c.nonce,answer),false);
  const d=p.issue('a'); now=120001; assert.equal(p.consume('a',d.nonce,solve(d)),false);
});
test('Turnstile validates success AND hostname and never accepts oversized token',async()=>{
  assert.deepEqual(turnstileFileKeys({secret_key:'fake-secret',sitekey:'fake-public'}),{secret:'fake-secret',siteKey:'fake-public'});
  assert.throws(()=>turnstileFileKeys({secret:'not-printed'}),e=>!e.message.includes('not-printed'));
  assert.throws(()=>parseTurnstileFile('not-printed {'),e=>!e.message.includes('not-printed'));
  const opts={secret:'fake',token:'fake',ip:'127.0.0.1',hostname:'game.example',fetchFn:async()=>({ok:true,json:async()=>({success:true,hostname:'game.example'})})};
  assert.equal(await verifyTurnstile(opts),true);
  assert.equal(await verifyTurnstile({...opts,hostname:'wrong.example'}),false);
  assert.equal(await verifyTurnstile({...opts,token:'x'.repeat(2049)}),false);
});
test('image decoder rejects scripts, corrupt and oversized input, strips metadata',async()=>{
  for(const b of [Buffer.from('<svg/>'),Buffer.from([255,216,255]),Buffer.alloc(2*1024*1024+1)]) await assert.rejects(safeImage(b));
  const input=await sharp({create:{width:8,height:8,channels:3,background:'red'}}).jpeg().withMetadata({exif:{IFD0:{Artist:'private'}}}).toBuffer();
  const clean=await safeImage(input), meta=await sharp(clean).metadata();
  assert.equal(meta.format,'png'); assert.equal(meta.exif,undefined); assert.equal(meta.xmp,undefined);
});
test('public registration, no invite/account ceiling, quota atomic, close and maintenance persist',async()=>{
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'hp-d3-ops-'));
  const s=await bootCore({DEMO_PUBLIC:'true',REGISTER_PER_IP_DAY:'1', DATA_DIR:temp});
  try {
    assert.equal(s.config.capacity,500);
    const statusRoot = await fetch(s.game + '/', { redirect: 'manual' });
    assert.equal(statusRoot.status, 302);
    assert.equal(statusRoot.headers.get('location'), '/status');
    await probe(s.game);
    const get=async p=>{const r=await fetch(s.game+p);return {r,j:await r.json()};};
    const before=await s.app.db.one('SELECT count(*) AS n FROM accounts');
    const blocked=await post(s,'/v1/auth/guest',{nickname:'Hoa',deviceId:deviceId(),birthYear:new Date().getUTCFullYear()-15});
    assert.equal(blocked.status,403);
    assert.equal((await s.app.db.one('SELECT count(*) AS n FROM accounts')).n,before.n);
    const policy=(await get('/v1/registration')).j;
    let r=await post(s,'/v1/auth/guest',{nickname:'Hoa',deviceId:deviceId(),birthYear:2000,proofNonce:policy.proof.nonce,proofAnswer:solve(policy.proof)});
    assert.equal(r.status,200,JSON.stringify(r.body)); assert.equal(r.body.account.ageBand,'18+');
    const q=await s.app.db.one('SELECT n,ip_hash FROM registration_daily'); assert.equal(q.n,1); assert.equal(q.ip_hash.includes('127.0.0.1'),false);
    await assert.rejects(s.app.db.tx(tx=>s.app.get('operations').quota(tx,'127.0.0.1')),e=>e.code==='registration_daily_limit');
    const ops=s.app.get('operations');
    await ops.update({registrationOpen:false,message:'Bảo trì',maintenanceStart:new Date(Date.now()-1000).toISOString(),maintenanceEnd:new Date(Date.now()+60000).toISOString()});
    assert.equal((await get('/v1/status')).j.state,'maintenance');
    r=await post(s,'/v1/join',{}); assert.equal(r.status,503);
    assert.equal(JSON.parse((await s.app.db.one('SELECT value FROM ops_settings WHERE id=1')).value).registrationOpen,false);
    assert.equal((await fetch(s.game+'/robots.txt')).headers.get('x-robots-tag'),'noindex, nofollow');
    assert.equal((await fetch(s.game+'/admin/api/operations')).status,404);
    assert.equal((await fetch(s.admin+'/admin/api/operations')).status,401);
    const image=await sharp({create:{width:12,height:12,channels:3,background:'blue'}}).png().toBuffer();
    let upload=await fetch(s.game+'/v1/feedback/image',{method:'POST',headers:{authorization:'Bearer invalid','content-type':'image/png'},body:image});
    assert.equal(upload.status,401);
    const account=await s.app.db.one('SELECT id FROM accounts LIMIT 1');
    const token=await s.app.get('auth').issueAccess(account);
    upload=await fetch(s.game+'/v1/feedback/image',{method:'POST',headers:{authorization:'Bearer '+token,'content-type':'image/png'},body:image});
    assert.equal(upload.status,200);
    const id=(await upload.json()).id; assert.match(id,/^[a-f0-9]{32}\.png$/);
    assert.equal((await fetch(s.game+'/feedback-images')).status,404);
    r=await post(s,'/v1/auth/guest',{nickname:'Lan',deviceId:deviceId(),birthYear:2000}); assert.equal(r.status,503);
  }finally{await s.app.stop(); await fs.rm(temp,{recursive:true,force:true});}
});
test('WS concurrent IP cap rejects second socket and frees capacity on close',async()=>{
  const s=await bootCore({TRUST_PROXY:'cloudflare',WS_PER_IP:'1'}); let a,b;
  try {
    a=await openWs(s.ws+'/play',{'cf-connecting-ip':'203.0.113.33'});
    await assert.rejects(openWs(s.ws+'/play',{'cf-connecting-ip':'203.0.113.33'}),e=>e.status===429);
    a.close(); await new Promise(r=>setTimeout(r,100));
    b=await openWs(s.ws+'/play',{'cf-connecting-ip':'203.0.113.33'});
  }finally{a?.terminate(); b?.terminate(); await s.app.stop();}
});
test('owner registration switch also closes legacy invite mode',async()=>{
  const s=await bootCore();
  try {
    await s.app.get('operations').update({registrationOpen:false,message:'',maintenanceStart:null,maintenanceEnd:null});
    const r=await post(s,'/v1/auth/guest',{nickname:'Hoa',deviceId:deviceId()});
    assert.equal(r.status,503); assert.equal(r.body.error,'registration_closed');
  }finally{await s.app.stop();}
});
