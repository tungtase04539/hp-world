import {test} from 'node:test';
import assert from 'node:assert/strict';
import {settleQuanRequest} from '../../js/phone/quan_pending.js';

const body=Object.freeze({kind:'cook',quantity:1,requestId:'nx316d-same-request'});

test('NX316d primary BASE-red: string ok cannot clear pending intent',async()=>{
 let clears=0,sends=0;
 const response=await settleQuanRequest(body,async sent=>{
  sends++;assert.strictEqual(sent,body);return {ok:'true'};
 },()=>{clears++;});
 assert.equal(clears,0,'malformed ok must not clear pending intent');
 assert.equal(response.uncertain,true);
 assert.deepEqual(response.result,{ok:false,error:'network'});
 assert.equal(sends,1,'settlement must not retry automatically');
});

const malformed=[
 ['null',()=>null],['undefined',()=>undefined],
 ['zero',()=>0],['number',()=>12],['NaN',()=>NaN],
 ['empty string',()=>''],['string',()=>'ack'],
 ['true primitive',()=>true],['false primitive',()=>false],
 ['bigint',()=>1n],['symbol',()=>Symbol('ack')],
 ['function with own ok',()=>Object.assign(()=>{},{ok:true})],
 ['empty array',()=>[]],['array with own true ok',()=>Object.assign([],{ok:true})],
 ['array with own false ok and definitive error',()=>Object.assign([],{ok:false,error:'no_food'})],
 ['missing ok',()=>({})],['missing ok with definitive error',()=>({error:'no_food'})],
 ['inherited true ok',()=>Object.create({ok:true})],
 ['inherited false ok',()=>Object.assign(Object.create({ok:false}),{error:'no_food'})],
 ['undefined ok',()=>({ok:undefined})],['null ok',()=>({ok:null})],
 ['numeric truthy ok',()=>({ok:1})],['numeric falsy ok',()=>({ok:0,error:'no_food'})],
 ['string false ok',()=>({ok:'false'})],['empty string ok',()=>({ok:'',error:'no_food'})],
 ['boxed true ok',()=>({ok:new Boolean(true)})],
 ['boxed false ok',()=>({ok:new Boolean(false)})],
 ['boxed string ok',()=>({ok:new String('true')})],
 ['boxed number ok',()=>({ok:new Number(1)})],
 ['object ok',()=>({ok:{}})],['array ok',()=>({ok:[]})],
 ['function ok',()=>({ok:()=>true})],['symbol ok',()=>({ok:Symbol('ok')})],
 ['bigint ok',()=>({ok:1n})],
 ['inherited definitive error',()=>Object.assign(Object.create({error:'no_food'}),{ok:false})],
 ['inherited unknown error',()=>Object.assign(Object.create({error:'future_error'}),{ok:false})],
 ['inherited undefined error',()=>Object.assign(Object.create({error:undefined}),{ok:false})],
 ['throwing own ok getter',()=>({get ok(){throw new Error('ok read');}})],
 ['throwing own error getter',()=>({ok:false,get error(){throw new Error('error read');}})],
 ['throwing inherited error getter',()=>Object.assign(Object.create({get error(){throw new Error('inherited read');}}),{ok:false})],
 ['throwing own-field inspection',()=>new Proxy({ok:true},{getOwnPropertyDescriptor(){throw new Error('descriptor read');}})],
 ['throwing error presence inspection',()=>new Proxy({ok:false},{has(){throw new Error('presence read');}})],
 ['revoked object',()=>{const {proxy,revoke}=Proxy.revocable({ok:true},{});revoke();return proxy;}],
];
for(const [label,make] of malformed){
 test(`NX316d malformed envelope: ${label}`,async()=>{
  const envelope=make();let clears=0,sends=0;
  const response=await settleQuanRequest(body,sent=>{
   sends++;assert.strictEqual(sent,body);return envelope;
  },()=>{clears++;});
  assert.equal(clears,0,'malformed envelope must preserve pending intent');
  assert.equal(response.uncertain,true);
  assert.deepEqual(response.result,{ok:false,error:'network'});
  assert.notStrictEqual(response.result,envelope,'malformed result must be normalized');
  assert.equal(sends,1,'no automatic retry');
 });
}

const wrongErrors=[
 ['undefined',undefined],['null',null],['true',true],['false',false],['number',1],
 ['array',[]],['object',{}],['boxed string',new String('no_food')],
 ['function',()=> 'no_food'],['symbol',Symbol('no_food')],['bigint',1n],
];
for(const [label,error] of wrongErrors){
 test(`NX316d false with own wrong-type error: ${label}`,async()=>{
  const envelope=Object.freeze({ok:false,error});let clears=0;
  const response=await settleQuanRequest(body,()=>envelope,()=>{clears++;});
  assert.equal(clears,0);
  assert.equal(response.uncertain,true);
  assert.deepEqual(response.result,{ok:false,error:'network'});
  assert.notStrictEqual(response.result,envelope);
 });
}

// Pin the existing vocabulary independently of production; no new definitive errors.
const definitive=[
 'bad_request','not_eligible','idempotency_conflict','place_invalid','too_crowded',
 'stock_remaining','not_open','market_far','bag_full','no_ingredients','stall_far',
 'npc_wait','daily_cap','no_food','insufficient_funds',
];
for(const error of definitive){
 test(`NX316d own definitive error clears exactly once: ${error}`,async()=>{
  const envelope=Object.freeze({ok:false,error,receipt:Object.freeze({requestId:body.requestId})});
  let clears=0,sends=0;
  const response=await settleQuanRequest(body,sent=>{
   sends++;assert.strictEqual(sent,body);return envelope;
  },()=>{clears++;});
  assert.strictEqual(response.result,envelope);
  assert.equal(response.uncertain,false);
  assert.equal(clears,1);
  assert.equal(sends,1);
 });
}

for(const [label,envelope] of [
 ['missing error',Object.freeze({ok:false,payload:Object.freeze({keep:'missing'})})],
 ...['future_error','network','offline','service_unavailable','account_changed','',
  'NO_FOOD',' no_food','no_food '].map(error=>[error,Object.freeze({ok:false,error,payload:Object.freeze({keep:error})})]),
 ['null-prototype missing error',Object.freeze(Object.assign(Object.create(null),{ok:false,payload:42}))],
 ['null-prototype unknown error',Object.freeze(Object.assign(Object.create(null),{ok:false,error:'future_error',payload:42}))],
]){
 test(`NX316d valid uncertain envelope retains identity and payload: ${label}`,async()=>{
  let clears=0;
  const response=await settleQuanRequest(body,()=>envelope,()=>{clears++;});
  assert.strictEqual(response.result,envelope);
  assert.equal(response.result.payload,envelope.payload);
  assert.equal(response.uncertain,true);
  assert.equal(clears,0);
 });
}

for(const [label,envelope] of [
 ['success',Object.freeze({ok:true,receipt:Object.freeze({requestId:body.requestId})})],
 ['success with definitive error metadata',Object.freeze({ok:true,error:'no_food'})],
 ['success with wrong-type error metadata',Object.freeze({ok:true,error:null})],
 ['null-prototype success',Object.freeze(Object.assign(Object.create(null),{ok:true,receipt:42}))],
 ['null-prototype definitive failure',Object.freeze(Object.assign(Object.create(null),{ok:false,error:'no_food',receipt:42}))],
 ['non-enumerable own ok',Object.freeze(Object.defineProperty({receipt:42},'ok',{value:true}))],
 ['shadowed hasOwnProperty',Object.freeze({ok:true,hasOwnProperty(){throw new Error('unused method');}})],
]){
 test(`NX316d valid acknowledgment retains identity: ${label}`,async()=>{
  let clears=0;
  const response=await settleQuanRequest(body,()=>envelope,()=>{clears++;});
  assert.strictEqual(response.result,envelope);
  assert.equal(response.uncertain,false);
  assert.equal(clears,1);
 });
}

for(const inherited of [false,true]){
 test(`NX316d success ignores ${inherited?'inherited':'own'} throwing error metadata`,async()=>{
  let reads=0,clears=0;
  const metadata={get error(){reads++;throw new Error('unused error metadata');}};
  const envelope=inherited?Object.assign(Object.create(metadata),{ok:true}):Object.defineProperty({ok:true},'error',Object.getOwnPropertyDescriptor(metadata,'error'));
  const response=await settleQuanRequest(body,()=>envelope,()=>{clears++;});
  assert.strictEqual(response.result,envelope);
  assert.equal(response.uncertain,false);
  assert.equal(clears,1);
  assert.equal(reads,0,'success must not inspect unused error metadata');
 });
}

test('NX316d valid getter fields are read once and retain the original object',async()=>{
 let okReads=0,errorReads=0,clears=0;
 const envelope={get ok(){okReads++;return okReads===1?false:'invalid';},
  get error(){errorReads++;return errorReads===1?'no_food':null;}};
 const response=await settleQuanRequest(body,()=>envelope,()=>{clears++;});
 assert.strictEqual(response.result,envelope);
 assert.equal(response.uncertain,false);
 assert.equal(clears,1);
 assert.equal(okReads,1);
 assert.equal(errorReads,1);
});

for(const mode of ['sync throw','rejection']){
 test(`NX316d send ${mode} normalizes to network without clearing or retrying`,async()=>{
  let sends=0,clears=0;const error=new Error(mode);
  const response=await settleQuanRequest(body,sent=>{
   sends++;assert.strictEqual(sent,body);
   if(mode==='sync throw')throw error;
   return Promise.reject(error);
  },()=>{clears++;});
  assert.deepEqual(response,{result:{ok:false,error:'network'},uncertain:true});
  assert.equal(clears,0);
  assert.equal(sends,1);
 });
}

for(const envelope of [{ok:true},{ok:false,error:'no_food'}]){
 test(`NX316d clear throws the original error after ${envelope.ok?'success':'definitive failure'}`,async()=>{
  const original=new Error('clear callback failed');let clears=0;
  await assert.rejects(settleQuanRequest(body,()=>envelope,()=>{clears++;throw original;}),
   error=>error===original,'clear failure must reject, not become a network result');
  assert.equal(clears,1);
 });
}

test('NX316d explicit retry reuses the same body and request key after malformed acknowledgment',async()=>{
 let pending=body,clears=0;const sent=[],keys=[];
 const acknowledged=Object.freeze({ok:true,receipt:Object.freeze({requestId:body.requestId})});
 const send=async request=>{
  sent.push(request);keys.push(request.requestId);
  return sent.length===1?{ok:'true'}:acknowledged;
 };
 const clear=()=>{clears++;pending=null;};
 const first=await settleQuanRequest(pending,send,clear);
 assert.equal(first.uncertain,true);
 assert.deepEqual(first.result,{ok:false,error:'network'});
 assert.strictEqual(pending,body);
 assert.equal(clears,0);
 assert.equal(sent.length,1,'only an explicit retry may send again');
 const retry=await settleQuanRequest(pending,send,clear);
 assert.equal(retry.uncertain,false);
 assert.strictEqual(retry.result,acknowledged);
 assert.equal(pending,null);
 assert.equal(clears,1);
 assert.equal(sent.length,2);
 assert.strictEqual(sent[0],body);
 assert.strictEqual(sent[1],body);
 assert.deepEqual(keys,[body.requestId,body.requestId]);
 assert.deepEqual(body,{kind:'cook',quantity:1,requestId:'nx316d-same-request'});
});
