// FB-NQID: the cohort wall accepts only alumni once the server holds an identity.
// Real routers for /v1/nq/id and /v1/nq/board; the database is an in-memory double.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {register as registerId} from '../src/api/nq_id.js';
import {register as registerBoard} from '../src/api/nq_board.js';

const NOW=Date.parse('2026-11-20T08:00:00+07:00');
const templates=JSON.parse(fs.readFileSync(new URL('../../content/nq/board_templates.json',import.meta.url),'utf8'));
const tpl={o:templates.openers[0].id,t:templates.targets[0].id,w:templates.wishes[0].id};
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const STUDENT={kind:'s',given:'An',khoa:'2024–2027'},ALUMNA={kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
let serial=0;
const wall=(extra={})=>({surface:'wall',clientId:'fb-wall-'+(++serial),kind:'tpl',tpl,khoa:'1990–1993',...extra});
const board=()=>({surface:'board',clientId:'fb-board-'+(++serial),kind:'tpl',tpl,sig:'student'});

function fixture({nqId=true,withIdModule=true}={}){
  const rows=[];
  const services={sessions:{byAccount:new Map()},auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},
    chat:{isBanned:async()=>false},social:{sessionsNear(){}}};
  const q={async one(sql,args){
    if(/FROM accounts/.test(sql))return {id:args[0]};
    if(/client_id=\$3/.test(sql))return rows.find(r=>r.account===args[0]&&r.surface===args[1]&&r.client_id===args[2])??null;
    if(/count\(\*\)/.test(sql))return {n:rows.filter(r=>r.account===args[0]&&r.surface===args[1]&&r.day===args[2]).length};
    if(/INSERT INTO nq_board_entries/.test(sql)){
      const row={id:rows.length+1,account:args[0],surface:args[1],client_id:args[2],kind:args[3],tpl:JSON.parse(args[4]),text:args[5],sig:args[6],khoa:args[7],day:args[8],created_at:args[9]};
      rows.push(row);return row;
    }
    throw Error('unexpected sql '+sql);
  }};
  const http=createRouter(),admin=createRouter();
  const app={http,admin,config:{nqId:{enabled:nqId,reportN:3},nqBoard:{enabled:true},secrets:{adminToken:'fb-nqid-fixture'}},nowMs:()=>NOW,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'}),tx:fn=>fn(q),query:async()=>({rows:[]})},has:k=>k in services,get:k=>services[k]};
  // Same order as server/src/main.js: the board registers before the identity module.
  registerBoard(app);if(withIdModule)registerId(app);
  async function req(n,path,method,body){
    let result;
    await http.handle({path,query:'',method,ip:'127.0.0.1',headers:{authorization:'Bearer '+uuid(n),'content-type':'application/json'},
      body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))},
    {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  return {app,rows,id:(n,body)=>req(n,'/v1/nq/id','POST',body),clear:n=>req(n,'/v1/nq/id','DELETE'),post:(n,body)=>req(n,'/v1/nq/board','POST',body)};
}

test('FB-NQID a stored student identity cannot sign the cohort wall: 403 alumni_only, nothing written',async()=>{
  const f=fixture();assert.equal((await f.id(1,STUDENT)).status,200);
  const r=await f.post(1,wall());
  assert.equal(r.status,403);assert.equal(r.body.error,'alumni_only');
  assert.equal(f.rows.length,0);
  // The role check never outranks request validation, and never touches the thank-you board.
  assert.equal((await f.post(1,wall({khoa:'1919-1922'}))).status,400);
  assert.equal((await f.post(1,board())).status,200);
  assert.deepEqual(f.rows.map(r=>r.surface),['board']);
});

test('FB-NQID r2 every validation answer precedes the role answer',async()=>{
  const f=fixture();assert.equal((await f.id(1,STUDENT)).status,200);
  const bad=await f.post(1,wall({tpl:{o:'x',t:'y',w:'z'}}));
  assert.equal(bad.status,400,'unknown template');assert.equal(bad.body.error,'bad_request');
  const free=await f.post(1,{surface:'wall',clientId:'fb-wall-free',kind:'free',text:'xin chào',khoa:'1990–1993'});
  assert.equal(free.status,403);assert.equal(free.body.error,'free_text_not_allowed');
  const role=await f.post(1,wall());
  assert.equal(role.status,403);assert.equal(role.body.error,'alumni_only');
  assert.equal(f.rows.length,0);
});

test('FB-NQID a stored alumni identity signs the wall, with or without a shared name',async()=>{
  const f=fixture();
  assert.equal((await f.id(1,ALUMNA)).status,200);
  assert.equal((await f.id(2,{kind:'a',khoa:'1990–1993'})).status,200);
  for(const n of [1,2]){const r=await f.post(n,wall());assert.equal(r.status,200,JSON.stringify(r.body));assert.equal(r.body.entry.khoa,'1990–1993');}
  assert.equal(f.rows.length,2);
  assert.doesNotMatch(JSON.stringify(f.rows),/Tuyết/,'the wall row never receives the identity name');
});

test('FB-NQID the refusal follows the stored role: student, then alumnus, then cleared',async()=>{
  const f=fixture();
  await f.id(1,STUDENT);assert.equal((await f.post(1,wall())).status,403);
  await f.id(1,ALUMNA);assert.equal((await f.post(1,wall())).status,200);
  const g=fixture();
  await g.id(1,STUDENT);assert.equal((await g.post(1,wall())).status,403);
  assert.equal((await g.clear(1)).status,200);assert.equal((await g.post(1,wall())).status,200,'no stored identity: former rule');
});

test('FB-NQID without a stored identity, or with NQ_ID off, the wall behaves exactly as before',async()=>{
  const on=fixture();assert.equal((await on.post(7,wall())).status,200,'identities on, none stored for this account');
  const off=fixture({nqId:false});
  assert.equal((await off.id(1,STUDENT)).status,503,'identity writes are off');
  assert.equal(off.app.nqIdRole(uuid(1)),null);
  assert.equal((await off.post(1,wall())).status,200);
  const absent=fixture({withIdModule:false});
  assert.equal(absent.app.nqIdRole,undefined);
  assert.equal((await absent.post(1,wall())).status,200);
  // Daily limit and idempotent retry are unchanged.
  assert.equal((await on.post(7,wall())).status,409);
});

test('FB-NQID the role lookup exposes role and cohort only',async()=>{
  const f=fixture();await f.id(1,ALUMNA);
  assert.deepEqual(f.app.nqIdRole(uuid(1)),{kind:'a',khoa:'1990–1993'});
  assert.equal(f.app.nqIdRole(uuid(2)),null);
});
