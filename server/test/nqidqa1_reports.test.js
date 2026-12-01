import test from 'node:test';
import assert from 'node:assert/strict';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/api/nq_id.js';
import {normalizeId} from '../src/api/nq_id_rules.js';

const NOW=Date.parse('2026-11-18T12:00:00+07:00');
const S={kind:'s',given:'An',khoa:'2024–2027'};
function fixture(){
  const id=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
  const sessions={byAccount:new Map()};
  for(let n=1;n<=8;n++)sessions.byAccount.set(id(n),{accountId:id(n),netId:n,conn:{},state:'active',channel:1,entity:{x:-250+n,z:280}}); // FB-NQID 19/11: inside the campus
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},chat:{isBanned:async()=>false},
    social:{sessionsNear(_x,_z,_r,fn){for(const s of sessions.byAccount.values())fn(s);}}};
  const http=createRouter(),admin=createRouter();
  let at=NOW;
  register({http,admin,config:{nqId:{enabled:true,reportN:3}},nowMs:()=>at,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'})},has:k=>k in services,get:k=>services[k]});
  async function req(n,method='GET',body,path='/v1/nq/id'){
    let result;
    await http.handle({path,query:'',method,ip:'127.0.0.1',headers:{authorization:'Bearer '+id(n),'content-type':'application/json'},
      body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))},
    {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  return {req,advance:()=>{at+=60000;},report:(viewer,target)=>req(viewer,'POST',{netId:target},'/v1/nq/id/report')};
}

test('NQIDQA1 three reports on one player never hide another player with the same given name',async()=>{
  const f=fixture();await f.req(1,'POST',S);await f.req(2,'POST',S);
  for(const viewer of [3,4,5])assert.equal((await f.report(viewer,1)).status,200);
  const rows=(await f.req(6)).body.ids;
  assert.equal(rows.find(r=>r.netId===1).given,undefined);
  assert.equal(rows.find(r=>r.netId===2).given,'An');
  assert.deepEqual((await f.req(1)).body.self,S,'reporting must not change the subject’s private identity');
});

test('NQIDQA1 reports on different people cannot combine into a global hold',async()=>{
  const f=fixture();await f.req(1,'POST',S);await f.req(2,'POST',S);
  await f.report(3,1);await f.report(4,1);await f.report(5,2);
  assert.deepEqual((await f.req(6)).body.ids.map(r=>r.given),['An','An']);
  assert.equal((await f.req(3)).body.ids.find(r=>r.netId===1).given,undefined);
  assert.equal((await f.req(3)).body.ids.find(r=>r.netId===2).given,'An');
});

test('NQIDQA1 repeated reports are one vote and the fourth request is rate limited',async()=>{
  const f=fixture();await f.req(1,'POST',S);
  for(let n=0;n<3;n++)assert.equal((await f.report(2,1)).status,200);
  assert.equal((await f.report(2,1)).status,429);
  assert.equal((await f.req(3)).body.ids[0].given,'An');
});

test('NQIDQA1 server accepts the founding cohort and rejects era/current-year violations',()=>{
  const norm=(khoa,kind='a')=>normalizeId({kind,khoa,...(kind==='s'?{given:'An'}:{name:'Nguyễn Văn An'})},{ageBand:'18+',nowMs:NOW});
  assert.equal(norm('1920–1923')?.khoa,'1920–1923');
  for(const khoa of ['1919–1922','1920–1925','1956–1958','1990–1994','2024–2027'])assert.equal(norm(khoa),null,khoa);
  for(const khoa of ['2023–2026','2027–2030','2024–2028'])assert.equal(norm(khoa,'s'),null,khoa);
  assert.equal(norm('2024–2027','s')?.given,'An');
});
