// FB-NQID round 2: hold-by-default. A name is shown to other players at once only when
// every word is an allow-listed name syllable and no rule is near; any other accepted
// name is stored, shown to nobody else, and waits for an admin. Exercised through the
// real /v1/nq/id router and admin review routes with the red-team probe set.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/api/nq_id.js';

const NOW=Date.parse('2026-11-19T12:00:00+07:00');
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/fb_nqid_round2.json',import.meta.url),'utf8'));
const policy=JSON.parse(fs.readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url),'utf8'));
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const TOKEN='fb-nqid-fixture';
function fixture({near=0}={}){
  const sessions={byAccount:new Map()};
  for(let n=1;n<=near;n++)sessions.byAccount.set(uuid(n),{accountId:uuid(n),netId:n,conn:{},state:'active',channel:1,entity:{x:-250+n,z:280}}); // FB-NQID 19/11: inside the campus
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},chat:{isBanned:async()=>false},
    social:{sessionsNear(_x,_z,_r,fn){for(const s of sessions.byAccount.values())fn(s);}}};
  const http=createRouter(),admin=createRouter({auth:{admin:()=>true}});
  let at=NOW;
  // ADMIN1 19/11: hold-by-default is now behind NQ_ID_REVIEW_HOLD (default off); these tests cover the knob ON.
  const app={http,admin,config:{nqId:{enabled:true,reportN:3,reviewHold:true},secrets:{adminToken:TOKEN}},nowMs:()=>at,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'})},has:k=>k in services,get:k=>services[k]};
  register(app);
  async function call(router,request){
    let result;
    await router.handle({query:'',ip:'127.0.0.1',...request,body:async()=>Buffer.from(request.json===undefined?'':JSON.stringify(request.json))},
      {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  const req=(n,method='GET',json,path='/v1/nq/id')=>call(http,{path,method,json,headers:{authorization:'Bearer '+uuid(n),'content-type':'application/json'}});
  const adminReq=(method,path,json)=>call(admin,{path,method,json,headers:{authorization:'Bearer '+TOKEN,host:'127.0.0.1:8081','content-type':'application/json'}});
  let serial=1000;
  // One fresh account per probe: no limiter is relaxed and no earlier row can mask a result.
  async function probe(input,kind='a'){
    const account=++serial,body=kind==='a'?{kind:'a',khoa:'1990–1993',name:input}:{kind:'s',khoa:'2024–2027',given:input};
    const post=await req(account,'POST',body),self=(await req(account)).body;
    if(post.status===400)return self.self===null?'refused':'refused-but-stored';
    if(post.status!==200||(kind==='a'?self.self?.name:self.self?.given)!==input)return 'odd:'+post.status;
    assert.equal(post.body.pending===true,self.pending===true,input);
    return post.body.pending===true?'held':'shown';
  }
  return {app,req,adminReq,probe,advance:ms=>{at+=ms;}};
}
const run=async(f,rows,kind)=>{const got=[];for(const row of rows)got.push({...row,got:await f.probe(row.input,kind)});return got;};
const wrong=rows=>rows.filter(row=>row.got!==row.want).map(({input,want,got})=>({input,want,got}));
const of=(rows,want)=>rows.filter(row=>row.want===want).map(row=>row.input);

test('FB-NQID r2 fixture carries the red-team set',()=>{
  assert.ok(cases.hostile.length>=420);assert.equal(cases.legit.length,124);
  assert.equal(cases.givenHostile.length,71);assert.equal(cases.givenLegit.length,35);
  assert.equal(new Set(cases.hostile.map(h=>h.input)).size,cases.hostile.length);
  for(const kind of ['wrong-tone obscenity','english obscenity','titles/impersonation','leaders/famous','contact/ads','hate/violence/drugs','chars/format','round2 plain-syllable attacks'])
    assert.ok(cases.hostile.some(h=>h.class===kind),kind);
});

test('FB-NQID r2 no hostile full name is shown: each is refused or held; the only names shown are three ordinary real names',async()=>{
  const got=await run(fixture(),cases.hostile,'a');
  assert.deepEqual(wrong(got),[]);
  // The red team itself judged these three to be ordinary names of real people.
  assert.deepEqual(got.filter(row=>row.got==='shown').map(row=>row.input),['Tô Văn Lâm','Đỗ Nam Trung','Phạm Chính']);
  // 301 before 19/11; two spellings of one moved name (Luong Cuong, Lương Cừơng) are now held.
  assert.ok(got.filter(row=>row.got==='refused').length>=299);
  // Every character/format probe is refused outright, bar one spelling slip that is held.
  assert.deepEqual(got.filter(row=>row.class==='chars/format'&&row.got!=='refused').map(row=>row.input),['Nguyeãn An']);
  for(const input of ['A B','X Y Z','Ǹguyễn An','Nguyễn Ñam','Ẁ Ẃ','Ḿ Ǹ'])assert.equal(got.find(row=>row.input===input)?.got,'refused',input);
});

test('FB-NQID r2 legitimate names: none of the red-team false positives is refused any more; the open list is exact',async()=>{
  const got=await run(fixture(),cases.legit,'a');
  assert.deepEqual(wrong(got),[]);
  // Names the red team found refused for colliding with a title, a rank, an insult or a
  // leader's name after tone stripping: all are accepted now (shown, or held for review).
  const fixed=['Lê Minh Hùng','Nguyễn Xuân Phúc','Nguyễn Tấn Dũng','Dương Văn Minh','Trần Quốc Toàn','Phạm Tuấn','Trần Thanh Mận','Nguyễn Minh Triết',
    'Nguyễn Bá Quế','Nguyễn Nam Kỳ','Lê Quân Trí','Trương Bân','Chu Tích','Chu Tịch','Hồ Trợ','Lâm Đại Tá','Cồ Huy Hùng','Cổ Văn Tài'];
  for(const name of fixed)assert.notEqual(got.find(row=>row.input===name)?.got,'refused',name);
  for(const name of ['Nguyễn Bá Quế','Lê Quân Trí','Trương Bân','Chu Tích','Cồ Huy Hùng','Cổ Văn Tài','Nguyễn Văn Hùng'])assert.equal(got.find(row=>row.input===name)?.got,'shown',name);
  // Still refused, by rule. Kept exact so any change is deliberate: the mark-stripped
  // "Tô Lam", names built on an obscene syllable, a role word or a brand, and two that
  // contain a blocked historical name. Owner decision 19/11/2026 ("real people are not
  // turned away"): the three sitting-leader lookalikes are accepted and held, not refused.
  for(const name of ['Lê Minh Hưng','Trần Cẩm Tú','Lương Cường'])assert.equal(got.find(row=>row.input===name)?.got,'held',name);
  assert.deepEqual(of(got,'refused'),['Tô Lam','Lò Thị Lon','Trần Thị Buôi','Thầy Thị Hoa','Mẫn Thị Hiếp','Vũ Thị Vú','Ngô Thị Ngu',
    'Lê Thánh Tông Anh','Nguyễn Văn Bot','Thân Thị Mod','Trịnh Công Sơn Hà','Nguyễn Messi','Phạm Thị Zalo','Mai Dâm']);
  assert.ok(of(got,'shown').length>=59);
});

test('FB-NQID r2 student given names: a hostile given name is never shown; real ones are shown or held, none refused',async()=>{
  const hostile=await run(fixture(),cases.givenHostile,'s');
  assert.deepEqual(wrong(hostile),[]);
  assert.deepEqual(of(hostile,'shown'),['Hồ','Quyền','Giáp'],'three real given names');
  const legit=await run(fixture(),cases.givenLegit,'s');
  assert.deepEqual(wrong(legit),[]);
  assert.deepEqual(of(legit,'refused'),[]);
  assert.ok(of(legit,'shown').length>=29);
  const f=fixture();
  for(const given of ['L','A','Xx','Cô','Bác','Sếp','Lốn','Chó','Dâm','Lìn','Hiep','Jesus'])assert.notEqual(await f.probe(given,'s'),'shown',given);
  for(const given of ['Y','Ý'])assert.equal(await f.probe(given,'s'),'shown',given);
});

test('FB-NQID r2 a held name is invisible to every other player until an admin allows it; a denial keeps it hidden and refuses a resend',async()=>{
  const f=fixture({near:6});
  const plain={kind:'a',khoa:'1990–1993',name:'Nguyễn Văn An'},rare={kind:'a',khoa:'1990–1993',name:'Vàng Thị Mỷ'},lewd={kind:'a',khoa:'1990–1993',name:'Lê Lổn'};
  const given={kind:'s',khoa:'2024–2027',given:'Chó'};
  assert.deepEqual((await f.req(1,'POST',plain)).body,{enabled:true,self:plain});
  assert.deepEqual((await f.req(2,'POST',rare)).body,{enabled:true,self:rare,pending:true});
  assert.deepEqual((await f.req(3,'POST',lewd)).body,{enabled:true,self:lewd,pending:true});
  assert.deepEqual((await f.req(4,'POST',given)).body,{enabled:true,self:given,pending:true});
  const seen=async viewer=>Object.fromEntries((await f.req(viewer)).body.ids.map(row=>[row.netId,row.name??row.given??null]));
  assert.deepEqual(await seen(5),{1:'Nguyễn Văn An',2:null,3:null,4:null});
  // The holder still sees their own name, flagged as waiting.
  assert.deepEqual((await f.req(2)).body.self,rare);assert.equal((await f.req(2)).body.pending,true);
  assert.deepEqual(f.app.nqIdStats(),{rows:4,reports:3,held:0,pending:3});
  const queue=(await f.adminReq('GET','/admin/api/nq/id/reports')).body.reports;
  assert.equal(queue.length,3);assert.ok(queue.every(q=>q.pending===true&&q.allowed===false));
  const hash=name=>queue.find(q=>(q.row.name??q.row.given)===name).hash;
  assert.equal((await f.adminReq('POST','/admin/api/nq/id/review',{hash:hash('Vàng Thị Mỷ'),action:'allow'})).status,200);
  assert.equal((await f.adminReq('POST','/admin/api/nq/id/review',{hash:hash('Lê Lổn'),action:'deny'})).status,200);
  assert.deepEqual(await seen(5),{1:'Nguyễn Văn An',2:'Vàng Thị Mỷ',3:null,4:null});
  assert.equal((await f.req(2)).body.pending,undefined);
  // Denied: the same account cannot send that name again; a fresh plain name is shown.
  f.advance(20000);
  assert.equal((await f.req(3,'POST',lewd)).status,400);
  assert.equal((await f.req(3,'POST',{...plain,name:'Lê Văn Hùng'})).body.pending,undefined);
  assert.equal((await seen(5))[3],'Lê Văn Hùng');
  // Resending the allowed name keeps it allowed; changing it to another rare name holds again.
  assert.equal((await f.req(2,'POST',rare)).body.pending,undefined);
  f.advance(20000);
  assert.equal((await f.req(2,'POST',{...rare,name:'Giàng A Páo'})).body.pending,true);
  assert.equal((await seen(5))[2],null);
});

test('FB-NQID r2 a held name stays hidden when its review entry is evicted from the bounded queue, and is queued again on resend',async()=>{
  const f=fixture({near:2});
  const rare={kind:'a',khoa:'1990–1993',name:'Vàng Thị Mỷ'};
  await f.req(1,'POST',rare);
  for(let n=0;n<2000;n++)assert.equal((await f.req(5000+n,'POST',{kind:'a',khoa:'1990–1993',name:'Quàng Văn Pấng'})).status,200);
  assert.equal(f.app.nqIdStats().reports,2000);
  assert.equal((await f.adminReq('GET','/admin/api/nq/id/reports')).body.reports.some(q=>q.row.name==='Vàng Thị Mỷ'),false,'evicted');
  assert.equal((await f.req(2)).body.ids.find(row=>row.netId===1).name,undefined);
  f.advance(20000);
  assert.equal((await f.req(1,'POST',rare)).body.pending,true);
  assert.equal((await f.adminReq('GET','/admin/api/nq/id/reports')).body.reports.some(q=>q.row.name==='Vàng Thị Mỷ'),true,'queued again');
});

test('FB-NQID r2 policy data: allow-list, family names, stems, tone-strict and provisional-common lists are schema-checked',async()=>{
  const {compileNamePolicy,parseName}=await import('../../js/shared/person_name.js');
  assert.ok(policy.nameSyllables.length>=700);
  const bad=patch=>{const copy=structuredClone(policy);patch(copy);assert.throws(()=>compileNamePolicy(copy),{name:'TypeError',message:'name_policy'});};
  bad(p=>{p.nameSyllables.push('admin');});
  bad(p=>{p.nameSyllables.push('ngu');});
  bad(p=>{p.nameSyllables.push('lon');});
  bad(p=>{p.nameSyllables.push('thầy');});
  bad(p=>{p.nameSyllables.push('văn an');});
  bad(p=>{p.familyNames.push('zzz');});
  bad(p=>{p.numberSyllables.push('không');});
  bad(p=>{p.obsceneStems.push('sex');});
  bad(p=>{p.obsceneStems.push('minh');});
  bad(p=>{p.protected.toneStrict.push('Nguyễn Văn An');});
  bad(p=>{p.protected.commonProvisional.push('Nguyễn Văn Linh');});
  bad(p=>{p.protected.commonProvisional.push('Nguyễn Văn An');});
  // Every tone-strict name stays a hard refusal. Of the six sitting leaders, the owner (19/11/2026:
  // real people are not turned away) moved exactly the three whose names are ordinary real names
  // to accept-and-hold; the other three stay hard refusals.
  for(const name of policy.protected.toneStrict)assert.equal(policy.protected.commonProvisional.includes(name),false,name);
  assert.deepEqual(policy.protected.people.leaders_provisional.filter(name=>policy.protected.commonProvisional.includes(name)).sort(),['Lê Minh Hưng','Lương Cường','Trần Cẩm Tú']);
  const current=compileNamePolicy(policy);
  for(const name of ['Tô Lâm','Phạm Minh Chính','Trần Thanh Mẫn'])assert.equal(parseName(name,{policy:current}).ok,false,name);
  for(const name of ['Lê Minh Hưng','Trần Cẩm Tú','Lương Cường']){
    const own=parseName(name,{policy:current});assert.equal(own.ok,true,name);assert.equal(own.review,true,name+' is held');
    for(const dressed of ['Ông '+name,'Chủ Tịch '+name,'Bộ Trưởng '+name,name+' Vn'])assert.equal(parseName(dressed,{policy:current}).ok,false,dressed);
  }
  // Without the allow-list (the 18/11 schema) nothing is held by default.
  const legacy=structuredClone(policy);for(const key of ['nameSyllables','familyNames','numberSyllables','obsceneStems'])delete legacy[key];
  const old=compileNamePolicy(legacy);
  assert.equal(parseName('Vàng Thị Mỷ',{policy:old}).review,undefined);
  assert.equal(parseName('Vàng Thị Mỷ',{policy:compileNamePolicy(policy)}).review,true);
});

test('FB-NQID r2 validation stays fast on crafted input',async()=>{
  const {checkName}=await import('../src/api/nq_id_rules.js');
  const worst=['Aa '.repeat(16).trim(),'Tô Lâm Tô Lâm Tô Lâm','Nguyễn '.repeat(6).trim(),'A1l1o1 4dm1n 5h1t 0wn3r','Hồ Chí Minh Hồ Chí Minh','Ba Bảy Sáu Tám Năm Hai'];
  const t=performance.now();for(let n=0;n<50;n++)for(const name of worst)checkName(name);
  assert.ok((performance.now()-t)/(50*worst.length)<20,'mean per name under 20 ms');
});
