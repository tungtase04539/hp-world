// FB-NQID 19/11/2026 (owner): players see each other's name and cohort only inside the
// THPT Ngô Quyền campus. The nearby-identities answer applies it on the server with the
// positions the server already holds: a viewer outside the campus is sent nobody, and a
// player outside the campus is sent to nobody. Own identity and review state are untouched.
import test from 'node:test';
import assert from 'node:assert/strict';
import {createRouter} from '../src/http/router.js';
import {register} from '../src/api/nq_id.js';
import {inSite} from '../../js/nq/site.js';

const NOW=Date.parse('2026-11-19T12:00:00+07:00');
const uuid=n=>'00000000-0000-4000-8000-'+String(n).padStart(12,'0');
const YARD=[-230,285],YARD2=[-236,287],GATE_IN=[-201,274],GATE_OUT=[-180,274],STREET=[0,0];
const STUDENT={kind:'s',given:'Ngọc',khoa:'2024–2027'},ALUMNI={kind:'a',name:'Nguyễn Thị Ánh Tuyết',khoa:'1990–1993'},HELD={kind:'a',name:'Vàng Thị Mỷ',khoa:'1990–1993'};
function fixture(positions){
  const sessions={byAccount:new Map()};let tests=0;
  positions.forEach(([x,z],i)=>sessions.byAccount.set(uuid(i+1),{accountId:uuid(i+1),netId:i+1,conn:{},state:'active',channel:1,entity:{x,z}}));
  const services={sessions,auth:{verifyAccess:async sub=>({sub})},playtime:{blocked:async()=>({blocked:false})},chat:{isBanned:async()=>false},
    social:{sessionsNear(_x,_z,_r,fn){tests++;for(const s of sessions.byAccount.values())fn(s);}}};
  const http=createRouter(),admin=createRouter({auth:{admin:()=>true}});
  // ADMIN1 19/11: hold-by-default is now behind NQ_ID_REVIEW_HOLD (default off); these tests cover the knob ON.
  const app={http,admin,config:{nqId:{enabled:true,reportN:3,reviewHold:true},secrets:{adminToken:'fixture'}},nowMs:()=>NOW,bus:{on(){}},
    db:{one:async()=>({status:'active',age_band:'18+'})},has:k=>k in services,get:k=>services[k]};
  register(app);
  async function req(n,method='GET',json,path='/v1/nq/id'){
    let result;
    await http.handle({query:'',ip:'127.0.0.1',path,method,headers:{authorization:'Bearer '+uuid(n),'content-type':'application/json'},body:async()=>Buffer.from(json===undefined?'':JSON.stringify(json))},
      {sent:false,aborted:false,send(status,_headers,text){this.sent=true;result={status,body:JSON.parse(text)};}});
    return result;
  }
  const move=(n,[x,z])=>{const e=sessions.byAccount.get(uuid(n)).entity;e.x=x;e.z=z;};
  return {req,move,walks:()=>tests,ids:async n=>(await req(n)).body.ids};
}

test('FB-NQID campus fixture points match the site polygon',()=>{
  for(const p of [YARD,YARD2,GATE_IN])assert.equal(inSite(...p),true,String(p));
  for(const p of [GATE_OUT,STREET])assert.equal(inSite(...p),false,String(p));
});

test('FB-NQID both inside the campus: the name and cohort are listed exactly as before',async()=>{
  const f=fixture([YARD,YARD2,GATE_IN]);
  assert.equal((await f.req(1,'POST',ALUMNI)).status,200);assert.equal((await f.req(2,'POST',STUDENT)).status,200);
  // Nearest first: the yard point is 31 m from the gate, the second one 37 m.
  assert.deepEqual(await f.ids(3),[{netId:1,...ALUMNI},{netId:2,...STUDENT}]);
  assert.deepEqual(await f.ids(2),[{netId:1,...ALUMNI}]);
  assert.deepEqual(await f.ids(1),[{netId:2,...STUDENT}]);
});

test('FB-NQID a viewer outside the campus is sent nobody; the own row is still returned and writable',async()=>{
  const f=fixture([YARD,STREET,GATE_OUT]);
  assert.equal((await f.req(1,'POST',ALUMNI)).status,200);
  for(const viewer of [2,3]){
    const before=f.walks(),answer=(await f.req(viewer)).body;
    assert.deepEqual(answer,{enabled:true,self:null,ids:[]});
    assert.equal(f.walks(),before,'no neighbour walk at all for a viewer outside the campus');
  }
  // Writing and reading the own identity never depends on the place.
  const post=await f.req(2,'POST',STUDENT);assert.equal(post.status,200);assert.deepEqual(post.body,{enabled:true,self:STUDENT});
  assert.deepEqual((await f.req(2)).body,{enabled:true,self:STUDENT,ids:[]});
  // Walking in through the gate: the next answer lists the player in the yard.
  f.move(2,GATE_IN);assert.deepEqual(await f.ids(2),[{netId:1,...ALUMNI}]);
  f.move(2,GATE_OUT);assert.deepEqual(await f.ids(2),[]);
});

test('FB-NQID a player outside the campus is sent to nobody, not even role and cohort; back inside they are listed again',async()=>{
  const f=fixture([YARD,YARD2,STREET]);
  for(const [n,row] of [[1,ALUMNI],[2,STUDENT],[3,ALUMNI]])assert.equal((await f.req(n,'POST',row)).status,200);
  assert.deepEqual(await f.ids(1),[{netId:2,...STUDENT}],'the player in the street is absent');
  f.move(2,GATE_OUT);assert.deepEqual(await f.ids(1),[],'a step outside the gate removes the whole row');
  f.move(2,GATE_IN);assert.deepEqual(await f.ids(1),[{netId:2,...STUDENT}]);
  f.move(3,YARD2);assert.equal((await f.ids(1)).length,2);
});

test('FB-NQID a held name inside the campus shows role and cohort only; outside it shows nothing; pending is told to the owner anywhere',async()=>{
  const f=fixture([YARD,YARD2]);
  const post=await f.req(1,'POST',HELD);assert.equal(post.status,200);assert.equal(post.body.pending,true);
  assert.deepEqual(await f.ids(2),[{netId:1,kind:'a',khoa:HELD.khoa}]);
  f.move(1,STREET);assert.deepEqual(await f.ids(2),[]);
  const own=(await f.req(1)).body;assert.deepEqual(own,{enabled:true,self:HELD,pending:true,ids:[]});
});

test('FB-NQID a report can only name a player the reporter is shown: outside the campus it is 404',async()=>{
  const f=fixture([YARD,YARD2,STREET]);
  for(const [n,row] of [[1,ALUMNI],[3,ALUMNI]])assert.equal((await f.req(n,'POST',row)).status,200);
  assert.equal((await f.req(2,'POST',{netId:1},'/v1/nq/id/report')).status,200);
  assert.equal((await f.req(2,'POST',{netId:3},'/v1/nq/id/report')).status,404,'subject outside the campus');
  f.move(2,STREET);f.move(3,YARD);
  assert.equal((await f.req(2,'POST',{netId:3},'/v1/nq/id/report')).status,404,'reporter outside the campus');
});
