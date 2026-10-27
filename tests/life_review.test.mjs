import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { seatCafe } from '../js/life_transport.js';
import { LIFE_POINTS } from '../js/shared/life.js';
import { vnHour } from '../js/game_time.js';

// Execute the production command closure without loading the renderer/DOM.
const source=readFileSync(new URL('../js/life.js',import.meta.url),'utf8');
const commandSource=source.slice(source.indexOf('  async function command('),source.indexOf('  buildWorld();'));
function client(net,storage=new Map()) {
  const make=new Function('ctx','sessionStorage','LIFE_POINTS',`
    let busy=false,seating=false,pending=null,options={},serverSkew=0,joinedPoint=null,inFlight=null,activeAction=null,queuedUser=false;
    const states=new Map(),online=()=>ctx.net.online;
    ${commandSource}
    return command;
  `);
  return make({net},{getItem:k=>storage.get(k),setItem:(k,v)=>storage.set(k,v),removeItem:k=>storage.delete(k)},LIFE_POINTS);
}

test('a click during background polling is retained once, including after a failed poll',async()=>{
  for(const failure of [false,true]){
    let release;const calls=[];
    const command=client({online:true,economyAccountId:()=> 'account',life:async body=>{
      calls.push(body.action);
      if(body.action==='poll')await new Promise(resolve=>{release=resolve;});
      if(body.action==='poll'&&failure)throw Error('poll disconnected');
      return {ok:true,serverAt:Date.now()};
    }});
    const point=LIFE_POINTS[0],poll=command(point,'poll'),join=command(point,'join');
    assert.equal(await command(point,'join'),null);
    assert.deepEqual(calls,['poll']);release();await poll;
    assert.equal((await join).ok,true);assert.deepEqual(calls,['poll','join']);
  }
});

test('a queued click cannot cross an account change; overlapping mutations stay suppressed',async()=>{
  let account='before',release;const calls=[];
  const command=client({online:true,economyAccountId:()=>account,life:async body=>{
    calls.push(body.action);await new Promise(resolve=>{release=resolve;});return {ok:true,serverAt:Date.now()};
  }});
  const point=LIFE_POINTS[0],poll=command(point,'poll'),join=command(point,'join');
  account='after';release();await poll;
  assert.equal((await join).error,'account_changed');assert.deepEqual(calls,['poll']);
  const purchase=command(point,'drink',{item:'tea'});
  assert.equal(await command(point,'drink',{item:'tea'}),null);
  release();assert.equal((await purchase).ok,true);assert.deepEqual(calls,['poll','drink']);
});
test('lost purchase response, offline retry and reload preserve one request and one debit',async()=>{
  let stage=0,debits=0;const receipts=new Map(),storage=new Map(),requests=[];
  const net={online:true,economyAccountId:()=> 'account',life:async body=>{
    requests.push(body.requestId);
    if(stage++===1)return {ok:false,error:'offline'};
    if(!receipts.has(body.requestId)){debits++;receipts.set(body.requestId,{ok:true,serverAt:Date.now(),balance:82000});}
    if(stage===1)return {ok:false,error:'network'};
    return receipts.get(body.requestId);
  }};
  let command=client(net,storage);const p=LIFE_POINTS[0];
  assert.equal((await command(p,'drink',{item:'brown'})).error,'network');
  assert.equal((await command(p,'drink',{item:'brown'})).error,'offline');
  assert.equal(storage.size,1);
  command=client(net,storage);
  assert.equal((await command(p,'drink',{item:'brown'})).balance,82000);
  assert.equal(new Set(requests).size,1);assert.equal(debits,1);assert.equal(storage.size,0);
});
test('temporary HTTP errors and thrown transport errors keep the pending intent',async()=>{
  const ids=[],storage=new Map();let step=0;
  const failures=[{ok:false,error:'network'},{ok:false,error:'rate_limited',status:429},{ok:false,error:'service_unavailable',status:503},{ok:false,error:'proxy_error',status:502}];
  const command=client({online:true,economyAccountId:()=> 'account',life:async body=>{
    ids.push(body.requestId);
    if(step<failures.length)return failures[step++];
    if(step++===failures.length)throw new Error('connection reset');
    return {ok:true,serverAt:Date.now()};
  }},storage);
  const p=LIFE_POINTS[0];
  for(let i=0;i<5;i++){
    assert.equal((await command(p,'drink',{item:'tea'})).ok,false);
    assert.equal(storage.size,1);
    assert.equal((await command(p,'drink',{item:'brown'})).error,'pending_request');
  }
  assert.equal((await command(p,'drink',{item:'tea'})).ok,true);
  assert.equal(new Set(ids).size,1);assert.equal(storage.size,0);
});
test('cafe chooses vacant D1 chair after A leaves and B stays at chair 1',async()=>{
  const holders=new Map([[1,'B']]);let rollback=0,chair;
  assert.equal(await seatCafe(4,async n=>{if(holders.has(n))return false;holders.set(n,'C');chair=n;return true;},async()=>rollback++),true);
  assert.equal(chair,0);assert.equal(holders.get(1),'B');assert.equal(rollback,0);
  // All four occupied, including chairs held through the original bench flow.
  assert.equal(await seatCafe(4,async()=>false,async()=>rollback++),false);assert.equal(rollback,1);
  // BUSY on the first choice must still try the next physical chair.
  const tried=[];assert.equal(await seatCafe(4,async n=>{tried.push(n);return n===2;},async()=>rollback++),true);
  assert.deepEqual(tried,[0,1,2]);
});
test('shared VN clock uses real elapsed time and exact 05:00/07:00 boundaries',()=>{
  const start=Date.parse('2026-10-25T06:00:00+07:00');
  assert.equal(vnHour(start),6);assert.equal(vnHour(start+180000),6.05);
  assert.equal(vnHour(Date.parse('2026-10-25T05:00:00+07:00')),5);
  assert.equal(vnHour(start+3600000),7);
});
