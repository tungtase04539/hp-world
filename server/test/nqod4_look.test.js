import test, {before,after} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,post,connectPlayer} from './core_util.mjs';
import {S2C} from '../../js/shared/protocol.js';
import {AOI} from '../../js/shared/constants.js';
import {createRouter} from '../src/http/router.js';

let s,clock=Date.now();
before(async()=>{s=await bootTestServer({INVITE_REQUIRED:'false',NQ_LOOK_ENABLED:'true'});s.app.nowMs=()=>clock;});
after(async()=>{await s?.app.stop();});
const headers=a=>({authorization:'Bearer '+a.accessToken});
const send=(a,body)=>post(s,'/v1/nq/look',body,headers(a));
const read=(a,query='')=>getJson(s.game+'/v1/nq/look'+query,{headers:headers(a)});
const publicOnly=v=>assert.doesNotMatch(JSON.stringify(v),/account|nickname|gender|role|token|[0-9a-f]{8}-[0-9a-f]{4}-/i);

test('NQOD4 default OFF authenticates before parsing and never writes',async()=>{
  const off=await bootTestServer({INVITE_REQUIRED:'false'});
  try{
    const a=await guest(off);assert.equal((await fetch(off.game+'/v1/nq/look')).status,401);
    assert.deepEqual((await getJson(off.game+'/v1/nq/look',{headers:headers(a)})).body,{enabled:false,looks:[]});
    const r=await post(off,'/v1/nq/look',{look:'hs'},headers(a));assert.equal(r.status,503);assert.equal(r.body.error,'nq_look_off');
    assert.equal((await fetch(off.game+'/v1/nq/look',{method:'POST',headers:headers(a),body:'{'})).status,503);
    assert.equal((await fetch(off.game+'/v1/nq/look',{method:'HEAD',headers:headers(a)})).status,200);
  }finally{await off.app.stop();}
});
test('NQOD4 ON rejects unauthorized and exact schema/query violations',async()=>{
  assert.equal((await fetch(s.game+'/v1/nq/look',{method:'POST',body:'{'})).status,401);
  const a=await guest(s);
  for(const body of [{look:'bad'},{look:'hs',role:'student'},[],{},{look:1},{look:null}]){clock+=6000;const r=await send(a,body);assert.equal(r.status,400);assert.equal(r.body.error,'bad_request');}
  for(const q of ['?x=1','?look=hs','?x=1&x=2']){clock+=3000;assert.equal((await read(a,q)).status,400);}
  clock+=6000;assert.equal((await fetch(s.game+'/v1/nq/look',{method:'POST',headers:{...headers(a),'content-type':'application/json'},body:'{'})).status,400);
  clock+=6000;assert.equal((await fetch(s.game+'/v1/nq/look',{method:'POST',headers:{...headers(a),'content-type':'application/json'},body:JSON.stringify({look:'hs',padding:'x'.repeat(300)})})).status,413);
});
test('NQOD4 account limiters enforce POST .2/3 and GET .4/6',async()=>{
  const a=await guest(s),statuses=[];
  for(let i=0;i<4;i++)statuses.push((await send(a,{look:'hs'})).status);
  assert.deepEqual(statuses,[200,200,200,429]);clock+=5000;assert.equal((await send(a,{look:'cn'})).status,200);
  const reads=[];for(let i=0;i<7;i++)reads.push((await read(a)).status);assert.deepEqual(reads,[200,200,200,200,200,200,429]);
});
test('NQOD4 same look is idempotent, no active requester returns empty, none clears',async()=>{
  const a=await guest(s);for(let i=0;i<2;i++)assert.deepEqual((await send(a,{look:'cn'})).body,{enabled:true,look:'cn'});
  assert.deepEqual((await read(a)).body,{enabled:true,self:'cn',looks:[]});
  assert.deepEqual((await send(a,{look:'none'})).body,{enabled:true,look:'none'});assert.equal((await read(a)).body.self,'none');
});
test('NQOD4 real active sessions share look codes over AOI, self excluded, reconnect keeps look',async()=>{
  const a=await guest(s),b=await guest(s);
  await s.app.db.query('UPDATE characters SET pos_x=0,pos_z=0 WHERE account_id=$1',[b.account.id]);
  await s.app.db.query('UPDATE characters SET pos_x=3,pos_z=0 WHERE account_id=$1',[a.account.id]);
  let A,B;
  try{
    A=await connectPlayer(s,'Khach',{auth:a});B=await connectPlayer(s,'Khach',{auth:b});await A.c.op(S2C.SNAPSHOT,5000);await B.c.op(S2C.SNAPSHOT,5000);
    assert.equal((await send(a,{look:'hsw'})).status,200);assert.equal((await send(b,{look:'le'})).status,200);
    const r=await read(b);assert.deepEqual(r.body,{enabled:true,self:'le',looks:[{netId:A.welcome.netId,look:'hsw'}]});publicOnly(r.body);
    await A.c.close();clock+=3000;assert.deepEqual((await read(b)).body.looks,[]);
    A=await connectPlayer(s,'Khach',{auth:a});await A.c.op(S2C.SNAPSHOT,5000);clock+=3000;
    assert.deepEqual((await read(b)).body.looks,[{netId:A.welcome.netId,look:'hsw'}]);
  }finally{await A?.c.close();await B?.c.close();}
});

async function harness(){
  const url=new URL('../src/api/nq_look.js',import.meta.url);assert.ok(fs.existsSync(url),'HTTP look implementation required');
  const {register}=await import(url);let at=0;const sessions={byAccount:new Map()},services={sessions,chat:{isBanned:async()=>false},auth:{verifyAccess:async token=>({sub:token})}};
  const walked=[];services.social={sessionsNear(x,z,r,fn,ch){walked.push({x,z,r,ch});for(const session of sessions.byAccount.values())fn(session);}};
  const router=createRouter(),app={http:router,config:{nqLook:{enabled:true}},nowMs:()=>at,has:k=>k in services,get:k=>services[k],db:{one:async()=>({status:'active',age_band:'18+'})},bus:{on(){return ()=>{};}}};
  register(app);
  const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  const session=(i,x=0,z=0,channel=1)=>({accountId:id(i),netId:i,conn:{},state:'active',channel,entity:{netId:i,x,z}});
  async function req(i,method='GET',body){let result;const request={path:'/v1/nq/look',method,query:'',headers:{authorization:'Bearer '+id(i)},body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))};
    await router.handle(request,{sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});return result;
  }
  return {sessions,walked,session,req,id,advance:ms=>at+=ms};
}
test('NQOD4 nearest 128 only, exact projection, inactive/channel/radius/netId filters',async()=>{
  const h=await harness();h.sessions.byAccount.set(h.id(1),h.session(1));
  for(let i=2;i<=136;i++){const ss=h.session(i,137-i);h.sessions.byAccount.set(h.id(i),ss);assert.equal((await h.req(i,'POST',{look:i===136?'none':'cn'})).status,200);}
  const excluded=[h.session(150,AOI.RADIUS_MAX+.01),h.session(151,0,0,2),{...h.session(152),state:'limbo'},{...h.session(153),conn:null},{...h.session(154),netId:1.5},{...h.session(155),entity:null}];
  for(const ss of excluded){h.sessions.byAccount.set(ss.accountId,ss);await h.req(Number(ss.accountId.slice(-12)),'POST',{look:'le'});}
  const r=await h.req(1);assert.equal(r.status,200);assert.equal(r.body.looks.length,128);assert.deepEqual(r.body.looks[0],{netId:135,look:'cn'});assert.deepEqual(r.body.looks.at(-1),{netId:8,look:'cn'});publicOnly(r.body);
  assert.deepEqual(h.walked[0],{x:0,z:0,r:AOI.RADIUS_MAX,ch:1});
  for(const row of r.body.looks)assert.deepEqual(Object.keys(row).sort(),['look','netId']);
  h.sessions.byAccount.get(h.id(1)).state='limbo';assert.deepEqual((await h.req(1)).body.looks,[]);
});
test('NQOD4 lazy sweep keeps active and reconnecting wearers, expires offline after 30 minutes',async()=>{
  const h=await harness();h.sessions.byAccount.set(h.id(1),h.session(1));await h.req(1,'POST',{look:'hs'});await h.req(2,'POST',{look:'cn'});
  h.advance(29*60000);assert.equal((await h.req(2)).body.self,'cn');h.advance(2*60000);assert.equal((await h.req(2)).body.self,'none');assert.equal((await h.req(1)).body.self,'hs');
  h.sessions.byAccount.set(h.id(2),h.session(2));await h.req(2,'POST',{look:'cn'});h.advance(60000);h.sessions.byAccount.delete(h.id(2));h.advance(5*60000);h.sessions.byAccount.set(h.id(2),h.session(2));assert.equal((await h.req(2)).body.self,'cn');
});
test('NQOD4 bounded in-memory map admits no more than 20000 wearers',async()=>{
  const h=await harness();for(let i=1;i<=20000;i++)assert.equal((await h.req(i,'POST',{look:'hs'})).status,200);
  const r=await h.req(20001,'POST',{look:'cn'});assert.equal(r.status,503);assert.equal((await h.req(1)).body.self,'hs');
  assert.equal((await h.req(1,'POST',{look:'none'})).status,200);assert.equal((await h.req(20001,'POST',{look:'cn'})).status,200);
});
test('NQOD4 an offline same-look no-op does not refresh its retention time',async()=>{
  const h=await harness();await h.req(1,'POST',{look:'hs'});h.advance(29*60000);
  await h.req(1,'POST',{look:'hs'});h.advance(2*60000);assert.equal((await h.req(1)).body.self,'none');
});
