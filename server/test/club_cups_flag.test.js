import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {register} from '../src/api/cups.js';
import {createClubCups} from '../src/game/club_cups.js';
import {createRouter} from '../src/http/router.js';
import {setup} from '../../tests/v2/fixtures/g17b_server.mjs';

const scan = value=>{if(value && typeof value === 'object')for(const [k,v] of Object.entries(value)){assert.doesNotMatch(k,/money|wallet|price|balance|vnd/i);scan(v);}};
function host(db, enabled) {
  const services=new Map(),stops=[],timers=[],routes=[],subscriptions=[];
  const router=createRouter({name:'cups-test',log:{warn(){},error(){}},allowNoOrigin:true});
  const app={db,config:{v2:{enabled}},provide:(k,v)=>services.set(k,v),has:k=>services.has(k),get:k=>services.get(k),
    onStop:fn=>stops.push(fn),timers:{every(ms,name,fn){const row={ms,name,fn,cancelled:false};timers.push(row);return ()=>{row.cancelled=true;};}},
    http:{get(path,fn,opts){routes.push(['GET',path]);router.get(path,fn,opts);},post(path,fn,opts){routes.push(['POST',path]);router.post(path,fn,opts);}},
    bus:{on(...args){subscriptions.push(args);return ()=>{};}},log:{warn(){}}};
  return {app,router,services,stops,timers,routes,subscriptions};
}
async function serve(t,router) {
  const server=http.createServer(async(req,res)=>{
    const chunks=[];for await(const c of req)chunks.push(c);
    const input={method:req.method,path:new URL(req.url,'http://localhost').pathname,url:req.url,headers:req.headers,ip:'127.0.0.1',body:async()=>Buffer.concat(chunks),query:''};
    const response={sent:false,aborted:false,json(obj,status=200,headers={}){this.sent=true;res.writeHead(status,{'content-type':'application/json',...headers});res.end(JSON.stringify(obj));},
      send(status,headers,body){this.sent=true;res.writeHead(status,headers);res.end(body);},text(value,status=200){res.writeHead(status);res.end(value);},
      error(status,code,extra){this.json({error:code,...extra},status);}};
    await router.handle(input,response);
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>new Promise(resolve=>server.close(resolve)));
  return `http://127.0.0.1:${server.address().port}`;
}

test('v2 cups flag off is an inert import/register and real HTTP 404; club scenario identical',async t=>{
  const before=process.env.V2_ENABLED;delete process.env.V2_ENABLED;t.after(()=>{if(before===undefined)delete process.env.V2_ENABLED;else process.env.V2_ENABLED=before;});
  const f=await setup(t,{factory:createClubCups}),h=host(f.db,undefined),c=await f.club(),a=await f.actor({clubId:c,role:'leader'});
  const command={kind:'notice',text:'Hen nhau o ben song',reqId:randomUUID()};
  const result=await f.clubs.command(a,command),state=await f.clubs.state(a),counts=await f.counts();
  await register(h.app);
  assert.deepEqual(h.routes,[]);assert.deepEqual(h.timers,[]);assert.deepEqual(h.subscriptions,[]);assert.equal(h.services.size,0);assert.equal(h.stops.length,0);
  assert.deepEqual(await f.clubs.command(a,command),result);assert.deepEqual(await f.clubs.state(a),state);assert.deepEqual(await f.counts(),counts);
  const base=await serve(t,h.router);assert.equal((await fetch(base+'/v1/cups')).status,404);
  const hostile=new Proxy({}, {get(){throw Error('disabled registration touched app');}});await register(hostile,{enabled:false});
});

test('flag on exposes gated exact-key routes, a cancellable 60-s timer and no financial response keys',async t=>{
  const f=await setup(t,{factory:createClubCups}),h=host(f.db,true),c=await f.club(),a=await f.actor({clubId:c}),minor=await f.actor({band:'14-15'});
  h.services.set('auth',{verifyAccess:async token=>({sub:token})});
  h.services.set('talents',{stateInTransaction:async()=>({earnedPoints:6,nodes:[],rank:{}}),rankModifiers:()=>({})});
  let canPlay=true;h.services.set('quest3Authority',{context:async()=>({canPlay,dailyLimitReached:false})});
  await register(h.app,{now:f.now,bus:f.bus});assert.equal(h.routes.length,5);assert.equal(h.timers.length,1);assert.equal(h.timers[0].ms,60000);
  const base=await serve(t,h.router),call=async(path,body,id=a)=>{const res=await fetch(base+path,{method:body===undefined?'GET':'POST',headers:{authorization:'Bearer '+id,'content-type':'application/json'},...(body===undefined?{}:{body:JSON.stringify(body)})});return {status:res.status,body:await res.json()};};
  assert.equal((await fetch(base+'/v1/cups')).status,401);
  assert.equal((await call('/v1/cups',undefined,minor)).status,403);canPlay=false;assert.equal((await call('/v1/cups')).status,403);canPlay=true;
  const state=await call('/v1/cups');assert.equal(state.status,200);assert.equal(state.body.weekKey,'2026-11-02');scan(state.body);
  for(const [path,body] of [['/v1/cups/register',{kind:'job',reqId:randomUUID(),score:999}],['/v1/cups/relay/create',{reqId:randomUUID(),extra:true}],['/v1/cups/relay/join',{teamId:'fake',reqId:randomUUID()}],['/v1/cups/relay/start',{teamId:randomUUID()}]])assert.equal((await call(path,body)).status,400);
  const body={kind:'job',reqId:randomUUID()},one=await call('/v1/cups/register',body);assert.equal(one.status,200);scan(one.body);assert.deepEqual(await call('/v1/cups/register',body),one);
  await h.timers[0].fn();for(const stop of h.stops)stop();assert.equal(h.timers[0].cancelled,true);
});
