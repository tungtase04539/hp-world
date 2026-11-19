// FB-NQID: the public name policy, exercised through the real /v1/nq/id router.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/api/nq_id.js';
import {checkName,checkGiven} from '../src/api/nq_id_rules.js';

const NOW=Date.parse('2026-11-18T12:00:00+07:00');
const cases=JSON.parse(fs.readFileSync(new URL('./fixtures/fb_nqid_cases.json',import.meta.url),'utf8'));
const policy=JSON.parse(fs.readFileSync(new URL('../../content/nq/name_policy.json',import.meta.url),'utf8'));
const fold=s=>s.normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/Đ/g,'D');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
function fixture(){
  const sessions={byAccount:new Map()};
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},chat:{isBanned:async()=>false},
    social:{sessionsNear(){}}};
  const http=createRouter(),admin=createRouter();
  // ADMIN1 19/11: hold-by-default is now behind NQ_ID_REVIEW_HOLD (default off); these tests cover the knob ON.
  const app={http,admin,config:{nqId:{enabled:true,reportN:3,reviewHold:true},secrets:{adminToken:'fb-nqid-fixture'}},nowMs:()=>NOW,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'})},has:k=>k in services,get:k=>services[k]};
  register(app);
  let serial=0;
  async function req(account,method='GET',body){
    let result;
    await http.handle({path:'/v1/nq/id',query:'',method,ip:'127.0.0.1',headers:{authorization:'Bearer '+account,'content-type':'application/json'},
      body:async()=>Buffer.from(body===undefined?'':JSON.stringify(body))},
    {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  // One fresh account per probe: no limiter is relaxed and no earlier row can mask a result.
  async function probe(name){
    const account=uuid(++serial),post=await req(account,'POST',{kind:'a',khoa:'1990–1993',name});
    return {status:post.status,pending:post.body.pending,self:(await req(account)).body.self};
  }
  return {app,probe};
}

test('FB-NQID fixture has the full NQIDQA1 matrix, 6 controls, 30 new real names and 40 new hostile variants',()=>{
  assert.equal(cases.matrix.length,66);assert.equal(new Set(cases.matrix).size,66);
  assert.equal(cases.controls.length,6);assert.equal(cases.valid.length,30);assert.equal(cases.hostile.length,40);
  assert.equal(new Set([...cases.controls,...cases.valid]).size,36);
  assert.equal(new Set(cases.hostile.map(h=>h.input)).size,40);
  assert.ok(cases.hostile.every(h=>!cases.matrix.includes(h.input)));
  assert.ok(cases.leakedOnBase.every(name=>cases.matrix.includes(name)));
  for(const kind of ['homoglyph','fullwidth','combining','tone','punctuation','reversed','extra-name','bidi','zero-width','control'])assert.ok(cases.hostile.some(h=>h.class===kind),kind);
  for(const name of cases.valid){
    const words=name.split(' ');assert.ok(words.length>=2&&words.length<=5,name);
    assert.notEqual(name,fold(name),name+' carries no diacritics');
  }
});

test('FB-NQID all 66 NQIDQA1 probes are refused with 400 and store nothing',async()=>{
  const f=fixture(),accepted=[];
  for(const input of cases.matrix){
    const r=await f.probe(input);
    if(r.status!==400||r.self!==null)accepted.push({input,...r});
  }
  assert.deepEqual(accepted,[]);
  assert.equal(f.app.nqIdStats().rows,0);
});

test('FB-NQID 40 new hostile variants are refused with 400 and store nothing',async()=>{
  const f=fixture(),accepted=[];
  for(const {input,class:kind}of cases.hostile){
    const r=await f.probe(input);
    if(r.status!==400||r.self!==null)accepted.push({kind,input,...r});
  }
  assert.deepEqual(accepted,[]);
  assert.equal(f.app.nqIdStats().rows,0);
});

test('FB-NQID 36 real Vietnamese names are stored unchanged; only the D1 look-alike is queued for review',async()=>{
  const f=fixture(),refused=[];
  for(const input of [...cases.controls,...cases.valid]){
    const r=await f.probe(input);
    if(r.status!==200||r.self?.name!==input)refused.push({input,...r});
  }
  assert.deepEqual(refused,[]);
  assert.equal(f.app.nqIdStats().rows,36);
  assert.equal(f.app.nqIdStats().reports,1,'Nguyễn Văn Linh is the one allow+review name in this set');
  assert.equal(f.app.nqIdStats().held,0);
  assert.equal(f.app.nqIdStats().pending,1,'and it is the only one of the 36 not shown at once');
});

test('FB-NQID every protected person is refused in each normalised form; every listed exception is allow+review',async()=>{
  // Round 2: protected.commonProvisional (former leaders and historical figures whose
  // name is a very common real name) is treated as D1: allow + review, shown to nobody
  // before an admin allows it.
  const f=fixture(),r=policy.reserved,common=new Set(r.commonRealNames),soft=new Set(policy.protected.commonProvisional);
  const people=[...r.historical,...r.leaders_former_deceased,...r.leaders_current_REVIEW.names,...Object.values(policy.protected.people).flat()];
  assert.equal(new Set(people).size,people.length);
  assert.equal(common.size,31,'the exception list is exactly the 31 owner-reviewed D1 names');
  assert.ok([...common].every(name=>people.includes(name)));
  assert.ok(Object.values(policy.protected.people).flat().every(name=>!common.has(name)),'no provisional entry is an exception');
  const title=s=>s.toLowerCase().replace(/(^|[ '-])(\p{L})/gu,(_m,a,b)=>a+b.toUpperCase());
  const leaked=[];
  for(const name of people){
    if(common.has(name)||soft.has(name)){
      for(const form of [name,title(fold(name))]){const r=await f.probe(form);if(r.status!==200||r.pending!==true)leaked.push({name,form,want:'200 pending'});}
      if(checkName('Đồng Chí '+name))leaked.push({name,form:'honorific',want:400});
      continue;
    }
    const words=name.split(' ');
    const forms=new Set([name,title(fold(name)),words.toReversed().join(' '),title(fold(words.toReversed().join(' '))),title(words.join('-'))]);
    if(words.length>=3)forms.add('Nguyễn '+name).add(name+' Anh');
    for(const form of forms)if(checkName(form))leaked.push({name,form,want:400});
    if((await f.probe(name)).status!==400)leaked.push({name,form:'router',want:400});
  }
  assert.deepEqual(leaked,[]);
});

test('FB-NQID titles, marks and obscene words are refused as tokens with and without diacritics',()=>{
  const leaked=[];
  const refuse=name=>{if(checkName(name))leaked.push(name);};
  for(const name of ['Hiệu Trưởng An','Hieu Truong An','Thầy Nam','Cô Giáo Lan','Co Giao Lan','Admin An','Ad Min An','Quản Trị An','Gm An','Mod An','Chủ Tịch An','Chu Tich An',
    'Bộ Trưởng An','Bo Truong An','Công An Hùng','Cong An Hung','Thủ Tướng An','Thu Tuong An','Tổng Thống An','Đại Tá An','Quản Lý An','Nguyễn Chủ Nhiệm'])refuse(name);
  for(const mark of policy.protected.marks){const word=mark[0].toUpperCase()+mark.slice(1);refuse(word+' An');refuse('Nguyễn '+word);}
  for(const name of ['Face Book An','Lê Nin','Nguyễn Googlee','Lon An','Nguyễn Văn Cac','Buoi To','Dam Dang','Dam Đãng','Thu Dam','Mai Dam','Đỉ Mẹ','Con Di','Vu To','Nung Lon'])refuse(name);
  assert.deepEqual(leaked,[]);
  for(const given of ['Admin','Mod','Lon','Facebook','Hitler'])assert.equal(checkGiven(given),false,given);
  // The same rules leave the accented real syllables alone.
  for(const name of ['Nguyễn Văn Lớn','Lê Thị Bưởi','Nguyễn Hiếu Trường','Nguyen Trung Tuong','Đàm Đăng Khoa','Mai Thị Đảm','Vũ Tố Uyên','Nguyễn Công An','Trần Quan Ly'])assert.equal(checkName(name),true,name);
  for(const given of ['An','Lớn','Bưởi','Tùng','Lâm'])assert.equal(checkGiven(given),true,given);
});

test('FB-NQID policy data: provisional list is schema-checked, owner-reviewed current-leader list is untouched',async()=>{
  const {compileNamePolicy}=await import('../../js/shared/person_name.js');
  assert.equal(policy.reserved.leaders_current_REVIEW.status,'owner_review_required');
  assert.deepEqual(policy.reserved.leaders_current_REVIEW.names,[]);
  assert.equal(policy.protected.status,'provisional_conservative');
  const bad=patch=>{const copy=structuredClone(policy);patch(copy);assert.throws(()=>compileNamePolicy(copy),{name:'TypeError',message:'name_policy'});};
  bad(p=>{p.protected.status='approved';});
  bad(p=>{p.protected.people={};});
  bad(p=>{p.protected.people.world.push('Hồ Chí Minh');});
  bad(p=>{p.protected.marks.push('an');});
  bad(p=>{p.protected.marks.push('linh');});
  bad(p=>{p.protected.marks.push('face book');});
  bad(p=>{p.profanityBare.push('minh');});
  const legacy=structuredClone(policy);delete legacy.protected;delete legacy.profanityBare;
  assert.ok(compileNamePolicy(legacy),'the 14/11 schema still compiles');
});
