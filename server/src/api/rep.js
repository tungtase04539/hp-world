import fs from 'node:fs';
import {createRepBoards} from '../game/rep_boards.js';
import {parseBool} from '../game/v2/registry.js';
import {v2bus} from '../game/v2/bus.js';
import {REP_PROPOSALS} from '../../../js/shared/v2/rep/boards.js';
import {httpError} from '../http/router.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {isUuid} from '../chat/util.js';

// I1 supplies a G0 feature adapter; this file is inert until explicitly registered.
export async function register(app,opts={}) {
  if((opts.enabled??app.config?.v2?.enabled??parseBool(process.env.V2_ENABLED))!==true)return;
  const service=name=>app.has(name)?app.get(name):null;
  const tables=opts.tables??{jobs:JSON.parse(fs.readFileSync(new URL('../../../content/v2/jobs.json',import.meta.url),'utf8'))};
  const now=opts.now??(()=>app.nowMs?.()??Date.now()); // Injected UTC epoch ms, as in jobs4.
  const limiter=createKeyedLimiter({rate:2,burst:20,max:20000}); // G17 proposal; clubs gate's existing policy.
  const rep=createRepBoards({db:app.db,now,tables,sources:opts.sources??null,bus:opts.bus??v2bus,
    trust:()=>{const t=service('trust');return t?{inputs:id=>t.inputs(id),config:app.config?.trust}:null;},sessions:()=>service('sessions')});
  if (opts.deferInitial !== true) await rep.refresh();
  app.provide('rep',rep);
  const cancellations=[app.timers.every(REP_PROPOSALS.refreshS*1000,'v2_rep_refresh',()=>rep.refresh()),
    app.timers.every(60000,'v2_rep_visits',()=>rep.sampleVisits())];
  app.onStop(()=>{for(const cancel of cancellations)cancel?.();});
  async function account(req) {
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&service('auth')&&await service('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
    const a=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if(a?.status!=='active'||!['16-17','18+'].includes(a.age_band))throw httpError(403,'not_eligible');
    const ctx=await service('quest3Authority')?.context(claims.sub);
    if(!ctx?.canPlay||ctx.dailyLimitReached)throw httpError(403,'not_eligible');
    return claims.sub;
  }
  function exact(obj,keys,required=[]) {
    if(!obj||typeof obj!=='object'||Array.isArray(obj)||Object.keys(obj).some(k=>!keys.includes(k))||
      required.some(k=>!Object.hasOwn(obj,k))||Object.values(obj).some(v=>typeof v!=='string'))throw httpError(400,'bad_request');
    return obj;
  }
  function query(req,keys) {
    const params=new URLSearchParams(req.query??'');
    if([...params.keys()].some(k=>params.getAll(k).length!==1))throw httpError(400,'bad_request');
    return exact(req.queryObj??Object.fromEntries(params),keys);
  }
  const safe=fn=>async req=>{try{return await fn(req);}catch(e){
    if(e.status)throw httpError(e.status,e.code||e.message);
    if(e.code==='23505')throw httpError(409,'already_voted');
    app.log?.warn('rep request failed',{code:e.code||'internal'});throw httpError(503,'service_unavailable');
  }};
  app.http.get('/v1/rep',safe(async req=>{const id=await account(req);query(req,[]);return rep.board(id);}));
  app.http.get('/v1/rep/board',safe(async req=>{
    const id=await account(req),q=query(req,['board','job','scope']);if(!q.board)throw httpError(400,'bad_request');return rep.board(id,q);
  }));
  app.http.get('/v1/rep/votes',safe(async req=>{const id=await account(req);query(req,[]);return rep.votes(id);}));
  app.http.post('/v1/rep/vote',safe(async req=>{
    const id=await account(req);query(req,[]);const b=exact(req.json,['target','reqId'],['target','reqId']);
    if(!isUuid(b.target)||!isUuid(b.reqId))throw httpError(400,'bad_request');return rep.vote(id,b);
  }),{bodyLimit:2048});
}
