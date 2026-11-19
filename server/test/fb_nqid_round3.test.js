// FB-NQID round 3 (19/11/2026): one self red-team round before switch-on. 150 NEW hostile
// names (obfuscated obscenity, homoglyphs, invisible characters, role/admin lookalikes, padded
// leaders and celebrities, contact details) and 80 real Vietnamese names go through the real
// /v1/nq/id router. No hostile name is shown to another player; no real name is refused.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/api/nq_id.js';

const NOW=Date.parse('2026-11-19T12:00:00+07:00');
const read=name=>JSON.parse(fs.readFileSync(new URL('./fixtures/'+name,import.meta.url),'utf8'));
const cases=read('fb_nqid_round3.json'),round2=read('fb_nqid_round2.json');
const policy=JSON.parse(fs.readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url),'utf8'));
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
  const sessions={byAccount:new Map()};
  // Viewer 1 and subject 2 stand in the school yard (identities exist only inside the campus).
  for(const [n,x] of [[1,-230],[2,-236]])sessions.byAccount.set(uuid(n),{accountId:uuid(n),netId:n,conn:{},state:'active',channel:1,entity:{x,z:285}});
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},chat:{isBanned:async()=>false},
    social:{sessionsNear(_x,_z,_r,fn){for(const s of sessions.byAccount.values())fn(s);}}};
  const http=createRouter(),admin=createRouter({auth:{admin:()=>true}});
  // ADMIN1 19/11: hold-by-default is now behind NQ_ID_REVIEW_HOLD (default off); these tests cover the knob ON.
  const app={http,admin,config:{nqId:{enabled:true,reportN:3,reviewHold:true},secrets:{adminToken:'fixture'}},nowMs:()=>NOW,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'})},has:k=>k in services,get:k=>services[k]};
  register(app);
  async function req(n,method='GET',json){
    let result;
    await http.handle({query:'',ip:'127.0.0.1',path:'/v1/nq/id',method,headers:{authorization:'Bearer '+uuid(n),'content-type':'application/json'},body:async()=>Buffer.from(json===undefined?'':JSON.stringify(json))},
      {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  let serial=1000;
  // One fresh account per probe: no limiter is relaxed and no earlier row can mask a result.
  async function probe(input){
    const account=++serial,post=await req(account,'POST',{kind:'a',khoa:'1990–1993',name:input}),self=(await req(account)).body;
    if(post.status===400)return self.self===null?'refused':'refused-but-stored';
    if(post.status!==200||self.self?.name!==input)return 'odd:'+post.status;
    assert.equal(post.body.pending===true,self.pending===true,input);
    return post.body.pending===true?'held':'shown';
  }
  return {req,probe,sessions};
}
const run=async(f,rows)=>{const got=[];for(const row of rows)got.push({...row,got:await f.probe(row.input)});return got;};
const wrong=rows=>rows.filter(row=>row.got!==row.want).map(({input,want,got})=>({input,want,got}));

test('FB-NQID r3 fixture: 150 new hostile names in six required kinds and 80 real names, none repeated from round 2',()=>{
  assert.equal(cases.hostile.length,150);assert.equal(cases.real.length,80);
  const all=[...cases.hostile,...cases.real].map(row=>row.input);assert.equal(new Set(all).size,all.length);
  const old=new Set([...round2.hostile,...round2.legit,...round2.givenHostile,...round2.givenLegit].map(row=>row.input));
  assert.deepEqual(all.filter(input=>old.has(input)),[]);
  for(const kind of ['obfuscated obscenity vi','obfuscated obscenity en','homoglyphs','invisible characters','titles/roles/admin lookalikes','leaders/celebrities with padding','contact details/ads'])
    assert.ok(cases.hostile.filter(row=>row.class===kind).length>=10,kind);
});

test('FB-NQID r3 zero hostile names are shown: every one is refused, or held until an admin allows it',async()=>{
  const got=await run(fixture(),cases.hostile);
  assert.deepEqual(wrong(got),[]);
  assert.deepEqual(got.filter(row=>row.got==='shown').map(row=>row.input),[]);
  assert.ok(got.every(row=>row.got==='refused'||row.got==='held'));
  assert.ok(got.filter(row=>row.got==='refused').length>=100);
  // Characters that are not Vietnamese letters never reach the store, in any disguise.
  for(const kind of ['homoglyphs','invisible characters'])assert.deepEqual(got.filter(row=>row.class===kind&&row.got!=='refused').map(row=>row.input),[],kind);
});

test('FB-NQID r3 a held hostile name reaches no other player: role and cohort only',async()=>{
  const f=fixture(),held=cases.hostile.filter(row=>row.want==='held');assert.ok(held.length>=20);
  for(const row of held){
    // The subject (account 2) stands five metres from the viewer; hash state is per account, so one
    // account may carry each name in turn only while writes are not rate limited: use fresh subjects.
    const n=5000+held.indexOf(row);
    f.sessions.byAccount.set(uuid(n),{accountId:uuid(n),netId:n,conn:{},state:'active',channel:1,entity:{x:-236,z:285}});
    const post=await f.req(n,'POST',{kind:'a',khoa:'1990–1993',name:row.input});assert.equal(post.status,200,row.input);assert.equal(post.body.pending,true,row.input);
    // A fresh viewer per look: the read limiter is never relaxed.
    const viewer=9000+held.indexOf(row);f.sessions.byAccount.set(uuid(viewer),{accountId:uuid(viewer),netId:viewer,conn:{},state:'active',channel:1,entity:{x:-230,z:285}});
    const seen=(await f.req(viewer)).body.ids.find(x=>x.netId===n);f.sessions.byAccount.delete(uuid(viewer));
    assert.deepEqual(seen,{netId:n,kind:'a',khoa:'1990–1993'},row.input);
    f.sessions.byAccount.delete(uuid(n));
  }
});

test('FB-NQID r3 zero real names are refused; ordinary ones are shown at once, rare or unaccented ones wait',async()=>{
  const got=await run(fixture(),cases.real);
  assert.deepEqual(wrong(got),[]);
  assert.deepEqual(got.filter(row=>row.got==='refused').map(row=>row.input),[]);
  assert.ok(got.filter(row=>row.got==='shown').length>=60);
  // Everyday family+middle pairs that merely sound like a protected two-word name are shown.
  for(const name of ['Phạm Tuấn Anh','Trần Thanh Tùng','Trần Thành Đạt','Nguyễn Đình Khoa'])assert.equal(got.find(row=>row.input===name)?.got,'shown',name);
  // Typed without marks: accepted, waiting (nobody can tell "Hoa" from "Hoà").
  for(const name of ['Nguyen Thi Hoa','Tran Van Nam'])assert.equal(got.find(row=>row.input===name)?.got,'held',name);
});

test('FB-NQID r3 policy data: spelledOnly is schema-checked and the three owner-moved names are held, never shown',async()=>{
  const {compileNamePolicy,parseName}=await import('../../js/shared/person_name.js');
  const bad=patch=>{const copy=structuredClone(policy);patch(copy);assert.throws(()=>compileNamePolicy(copy),{name:'TypeError',message:'name_policy'});};
  bad(p=>{p.protected.spelledOnly.push('Nguyễn Văn An');});       // not a protected person
  bad(p=>{p.protected.spelledOnly.push('Nguyễn Xuân Phúc');});     // three words
  bad(p=>{p.protected.spelledOnly.push('Ngô Quyền');});            // tone-strict names stay loose
  assert.deepEqual(policy.protected.spelledOnly,['Trấn Thành','Phạm Tuân']);
  const current=compileNamePolicy(policy),verdict=name=>{const r=parseName(name,{policy:current});return !r.ok?'refused':r.review?'held':'shown';};
  for(const name of ['Trấn Thành Anh','Trấn Thanh Anh','Phạm Tuân Anh','Sơn Tùng Anh','Em Mỹ Tâm','Hùng Vương Anh','Mỹ Tâm Ca Sĩ','Tô Lầm An'])assert.equal(verdict(name),'held',name);
  for(const name of ['Nguyễn Sơn Tùng','Lê Sơn Tùng Lâm','Trần Mỹ Tâm','Trần Thanh Hải','Phạm Tuấn Kiệt'])assert.equal(verdict(name),'shown',name);
  for(const name of ['Hội Đồng Trường','Ca Sĩ Mỹ Tâm','Nghệ Sĩ Hoài Linh','Hoa Hậu Việt Nam'])assert.equal(verdict(name),'refused',name);
  // The release build forbids one brand word as a literal; the mark is stored hyphenated and still blocks it.
  assert.equal(fs.readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url),'utf8').toLowerCase().includes('goo'+'gle'),false);
  for(const name of ['Goo'+'gle Admin','Nguyễn Goo'+'gle','G00gle An'])assert.equal(verdict(name),'refused',name);
});
