import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,post} from './core_util.mjs';
import {SITE} from '../../js/nq/site.js';
import {listMigrations} from '../src/db/migrate.js';

const url=new URL('../src/api/nq_classphoto.js',import.meta.url);
const api=fs.existsSync(url)?await import(url):null;
const NOW=Date.parse('2026-11-20T07:00:00+07:00');
async function harness({enabled=true}={}) {
  assert.ok(api,'NQTT3 class-photo API must exist');
  let at=NOW;
  const sessions={byAccount:new Map()},blocks=new Set(),queries=[];
  const services={sessions,auth:{verifyAccess:async token=>({sub:token})},chat:{isBanned:async()=>false}};
  const http=createRouter(),app={http,config:{nqClassPhoto:{enabled}},nowMs:()=>at,has:k=>k in services,get:k=>services[k],
    db:{async one(sql,ids){if(sql.includes('social_blocks')){queries.push(sql);return blocks.has(ids[0]+':'+ids[1])||blocks.has(ids[1]+':'+ids[0])?{yes:1}:null;}return {status:'active',age_band:'18+'};}}};
  api.register(app);
  const account=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  const join=(i,dx=0,dz=0,channel=1)=>{const s={accountId:account(i),netId:i,channel,state:'active',conn:{},entity:{x:SITE.photo.x+dx,z:SITE.photo.z+dz}};sessions.byAccount.set(account(i),s);return s;};
  async function req(i,method='GET',body,{query='',auth=true,raw}={}) {
    let result;
    await http.handle({path:'/v1/nq/classphoto',method,query,headers:{authorization:auth?'Bearer '+account(i):'', 'content-type':'application/json'},
      body:async()=>Buffer.from(raw??(body===undefined?'':JSON.stringify(body)))},
    {sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    // Session UUIDs are allowed; private account UUIDs and identity keys are not.
    const serialized=JSON.stringify(result.body);
    for(const id of sessions.byAccount.keys())assert.ok(!serialized.includes(id));
    const scan=value=>{if(value&&typeof value==='object')for(const [k,v]of Object.entries(value)){assert.doesNotMatch(k,/account|name|token/i);scan(v);}};scan(result.body);
    return result;
  }
  const start=async(i=1)=>{join(i);const r=await req(i,'POST',{op:'start',pose:'wave'});assert.equal(r.status,200,JSON.stringify(r));return r.body.session.id;};
  return {app,sessions,blocks,queries,account,join,req,start,advance:ms=>at+=ms,now:()=>at};
}
test('NQTT3 HTTP wiring defaults dark, authenticates before parsing and can be enabled',async()=>{
  let s=await bootTestServer({INVITE_REQUIRED:'false'});
  try {let a=await guest(s),headers={authorization:'Bearer '+a.accessToken};
    assert.equal((await fetch(s.game+'/v1/nq/classphoto')).status,401);
    assert.deepEqual((await getJson(s.game+'/v1/nq/classphoto',{headers})).body,{enabled:false});
    assert.equal((await fetch(s.game+'/v1/nq/classphoto',{method:'POST',headers,body:'{'})).status,503);
    await s.app.stop();s=await bootTestServer({INVITE_REQUIRED:'false',NQ_CLASSPHOTO_ENABLED:'true'});
    a=await guest(s);headers={authorization:'Bearer '+a.accessToken};
    const ss={accountId:a.account.id,netId:900,conn:{},state:'active',channel:1,entity:{...SITE.photo}};
    s.app.get('sessions').byAccount.set(a.account.id,ss);
    const r=await post(s,'/v1/nq/classphoto',{op:'start',pose:'wave'},headers);assert.equal(r.status,200);assert.equal(r.body.session.self.slot,0);
    s.app.get('sessions').byAccount.delete(a.account.id);
  } finally {await s.app.stop();}
});
test('NQTT3 gates OFF, exact schemas, query, active session and server positions',async()=>{
  const h=await harness();h.join(1,20);
  assert.equal((await h.req(1,'POST',{op:'start',pose:'wave'})).body.error,'not_at_spot');
  assert.equal((await h.req(2,'POST',{op:'start',pose:'wave'})).status,403);
  for(const body of [{op:'start',pose:'bad'},{op:'start',pose:'wave',x:SITE.photo.x},{op:'join',id:'bad',pose:'wave'},{op:'leave',id:'bad'},[],null]){h.advance(2000);assert.equal((await h.req(1,'POST',body)).status,400);}
  assert.equal((await h.req(1,'GET',undefined,{query:'x=1'})).status,400);
  const off=await harness({enabled:false});assert.equal((await off.req(1,'POST',undefined,{auth:false,raw:'{'})).status,401);
  assert.deepEqual((await off.req(1)).body,{enabled:false});assert.equal((await off.req(1,'POST',undefined,{raw:'{'})).status,503);
});
test('NQTT3 start conflicts, 8m distance, channel isolation, join order and idempotent poses',async()=>{
  const h=await harness(),id=await h.start();h.join(2,1);h.join(3,8.01);h.join(4,0,0,2);
  const conflict=await h.req(2,'POST',{op:'start',pose:'clap'});assert.equal(conflict.status,409);assert.equal(conflict.body.id,id);
  assert.equal((await h.req(3,'POST',{op:'join',id,pose:'wave'})).status,403);
  assert.equal((await h.req(4,'POST',{op:'join',id,pose:'wave'})).status,403);
  assert.deepEqual((await h.req(4)).body.nearby,[]);
  assert.equal((await h.req(2)).body.nearby[0].count,1);
  let r=await h.req(2,'POST',{op:'join',id,pose:'clap'});assert.deepEqual(r.body.session.self,{slot:1,pose:'clap'});
  r=await h.req(2,'POST',{op:'join',id,pose:'wave'});assert.equal(r.body.session.participants.length,2);assert.equal(r.body.session.self.pose,'wave');
  h.join(1,30);h.join(5,1);assert.equal((await h.req(5,'POST',{op:'join',id,pose:'wave'})).status,403);
});
test('NQTT3 max12, leave compacts slots and host leaving cancels',async()=>{
  const h=await harness(),id=await h.start();for(let i=2;i<=13;i++){h.join(i);const r=await h.req(i,'POST',{op:'join',id,pose:'wave'});assert.equal(r.status,i===13?409:200);if(i===13)assert.equal(r.body.error,'full');}
  await h.req(5,'POST',{op:'leave',id});const r=await h.req(13,'POST',{op:'join',id,pose:'clap'});assert.deepEqual(r.body.session.participants.map(p=>p.slot),Array.from({length:12},(_,i)=>i));
  await h.req(1,'POST',{op:'leave',id});assert.equal((await h.req(2)).body.session,null);
});
test('NQTT3 both block directions refuse generically; host kick and shoot recheck later joiners',async()=>{
  const h=await harness(),id=await h.start();h.join(2);h.join(3);
  for(const [a,b]of [[1,2],[2,1]]){h.blocks.add(h.account(a)+':'+h.account(b));const r=await h.req(2,'POST',{op:'join',id,pose:'wave'});assert.equal(r.status,403);assert.equal(r.body.error,'cannot_join');h.blocks.clear();}
  await h.req(2,'POST',{op:'join',id,pose:'wave'});await h.req(3,'POST',{op:'join',id,pose:'clap'});
  assert.equal((await h.req(2,'POST',{op:'kick',id,netId:3})).status,403);
  assert.equal((await h.req(1,'POST',{op:'kick',id,netId:3})).body.session.participants.length,2);
  h.blocks.add(h.account(2)+':'+h.account(1));const r=await h.req(1,'POST',{op:'shoot',id});assert.deepEqual(r.body.session.participants.map(p=>p.netId),[1]);
  assert.ok(h.queries.every(sql=>sql.includes("kind='block'")&&sql.includes('target_id=$2')&&sql.includes('target_id=$1')));
});
test('NQTT3 concurrent joins serialize block checks, and a host leaving after shot preserves other captures',async()=>{
  const h=await harness(),id=await h.start();h.join(2);h.join(3);h.blocks.add(h.account(2)+':'+h.account(3));
  const results=await Promise.all([h.req(2,'POST',{op:'join',id,pose:'wave'}),h.req(3,'POST',{op:'join',id,pose:'clap'})]);
  assert.deepEqual(results.map(r=>r.status),[200,403]);
  await h.req(1,'POST',{op:'shoot',id});h.advance(5000);await h.req(1,'POST',{op:'leave',id});
  const other=(await h.req(2)).body.session;assert.equal(other.id,id);assert.deepEqual(other.participants,[{netId:2,pose:'wave',slot:1}]);
});
test('NQTT3 nearby discovery returns at most three open sessions and excludes closed channels',async()=>{
  const h=await harness();
  const ids=[];for(let i=1;i<=4;i++){ids.push(await h.start(i));h.sessions.byAccount.get(h.account(i)).entity.x+=20;}
  for(let i=1;i<=4;i++)h.sessions.byAccount.get(h.account(i)).entity={...SITE.photo};
  h.join(10);assert.equal((await h.req(10)).body.nearby.length,3);
  h.join(11,0,0,2);assert.deepEqual((await h.req(11)).body.nearby,[]);
  await h.req(1,'POST',{op:'shoot',id:ids[0]});await h.req(2,'POST',{op:'shoot',id:ids[1]});assert.equal((await h.req(10)).body.nearby.length,2);
});
test('NQTT3 host shoot, auto shoot, closed joins, post-join blocks and lazy sweep',async()=>{
  const h=await harness(),id=await h.start();h.join(2);await h.req(2,'POST',{op:'join',id,pose:'wave'});
  assert.equal((await h.req(2,'POST',{op:'shoot',id})).status,403);
  let r=await h.req(1,'POST',{op:'shoot',id});assert.equal(r.body.session.shootAt,h.now()+5000);
  const scheduled=r.body.session.shootAt;r=await h.req(1,'POST',{op:'shoot',id});assert.equal(r.body.session.shootAt,scheduled);
  h.join(3);assert.equal((await h.req(3,'POST',{op:'join',id,pose:'wave'})).status,409);
  h.advance(65001);assert.equal((await h.req(1)).body.session,null);
  const q=await harness(),auto=await q.start();q.join(2);await q.req(2,'POST',{op:'join',id:auto,pose:'wave'});q.blocks.add(q.account(1)+':'+q.account(2));q.advance(20001);
  r=await q.req(1);assert.equal(r.body.session.shootAt,NOW+25000);assert.equal(r.body.session.participants.length,1);
  q.advance(120000);assert.equal((await q.req(1)).body.session,null);
});
test('NQTT3 rate limits read 1/5, post .5/6, start1/min and nearby cap3',async()=>{
  const h=await harness();h.join(1);const reads=[];for(let i=0;i<6;i++)reads.push((await h.req(1)).status);assert.deepEqual(reads,[200,200,200,200,200,429]);
  const writes=[];for(let i=0;i<7;i++)writes.push((await h.req(2,'POST',{})).status);assert.deepEqual(writes,[400,400,400,400,400,400,429]);
  const id=await h.start(3);await h.req(3,'POST',{op:'leave',id});assert.equal((await h.req(3,'POST',{op:'start',pose:'wave'})).status,429);
  h.advance(60001);assert.equal((await h.req(3,'POST',{op:'start',pose:'wave'})).status,200);
});
test('NQTT3 store cap500 and two minute retention, one session per account',async()=>{
  const h=await harness();for(let i=1;i<=500;i++){h.join(i,0,0,i);assert.equal((await h.req(i,'POST',{op:'start',pose:'wave'})).status,200);}
  h.join(501,0,0,501);assert.equal((await h.req(501,'POST',{op:'start',pose:'wave'})).body.error,'nq_classphoto_full');
  h.advance(120001);assert.equal((await h.req(501,'POST',{op:'start',pose:'wave'})).status,200);
});
test('NQTT3 production image import walk and merged migration versions',()=>{
  assert.ok(api);const root=new URL('../../',import.meta.url),docker=fs.readFileSync(new URL('server/Dockerfile',root),'utf8'),ignore=fs.readFileSync(new URL('server/Dockerfile.dockerignore',root),'utf8');
  const copied=docker.split('\n').filter(s=>/^COPY (?!.*--from)/.test(s)).flatMap(s=>s.split(/\s+/).slice(1,-1)),seen=new Set();
  function walk(u){const rel=u.pathname.slice(root.pathname.length);if(seen.has(rel))return;seen.add(rel);assert.ok(copied.some(p=>p===rel||(p.endsWith('/')&&rel.startsWith(p))),rel+' missing COPY');
    if(!rel.startsWith('server/'))assert.ok(ignore.split('\n').some(p=>p==='!'+rel||(p.endsWith('/')&&('!'+rel).startsWith(p))),rel+' missing whitelist');
    for(const m of fs.readFileSync(u,'utf8').matchAll(/(?:from\s*|import\s*)['"]([^'"]+)['"]/g))if(m[1].startsWith('.'))walk(new URL(m[1],u));}
  walk(url);assert.ok(seen.has('js/nq/site.js'));const migrations=listMigrations();assert.equal(new Set(migrations.map(m=>m.version)).size,migrations.length);
});
