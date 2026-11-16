import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootTestServer, getJson, testConfig} from './helpers/client.mjs';
import {guest, post, connectPlayer} from './core_util.mjs';
import {SITE,POLY,inSite} from '../../js/nq/site.js';
import {listMigrations, migrate} from '../src/db/migrate.js';
import {eraseAccount} from '../src/admin/erase.js';

let s, clock=Date.parse('2026-11-20T10:00:00+07:00');
const clients=[];
const headers=a=>({authorization:'Bearer '+a.accessToken});
const gift=(teacherId='nq_t01',khoa=null)=>({teacherId,khoa});
before(async()=>{s=await bootTestServer({INVITE_REQUIRED:'false',NQ_FLOWERS_ENABLED:'true'});s.app.nowMs=()=>clock;});
after(async()=>{for(const c of clients)await c.close();await s?.app.stop();});
async function player(khoa=null){
  const a=await guest(s);
  await s.app.db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1',[a.account.id,SITE.yard.centre.x,SITE.yard.centre.z]);
  const p=await connectPlayer(s,'Khach',{auth:a});clients.push(p.c);return {...a,khoa};
}
const send=(a,body=gift('nq_t01',a.khoa))=>post(s,'/v1/nq/flowers',body,headers(a));
const read=(a,query='')=>getJson(s.game+'/v1/nq/flowers'+query,{headers:headers(a)});
const rows=async a=>(await s.app.db.one('SELECT count(*)::int AS n FROM nq_flower_gifts WHERE account_id=$1',[a.account.id])).n;
function aggregates(value){for(const [k,v] of Object.entries(value??{})){assert.doesNotMatch(k,/account|name|teacher|user|rows|id$/i);if(v&&typeof v==='object')aggregates(v);}}

test('NQTT2 endpoint counts a live school gift and returns only aggregates',async()=>{
  const a=await player('2025–2028'),r=await send(a);assert.equal(r.status,200);assert.equal(r.body.enabled,true);assert.equal(r.body.counted,true);assert.equal(r.body.day,'2026-11-20');assert.ok(r.body.total>=1);assert.equal(r.body.khoa.label,'2025–2028');assert.ok(r.body.khoa.total>=1);aggregates(r.body);
});
test('NQTT2 release server defaults stay dark until owner release (R7), env false kills each',()=>{
  const c=testConfig();assert.equal(c.nqBoard.enabled,false);assert.equal(c.nqLook.enabled,false);assert.equal(c.nqFlowers?.enabled,false);assert.equal(c.nqId.enabled,false);
  const on=testConfig({NQ_BOARD_ENABLED:'true',NQ_LOOK_ENABLED:'true',NQ_FLOWERS_ENABLED:'true'});for(const k of ['nqBoard','nqLook','nqFlowers'])assert.equal(on[k].enabled,true);
  const off=testConfig({NQ_BOARD_ENABLED:'false',NQ_LOOK_ENABLED:'false',NQ_FLOWERS_ENABLED:'false'});for(const k of ['nqBoard','nqLook','nqFlowers'])assert.equal(off[k].enabled,false);
  const example=fs.readFileSync(new URL('../.env.example',import.meta.url),'utf8');for(const key of ['NQ_BOARD_ENABLED','NQ_LOOK_ENABLED','NQ_FLOWERS_ENABLED','NQ_ID_ENABLED'])assert.match(example,new RegExp('^'+key+'=false$','m'));
});
test('NQTT2 off gate authenticates before body parsing; GET/HEAD dark and POST 503',async()=>{
  const off=await bootTestServer({INVITE_REQUIRED:'false',NQ_FLOWERS_ENABLED:'false'});
  try{const a=await guest(off);assert.equal((await fetch(off.game+'/v1/nq/flowers')).status,401);
    assert.deepEqual((await getJson(off.game+'/v1/nq/flowers',{headers:headers(a)})).body,{enabled:false});
    assert.equal((await fetch(off.game+'/v1/nq/flowers',{method:'HEAD',headers:headers(a)})).status,200);
    const r=await getJson(off.game+'/v1/nq/flowers',{method:'POST',headers:{...headers(a),'content-type':'application/json'},body:'{'});assert.equal(r.status,503);assert.equal(r.body.error,'nq_flowers_off');
  }finally{await off.app.stop();}
});
test('NQTT2 bearer and actor gate precede parsing and enabled response',async()=>{
  assert.equal((await fetch(s.game+'/v1/nq/flowers',{method:'POST',headers:{'content-type':'application/json'},body:'{'})).status,401);
  const a=await guest(s);await s.app.db.query("UPDATE accounts SET status='banned' WHERE id=$1",[a.account.id]);assert.equal((await read(a)).status,403);
});
test('NQTT2 strict request keys, teachers, current/alumni cohorts and query',async()=>{
  const a=await player();
  for(const body of [gift('unknown'),{...gift(),extra:1},{teacherId:'nq_t01'},{khoa:null},gift('nq_t01','2030–2033'),gift('nq_t01','bad'),gift('nq_t01',0)]){clock+=6000;assert.equal((await send(a,body)).status,400);}
  for(const query of ['?extra=1','?khoa=2030-2033','?khoa=x','?khoa=','?khoa=1990-1993&khoa=1990-1993']){clock+=1100;assert.equal((await read(a,query)).status,400,query);}
  clock+=6000;assert.equal((await send(a,gift('nq_t02','1990-1993'))).body.counted,true);
  clock+=1100;const r=await read(a,'?khoa='+encodeURIComponent('1990–1993'));assert.equal(r.status,200);assert.equal(r.body.khoa.label,'1990–1993');aggregates(r.body);assert.deepEqual(r.body.milestones,[100,500,1000]);
});
test('NQTT2 needs an active school session, including the ten metre fence margin (R8)',async()=>{
  const a=await guest(s);assert.equal((await send(a)).body.error,'not_at_school');
  const b=await player(),session=s.app.get('sessions').byAccount.get(b.account.id);const original={...session.entity};
  Object.assign(session.entity,{x:SITE.yard.centre.x+120,z:SITE.yard.centre.z});assert.equal((await send(b)).status,403);
  Object.assign(session.entity,original);session.state='limbo';assert.equal((await send(b)).status,403);session.state='active';
  const [edge]=POLY.map((p,i)=>{const q=POLY[(i+1)%POLY.length],dx=q[0]-p[0],dz=q[1]-p[1],length=Math.hypot(dx,dz);return {x:(p[0]+q[0])/2,z:(p[1]+q[1])/2,nx:-dz/length,nz:dx/length,length};}).sort((p,q)=>q.length-p.length);
  const sign=inSite(edge.x+edge.nx,edge.z+edge.nz)?-1:1;
  for(const [distance,status]of [[11,403],[9,200]]){clock+=6000;Object.assign(session.entity,{x:edge.x+sign*edge.nx*distance,z:edge.z+sign*edge.nz*distance});assert.equal(inSite(session.entity.x,session.entity.z),false);assert.equal((await send(b)).status,status,'fence margin '+distance);}
});
test('NQTT2 retries and another teacher/cohort count once per account/day (R8/R9)',async()=>{
  const a=await player('2025–2028'),first=await send(a);assert.equal(first.body.counted,true);
  const second=await send(a);assert.equal(second.body.counted,false);assert.equal(second.body.total,first.body.total);assert.equal(await rows(a),1);
  const other=await send(a,gift('nq_t04','1990–1993'));assert.equal(other.body.counted,false);assert.equal(other.body.total,first.body.total);assert.equal(await rows(a),1);
  clock+=1100;assert.equal((await read(a,'?khoa=2025-2028')).body.khoa.total,first.body.khoa.total);
});
test('NQTT2 concurrent requests increment totals exactly once',async()=>{
  const a=await player(),r=await Promise.all([send(a),send(a,gift('nq_t02'))]);assert.deepEqual(r.map(x=>x.body.counted).sort(),[false,true]);assert.equal(await rows(a),1);
});
test('NQTT2 server VN midnight determines day, never client input',async()=>{
  const a=await player();clock=Date.parse('2026-11-21T23:59:59+07:00');const first=await send(a);assert.equal(first.body.day,'2026-11-21');
  clock+=6000;const next=await send(a);assert.equal(next.body.day,'2026-11-22');assert.equal(next.body.counted,true);assert.equal(next.body.total,1);assert.equal(await rows(a),2);
});
test('NQTT2 totals cached at most five seconds, fresh after successful write',async()=>{
  const a=await player('2025–2028');clock+=10000;const before=(await read(a,'?khoa=2025-2028')).body;
  await s.app.db.query("UPDATE nq_flower_totals SET n=n+7 WHERE day=$1::date",[before.day]);
  clock+=1100;assert.equal((await read(a,'?khoa=2025-2028')).body.total,before.total);
  clock+=4000;assert.equal((await read(a,'?khoa=2025-2028')).body.total,before.total+7);
  const r=await send(a);clock+=1100;assert.equal((await read(a)).body.total,r.body.total);
});
test('NQTT2 read/post bursts return 429',async()=>{
  const a=await player(),reads=[],writes=[];for(let i=0;i<7;i++)reads.push((await read(a)).status);assert.deepEqual(reads,[200,200,200,200,200,200,429]);
  for(let i=0;i<5;i++)writes.push((await send(a)).status);assert.deepEqual(writes,[200,200,200,200,429]);
});
test('NQTT2 erase removes dedup rows without changing anonymous totals (R9)',async()=>{
  const a=await player();clock+=10000;await send(a);const before=(await s.app.db.query('SELECT * FROM nq_flower_totals ORDER BY day,khoa_label')).rows;
  await eraseAccount(s.app,a.account.id);assert.equal(await rows(a),0);assert.deepEqual((await s.app.db.query('SELECT * FROM nq_flower_totals ORDER BY day,khoa_label')).rows,before);
  const cols=(await s.app.db.query("SELECT column_name FROM information_schema.columns WHERE table_name='nq_flower_gifts' ORDER BY ordinal_position")).rows.map(r=>r.column_name);assert.deepEqual(cols,['account_id','day']);
});
test('NQTT2 reserved migration 250 is applied, unique, RLS enabled and PUBLIC revoked',async()=>{
  const list=listMigrations();assert.equal(new Set(list.map(x=>x.version)).size,list.length);assert.ok(list.some(x=>x.name==='250_nq_flowers.sql'));
  assert.deepEqual((await migrate(s.app.db)).applied,[]);
  for(const table of ['nq_flower_gifts','nq_flower_totals']){assert.equal((await s.app.db.one('SELECT relrowsecurity FROM pg_class WHERE relname=$1',[table])).relrowsecurity,true);assert.equal((await s.app.db.one('SELECT count(*)::int AS n FROM pg_class c CROSS JOIN LATERAL aclexplode(c.relacl) a WHERE c.relname=$1 AND a.grantee=0',[table])).n,0);}
});
test('NQTT2 four teacher ids match content; entire API image import walk is COPYed/whitelisted (R1)',async()=>{
  const api=await import('../src/api/nq_flowers.js'),root=new URL('../../',import.meta.url);
  assert.deepEqual([...api.TEACHER_IDS].sort(),JSON.parse(fs.readFileSync(new URL('content/nq/teachers.json',root))).teachers.map(t=>t.id).sort());
  const docker=fs.readFileSync(new URL('server/Dockerfile',root),'utf8'),ignore=fs.readFileSync(new URL('server/Dockerfile.dockerignore',root),'utf8');
  const copied=docker.split('\n').filter(x=>/^COPY (?!.*--from)/.test(x)).flatMap(x=>x.split(/\s+/).slice(1,-1)),seen=new Set();
  function walk(url){const rel=url.pathname.slice(root.pathname.length);if(seen.has(rel))return;seen.add(rel);assert.ok(copied.some(p=>p===rel||(p.endsWith('/')&&rel.startsWith(p))),rel+' must be COPYed');if(rel.startsWith('js/')||rel.startsWith('content/'))assert.ok(ignore.split('\n').some(p=>p==='!'+rel||(p.endsWith('/')&&('!'+rel).startsWith(p))),rel+' whitelist');if(!rel.endsWith('.js'))return;
    for(const m of fs.readFileSync(url,'utf8').matchAll(/(?:from\s*|new URL\()\s*['"]([^'"]+)['"]/g))if(m[1].startsWith('.')){const child=new URL(m[1],url);if(/\.(js|json)$/.test(child.pathname))walk(child);}}
  walk(new URL('server/src/api/nq_flowers.js',root));assert.ok(![...seen].some(p=>/js\/nq\/role\//.test(p)));
});
