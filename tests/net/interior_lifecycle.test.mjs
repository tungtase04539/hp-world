import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

// Execute the real room controller; replace only rendering/import dependencies.
const source=fs.readFileSync(new URL('../../js/interior/index.js',import.meta.url),'utf8').replace(/^import .*;\r?\n/gm,'');
const prelude=`const mountClubRoom=()=>{},readSoloFunds=()=>({balance:0}),mountTourBreakfast=()=>{},playArcade=()=>{},createRoomScene=()=>({update(){},dispose(){}}),createEntrances=()=>({places:[],dispose(){}}),placeById=()=>null,MALL_ZONES=[],GOODS=[],ARCADE={},addInteraction=()=>{},on=()=>{},closePhone=()=>{},openPhone=()=>{};`;
const {initInteriors}=await import('data:text/javascript;base64,'+Buffer.from(prelude+source).toString('base64'));
const place={id:'mall',kind:'mall',x:0,z:0,label:'Mall'};
const snapshot=()=>({location:'mall',roomId:1,cell:0,shard:0,people:[{account_id:'a',display_name:'A',x:2,z:7,cell:0}],items:[],messages:[]});
const deferred=()=>{let resolve;const promise=new Promise(r=>resolve=r);return {promise,resolve};};
function setup(handler){
 const saved=Object.fromEntries(['document','window','localStorage','sessionStorage','setInterval','clearInterval','CustomEvent'].map(k=>[k,globalThis[k]]));
 const node=()=>({style:{},classList:{add(){},remove(){},toggle(){}},append(){},remove(){},replaceChildren(){},setAttribute(){},addEventListener(){}});
 globalThis.document={createElement:node,head:node(),body:node(),documentElement:{lang:'en'},getElementById:()=>null,dispatchEvent(){}};
 globalThis.window={addEventListener(){},dispatchEvent(){}};globalThis.CustomEvent=class{};
 globalThis.localStorage=globalThis.sessionStorage={getItem:()=>null,setItem(){},removeItem(){}};
 let tick;globalThis.setInterval=fn=>{tick=fn;return 1;};globalThis.clearInterval=()=>{};
 const actions=[];let account='a';
 const game={pState:{pos:{x:0,z:0}},tier:0,ui:{toast(){},closeDialogue(){}},releaseKeys(){},net:{online:true,economyAccountId:()=>account,async interior(path,body){actions.push(body.action);return handler(body);}}};
 const api=initInteriors(game);
 return {api,actions,tick:()=>tick(),account:id=>account=id,restore:()=>Object.assign(globalThis,saved)};
}
test('a join waits for an outstanding leave instead of being deleted by its late response',async()=>{
 const leaving=deferred();let present=false;
 const s=setup(async b=>{if(b.action==='leave'){await leaving.promise;present=false;return {ok:true,data:{left:true}};}present=true;return {ok:true,data:snapshot()};});
 try{await s.api.enter(place);const left=s.api.leave();const joined=s.api.enter(place);await new Promise(r=>setTimeout(r,20));assert.deepEqual(s.actions,['join','leave']);leaving.resolve();await Promise.all([left,joined]);assert.equal(present,true);assert.equal(s.api.snapshot.location,'mall');}
 finally{leaving.resolve();s.restore();}
});
test('temporary offline poll preserves the room; expired presence rejoins through authority',async()=>{
 let failure=null;
 const s=setup(async b=>b.action==='poll'&&failure?{ok:false,error:failure}:{ok:true,data:snapshot()});
 try{await s.api.enter(place);failure='offline';await s.tick();assert.equal(s.api.active,true);assert.equal(s.actions.includes('leave'),false);failure='not_in_room';await s.tick();assert.deepEqual(s.actions,['join','poll','poll','join']);assert.equal(s.api.snapshot.location,'mall');}
 finally{s.restore();}
});
test('revoked access closes the room and never rejoins; account changes cannot restore it',async()=>{
 let failure=null;
 const s=setup(async b=>b.action==='poll'&&failure?{ok:false,error:failure}:{ok:true,data:snapshot()});
 try{await s.api.enter(place);failure='club_access_denied';await s.tick();assert.equal(s.api.active,false);assert.deepEqual(s.actions,['join','poll','leave']);await s.api.enter(place);s.account('b');failure='not_in_room';await s.tick();assert.equal(s.api.active,false);assert.equal(s.actions.filter(a=>a==='join').length,2);}
 finally{s.restore();}
});
test('an obsolete poll cannot replace a newly joined room',async()=>{
 const old=deferred();let pending=false;
 const s=setup(async b=>b.action==='poll'&&pending?old.promise:{ok:true,data:b.action==='leave'?{left:true}:snapshot()});
 try{await s.api.enter(place);pending=true;const poll=s.tick();const left=s.api.leave(),joined=s.api.enter(place);old.resolve({ok:true,data:{...snapshot(),location:'obsolete'}});await Promise.all([poll,left,joined]);assert.equal(s.api.snapshot.location,'mall');}
 finally{old.resolve({ok:false,error:'offline'});s.restore();}
});
