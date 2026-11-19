import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {bootTestServer,getJson} from './helpers/client.mjs';
import {guest,post,connectPlayer} from './core_util.mjs';
import {parseName,parseGiven,compileNamePolicy} from '../../js/shared/person_name.js';
import {parseKhoa} from '../../js/shared/school_year.js';
import {checkBoardText} from '../../js/shared/board_text.js';
import {AOI} from '../../js/shared/constants.js';
import {S2C} from '../../js/shared/protocol.js';
const load=async p=>fs.existsSync(new URL(p,import.meta.url))?import(p):null;
const api=await load('../src/api/nq_id.js'),rules=await load('../src/api/nq_id_rules.js');
const policy=compileNamePolicy(JSON.parse(fs.readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url))));
const templates=JSON.parse(fs.readFileSync(new URL('../../content/nq/board_templates.json',import.meta.url)));
const cases=JSON.parse(fs.readFileSync(new URL('../../tests/shared/fixtures/name_cases.json',import.meta.url)));
const moderate=s=>checkBoardText(s,{freeSay:true,schoolNames:templates.schoolNames});
const NOW=Date.parse('2026-11-14T12:00:00+07:00');
const CAMPUS={x:-280,z:280};
const S={kind:'s',given:'An',khoa:'2024–2027'},A={kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'};
async function harness({enabled=true,band='18+',reportN=3,chat=true}={}){
  assert.ok(api,'NQNAMENET HTTP implementation required');let at=NOW;
  const sessions={byAccount:new Map()},bands=new Map(),blocks=new Map(),logs=[],walked=[],listeners=new Map();
  const services={sessions,auth:{verifyAccess:async token=>({sub:token})},playtime:{blocked:async()=>({blocked:false})}};
  services.chat={isBanned:async()=>false,...(chat?{blocks:id=>blocks.get(id)}:{})};
  services.social={sessionsNear(x,z,r,fn,ch){walked.push({x,z,r,ch});for(const s of sessions.byAccount.values())fn(s);}};
  const log={error:(...v)=>logs.push(v)};
  const http=createRouter({log}),admin=createRouter({log,auth:{admin:r=>r.headers.authorization==='Bearer fixture-admin'}});
  // ADMIN1 19/11: hold-by-default is now behind NQ_ID_REVIEW_HOLD (default off); these tests cover the knob ON.
  const app={http,admin,config:{nqId:{enabled,reportN,reviewHold:true},secrets:{adminToken:'fixture-admin'}},nowMs:()=>at,
    db:{one:async(sql,[id])=>({status:'active',age_band:bands.has(id)?bands.get(id):band})},
    has:k=>k in services,get:k=>services[k],bus:{on(k,fn){listeners.set(k,fn);return ()=>listeners.delete(k);}}};
  api.register(app);
  const id=i=>'00000000-0000-4000-8000-'+String(i).padStart(12,'0');
  // FB-NQID 19/11: identities exist only inside the campus, so the fixture stands in the yard
  // (half-metre steps keep 135 distinct distances inside the school polygon).
  const session=(i,x=0,z=0,channel=1)=>({accountId:id(i),netId:i,conn:{},state:'active',channel,entity:{x:CAMPUS.x+x/2,z:CAMPUS.z+z/2}});
  async function req(i,method='GET',body,path='/v1/nq/id',headers={},raw){let result;const router=path.startsWith('/admin/')?admin:http;
    const request={path:path.split('?')[0],query:path.split('?')[1]??'',method,ip:'127.0.0.1',headers:{host:'localhost',authorization:'Bearer '+id(i),'content-type':'application/json',...headers},
      body:async()=>Buffer.from(raw??(body===undefined?'':JSON.stringify(body)))};
    await router.handle(request,{sent:false,aborted:false,send(status,headers,text){this.sent=true;result={status,body:text?JSON.parse(text):null};}});return result;}
  const join=(i,...args)=>sessions.byAccount.set(id(i),session(i,...args));
  return {app,sessions,services,bands,blocks,logs,walked,listeners,id,session,join,req,advance:ms=>at+=ms,stats:()=>app.nqIdStats()};
}
test('NQNAMENET rules use shared policy and exact canonical wire, fail closed by age',async()=>{
  assert.ok(rules,'NQNAMENET shared rules required');
  const {NQ_RULES}=await import('../../js/nq/role/identity.js');assert.deepEqual(rules.NQ_ID_RULES,NQ_RULES);
  assert.deepEqual(rules.NQ_ID_POLICY,{student:'given',alumni:'full',alumniOptOut:true,under18:'given'});
  const norm=(body,...bands)=>rules.normalizeId(body,{ageBand:bands.length?bands[0]:'18+',nowMs:NOW});
  assert.deepEqual(norm(S),S);assert.deepEqual(norm(A),A);assert.deepEqual(norm({kind:'a',khoa:A.khoa}),{kind:'a',khoa:A.khoa});
  for(const band of ['u12','12-13','14-15','16-17',null,undefined,'bad'])assert.deepEqual(norm(A,band),{kind:'a',given:'Tuyết',khoa:A.khoa});
  for(const body of [{...S,name:'Nguyễn Văn An'},{...S,extra:1},{kind:'s',khoa:S.khoa},{...A,given:'Tuyết'},{kind:'a',given:'Tuyết',khoa:A.khoa},{...A,name:A.name.toLowerCase()},{...S,khoa:'2024-2027'},null,[]])assert.equal(norm(body),null);
});
test('NQNAMENET parity covers 200 names including fixture, apostrophe, NFD and evasion',async()=>{
  assert.ok(rules);const names=[...cases.allowed,...cases.blocked,...cases.format.map(x=>x.input),...cases.allowed.map(x=>x.normalize('NFD'))];assert.ok(names.length>=200);
  for(const value of names){const p=parseName(value,{policy,moderate});assert.equal(rules.checkName(value),!!(p.ok&&p.name===value));
    assert.equal(rules.normalizeId({kind:'a',name:value,khoa:A.khoa},{ageBand:'18+',nowMs:NOW})!==null,!!(p.ok&&p.name===value));}
  for(const value of ['Admin','Đm','Thầy','Mod','An',"H'Bia",'an','An An']){const p=parseGiven(value,{policy,moderate});assert.equal(rules.checkGiven(value),!!(p.ok&&p.name===value));}
});
test('NQNAMENET khoa parity 1915–2035 spans 2–5 at all VN calendar boundaries',()=>{
  assert.ok(rules);const times=['2026-09-04T23:59:00+07:00','2026-09-05T00:00:00+07:00','2026-05-31T23:59:00+07:00','2026-06-01T00:00:00+07:00'].map(Date.parse);
  for(let start=1915;start<=2035;start++)for(let span=2;span<=5;span++)for(const at of times)for(const [kind,role]of [['s','student'],['a','alumni']]){
    const khoa=`${start}–${start+span}`;assert.deepEqual(rules.checkKhoaWire(khoa,kind,at),parseKhoa(khoa,at,role,rules.NQ_ID_RULES));}
});
test('NQNAMENET OFF authenticates before malformed body, reads dark and writes 503',async()=>{
  const h=await harness({enabled:false});assert.equal((await h.req(1,'POST',undefined,undefined,{authorization:''},'{')).status,401);
  assert.deepEqual((await h.req(1)).body,{enabled:false,ids:[]});assert.equal((await h.req(1,'HEAD')).status,200);
  for(const [method,path]of [['POST','/v1/nq/id'],['DELETE','/v1/nq/id'],['POST','/v1/nq/id/report']]){const r=await h.req(1,method,undefined,path,{},'{');assert.equal(r.status,503);assert.equal(r.body.error,'nq_id_off');}
});
test('NQNAMENET HTTP rejects exact schema, fixtures, givens, bad cohorts and body limits',async()=>{
  const h=await harness();
  for(const value of [...cases.blocked,...cases.format.map(x=>x.input),'nguyễn văn an']){h.advance(6000);const r=await h.req(1,'POST',{...A,name:value});assert.equal(r.status,400);assert.deepEqual(r.body,{error:'bad_request'});}
  for(const value of cases.allowed){const p=parseName(value,{policy,moderate});h.advance(6000);assert.equal((await h.req(1,'POST',{...A,name:p.name})).status,200);}
  for(const body of [{...S,name:'Nguyễn Văn An'},...['Admin','Đm','Thầy','Mod'].map(given=>({...S,given})),...['2024-2027','2023–2026','2027–2030','2024–2028'].map(khoa=>({...S,khoa})),...['1919–1922','1960–1962','2024–2027'].map(khoa=>({...A,khoa}))]){h.advance(6000);assert.equal((await h.req(1,'POST',body)).status,400);}
  h.advance(6000);assert.equal((await h.req(1,'POST',{...S,padding:'x'.repeat(300)})).status,413);h.advance(6000);assert.equal((await h.req(1,'POST',null,undefined,{},'{')).status,400);
  h.advance(3000);assert.equal((await h.req(1,'GET',undefined,'/v1/nq/id?name=anything')).status,400);
});
test('NQNAMENET POST and DELETE share .2/3 limiter, GET .4/6, no-op leaves no growth',async()=>{
  const h=await harness();const writes=[];for(const method of ['POST','POST','DELETE','DELETE'])writes.push((await h.req(1,method,method==='POST'?S:undefined)).status);assert.deepEqual(writes,[200,200,200,429]);
  const reads=[];for(let i=0;i<7;i++)reads.push((await h.req(2)).status);assert.deepEqual(reads,[200,200,200,200,200,200,429]);
  h.advance(6000);await h.req(1,'POST',S);h.advance(6000);await h.req(1,'POST',S);assert.equal(h.stats().rows,1);
  assert.deepEqual((await h.req(1)).body,{enabled:true,self:S,ids:[]});h.advance(6000);assert.deepEqual((await h.req(1,'DELETE')).body,{enabled:true,self:null});h.advance(6000);assert.equal((await h.req(1,'DELETE')).status,200);
});
test('NQNAMENET adult full, unknown/minor given, share-off sends no name',async()=>{
  const h=await harness();for(const [i,band]of [[1,'18+'],[2,null],[3,'16-17']]){h.bands.set(h.id(i),band);const r=await h.req(i,'POST',A);assert.deepEqual(r.body.self,i===1?A:{kind:'a',given:'Tuyết',khoa:A.khoa});}
  const r=await h.req(4,'POST',{kind:'a',khoa:A.khoa});assert.deepEqual(r.body.self,{kind:'a',khoa:A.khoa});
});
test('NQNAMENET nearest 128 excludes self offline channel radius malformed and both block directions',async()=>{
  const h=await harness();h.join(1);for(let i=2;i<=136;i++){h.join(i,137-i);await h.req(i,'POST',S);}
  h.blocks.set(h.id(1),new Set([h.id(135)]));h.blocks.set(h.id(134),new Set([h.id(1)]));
  for(const ss of [{...h.session(150),entity:{x:CAMPUS.x+AOI.RADIUS_MAX+.01,z:CAMPUS.z}},h.session(151,0,0,2),{...h.session(152),state:'limbo'},{...h.session(153),conn:null},{...h.session(154),netId:1.5},{...h.session(155),entity:null}]){h.sessions.byAccount.set(ss.accountId,ss);await h.req(Number(ss.accountId.slice(-12)),'POST',S);}
  const r=await h.req(1);assert.equal(r.body.ids.length,128);assert.deepEqual(r.body.ids[0],{netId:136,...S});assert.ok(!r.body.ids.some(x=>[1,134,135,150,151,152,153,154,155].includes(x.netId)));assert.deepEqual(Object.keys(r.body).sort(),['enabled','ids','self']);
  assert.deepEqual(h.walked[0],{x:CAMPUS.x,z:CAMPUS.z,r:AOI.RADIUS_MAX,ch:1});for(const x of r.body.ids)assert.deepEqual(Object.keys(x).sort(),['given','khoa','kind','netId']);
  h.sessions.byAccount.get(h.id(1)).state='limbo';h.advance(3000);assert.deepEqual((await h.req(1)).body.ids,[]);
  const noBlocks=await harness({chat:false});noBlocks.join(1);noBlocks.join(2,3);await noBlocks.req(2,'POST',S);assert.equal((await noBlocks.req(1)).body.ids.length,1);
});
test('NQNAMENET reports hide only for requester, distinct N holds, self unchanged, name change fresh',async()=>{
  const h=await harness();for(let i=1;i<=5;i++)h.join(i,i);await h.req(1,'POST',S);
  assert.equal((await h.req(2,'POST',{netId:999},'/v1/nq/id/report')).status,404);
  assert.equal((await h.req(2,'POST',{netId:1,reason:'x'},'/v1/nq/id/report')).status,400);
  assert.equal((await h.req(3,'POST',{netId:1,padding:'x'.repeat(65)},'/v1/nq/id/report')).status,413);
  h.advance(60000);for(let j=0;j<3;j++)assert.deepEqual((await h.req(2,'POST',{netId:1},'/v1/nq/id/report')).body,{ok:true});
  assert.deepEqual((await h.req(2)).body.ids,[{netId:1,kind:'s',khoa:S.khoa}]);assert.equal((await h.req(5)).body.ids[0].given,'An');assert.equal(h.stats().held,0);
  await h.req(3,'POST',{netId:1},'/v1/nq/id/report');await h.req(4,'POST',{netId:1},'/v1/nq/id/report');assert.equal(h.stats().held,1);
  h.advance(3000);assert.equal((await h.req(5)).body.ids[0].given,undefined);assert.deepEqual((await h.req(1)).body.self,S);
  h.advance(6000);await h.req(1,'POST',{...S,given:'Bình'});h.advance(3000);assert.equal((await h.req(5)).body.ids[0].given,'Bình');
  h.blocks.set(h.id(2),new Set([h.id(1)]));h.advance(60000);assert.equal((await h.req(2,'POST',{netId:1},'/v1/nq/id/report')).status,404);
});
test('NQNAMENET admin auth, reserved review, allow immunity, deny account/hash and no public text',async()=>{
  const h=await harness();for(let i=1;i<=5;i++)h.join(i,i);await h.req(1,'POST',{...A,name:'Nguyễn Văn Linh'});
  assert.equal(h.stats().reports,1);assert.equal((await h.req(2)).body.ids[0].name,undefined,'FB-NQID round 2: a queued name is hidden until an admin allows it');
  assert.equal((await h.req(1,'GET',undefined,'/admin/api/nq/id/reports',{authorization:''})).status,401);
  assert.equal((await h.req(1,'POST',{hash:'a',action:'deny'},'/admin/api/nq/id/review',{authorization:''})).status,401);
  const admin={authorization:'Bearer fixture-admin'};let reports=(await h.req(1,'GET',undefined,'/admin/api/nq/id/reports',admin)).body.reports;
  assert.equal(reports.length,1);const hash=reports[0].hash;assert.match(hash,/^[a-f0-9]{12}$/);assert.ok(reports[0].row.name);
  for(const i of [2,3,4])await h.req(i,'POST',{netId:1},'/v1/nq/id/report');assert.equal(h.stats().held,1);
  assert.equal((await h.req(1,'POST',{hash,action:'allow'},'/admin/api/nq/id/review',admin)).status,200);h.advance(60000);
  for(const i of [2,3,4])await h.req(i,'POST',{netId:1},'/v1/nq/id/report');assert.equal(h.stats().held,0);assert.ok((await h.req(5)).body.ids[0].name);
  assert.equal((await h.req(1,'POST',{hash,action:'deny'},'/admin/api/nq/id/review',admin)).status,200);h.advance(6000);
  assert.equal((await h.req(1,'POST',{...A,name:'Nguyễn Văn Linh'})).status,400);h.advance(3000);assert.equal((await h.req(5)).body.ids[0].name,undefined);
  assert.equal((await h.req(1,'POST',{...A,name:'Lê Minh Tuấn'})).status,200);assert.deepEqual(Object.keys(h.stats()).sort(),['held','pending','reports','rows']);assert.deepEqual(h.logs,[]);
});
test('NQNAMENET bounded store, disconnect never served, lazy sweep and restart empty',async()=>{
  const h=await harness();h.join(1);h.join(2,3);await h.req(2,'POST',S);assert.equal((await h.req(1)).body.ids.length,1);
  h.sessions.byAccount.get(h.id(2)).state='limbo';h.advance(3000);assert.deepEqual((await h.req(1)).body.ids,[]);
  h.advance(31*60000);assert.equal((await h.req(2)).body.self,null);assert.deepEqual((await (await harness()).req(2)).body,{enabled:true,self:null,ids:[]});
  const cap=await harness();for(let i=1;i<=20000;i++)assert.equal((await cap.req(i,'POST',S)).status,200);
  assert.equal((await cap.req(20001,'POST',S)).status,503);cap.advance(6000);await cap.req(1,'DELETE');assert.equal((await cap.req(20001,'POST',S)).status,200);
});
test('NQNAMENET actual HTTP/WS and admin extension are wired after look',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false',NQ_ID_ENABLED:'true'});let a,b;
  try{const authA=await guest(s),authB=await guest(s),headers=x=>({authorization:'Bearer '+x.accessToken});
    await s.app.db.query('UPDATE characters SET pos_x=-230,pos_z=285 WHERE account_id=$1',[authB.account.id]);await s.app.db.query('UPDATE characters SET pos_x=-227,pos_z=285 WHERE account_id=$1',[authA.account.id]);
    a=await connectPlayer(s,'Khach',{auth:authA});b=await connectPlayer(s,'Khach',{auth:authB});await a.c.op(S2C.SNAPSHOT,5000);await b.c.op(S2C.SNAPSHOT,5000);
    assert.equal((await post(s,'/v1/nq/id',S,headers(authA))).status,200);const r=await getJson(s.game+'/v1/nq/id',{headers:headers(authB)});assert.deepEqual(r.body.ids,[{netId:a.welcome.netId,...S}]);
    assert.equal((await fetch(s.admin+'/admin/api/nq/id/reports')).status,401);await a.c.close();await new Promise(r=>setTimeout(r,50));
    assert.deepEqual((await getJson(s.game+'/v1/nq/id',{headers:headers(authB)})).body.ids,[]);
  }finally{await a?.c.close();await b?.c.close();await s.app.stop();}
});
test('NQNAMENET image imports all dependencies using only the two authorized COPY additions',()=>{
  assert.ok(api);const root=new URL('../../',import.meta.url),docker=fs.readFileSync(new URL('server/Dockerfile',root),'utf8');
  const copied=docker.split('\n').filter(x=>/^COPY (?!.*--from)/.test(x)).flatMap(x=>x.split(/\s+/).slice(1,-1));const seen=new Set();
  function walk(url){const rel=url.pathname.slice(root.pathname.length);if(seen.has(rel))return;seen.add(rel);assert.ok(copied.some(p=>p===rel||(p.endsWith('/')&&rel.startsWith(p))),rel+' must be COPYed');
    const src=fs.readFileSync(url,'utf8');for(const match of src.matchAll(/(?:from\s*|new URL\()\s*['"]([^'"]+)['"]/g)){if(!match[1].startsWith('.'))continue;const child=new URL(match[1],url);if(child.pathname.endsWith('.json')){const r=child.pathname.slice(root.pathname.length);assert.ok(copied.some(p=>p===r||(p.endsWith('/')&&r.startsWith(p))),r);}else if(child.pathname.endsWith('.js'))walk(child);}}
  walk(new URL('server/src/api/nq_id_rules.js',root));assert.ok(![...seen].some(x=>x.startsWith('js/nq/role/')));
  for(const p of ['server/src/api/nq_id.js','server/src/api/nq_id_rules.js'])assert.doesNotMatch(fs.readFileSync(new URL(p,root),'utf8'),/console\.|\blog\s*\(/);
});
test('NQNAMENET default OFF and real admin transport preserve auth and dark-before-body gates',async()=>{
  const s=await bootTestServer({INVITE_REQUIRED:'false',ADMIN_TOKEN:'nqnamenet-fixture-admin-only-0001'});
  try{const a=await guest(s),headers={authorization:'Bearer '+a.accessToken};
    assert.deepEqual((await getJson(s.game+'/v1/nq/id',{headers})).body,{enabled:false,ids:[]});
    assert.equal((await fetch(s.game+'/v1/nq/id',{method:'POST',headers,body:'{'})).status,503);
    assert.equal((await fetch(s.game+'/v1/nq/id',{method:'DELETE',headers})).status,503);
    assert.equal((await fetch(s.game+'/v1/nq/id',{method:'HEAD',headers})).status,200);
    assert.equal((await getJson(s.admin+'/admin/api/nq/id/reports',{headers:{authorization:'Bearer nqnamenet-fixture-admin-only-0001'}})).status,200);
  }finally{await s.app.stop();}
});
test('NQNAMENET a personal report targets one account even when two people share a given name',async()=>{
  const h=await harness();for(let i=1;i<=4;i++)h.join(i,i);await h.req(1,'POST',S);await h.req(3,'POST',S);
  await h.req(2,'POST',{netId:1},'/v1/nq/id/report');const r=(await h.req(2)).body.ids;
  assert.equal(r.find(x=>x.netId===1).given,undefined);assert.equal(r.find(x=>x.netId===3).given,'An');
  await h.req(4,'POST',{netId:3},'/v1/nq/id/report');const r4=(await h.req(4)).body.ids;
  assert.equal(r4.find(x=>x.netId===3).given,undefined);assert.equal(r4.find(x=>x.netId===1).given,'An');
});
test('NQNAMENET no-op does not renew offline retention and report N is configurable',async()=>{
  const h=await harness({reportN:2});await h.req(1,'POST',S);h.advance(29*60000);await h.req(1,'POST',S);h.advance(2*60000);assert.equal((await h.req(1)).body.self,null);
  for(let i=1;i<=4;i++)h.join(i,i);await h.req(1,'POST',S);await h.req(2,'POST',{netId:1},'/v1/nq/id/report');assert.equal(h.stats().held,0);await h.req(3,'POST',{netId:1},'/v1/nq/id/report');assert.equal(h.stats().held,1);assert.equal((await h.req(4)).body.ids[0].given,undefined);
});
test('NQNAMENET live age lowering immediately removes a previously adult full name and its review text',async()=>{
  const h=await harness();h.join(1);h.join(2,3);await h.req(1,'POST',{...A,name:'Nguyễn Văn Linh'});assert.equal(h.stats().reports,1);
  const lower=h.listeners.get('account:age_band');assert.equal(typeof lower,'function');h.bands.set(h.id(1),'16-17');lower({accountId:h.id(1),band:'16-17'});
  const r=await h.req(2);assert.deepEqual(r.body.ids,[{netId:1,kind:'a',given:'Linh',khoa:A.khoa}]);assert.equal(h.stats().reports,0);assert.deepEqual((await h.req(1)).body.self,{kind:'a',given:'Linh',khoa:A.khoa});
});
test('NQNAMENET missing or invalid policy refuses module registration without a fallback',async t=>{
  const os=await import('node:os'),path=await import('node:path'),{pathToFileURL}=await import('node:url');
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'nqnamenet-policy-'));t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
  fs.mkdirSync(path.join(dir,'server/src/api'),{recursive:true});fs.mkdirSync(path.join(dir,'content/nq'),{recursive:true});
  fs.symlinkSync(new URL('../../js',import.meta.url).pathname,path.join(dir,'js'),'dir');
  const target=path.join(dir,'server/src/api/nq_id_rules.mjs');assert.ok(rules);fs.copyFileSync(new URL('../src/api/nq_id_rules.js',import.meta.url),target);
  await assert.rejects(import(pathToFileURL(target).href+'?missing'),{code:'ENOENT'});
  fs.writeFileSync(path.join(dir,'content/nq/name_policy.json'),JSON.stringify({schema:'nq-name-policy/1',version:''}));
  await assert.rejects(import(pathToFileURL(target).href+'?invalid'),/name_policy/);
});
