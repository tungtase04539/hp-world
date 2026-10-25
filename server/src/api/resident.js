import { createResidentStore } from '../game/resident.js';
import { httpError } from '../http/router.js';
import { isUuid } from '../chat/util.js';
import { createKeyedLimiter } from '../game/ratelimit.js';
import {createResidentCohort} from '../game/resident_cohort.js';
export function register(app){
  const store=createResidentStore(app.db),limiter=createKeyedLimiter({rate:1,burst:8,max:20000});app.provide('resident',store);
  async function identity(req){
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&app.has('auth')&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub))throw httpError(429,'rate_limited');
    const row=await app.db.one('SELECT status,age_band FROM accounts WHERE id=$1',[claims.sub]);
    if(row?.status!=='active'||row.age_band==='u12')throw httpError(403,'not_eligible');return claims.sub;
  }
  const safe=fn=>async req=>{try{return await fn(req);}catch(e){if(e.status)throw e;throw httpError(e.message==='bad_request'?400:503,e.message==='bad_request'?'bad_request':'service_unavailable');}};
  let cohort;
  app.http.post('/v1/resident/cohort',safe(async req=>{
    const id=await identity(req);
    if(!req.json||typeof req.json!=='object'||Array.isArray(req.json)||Object.keys(req.json).length)throw httpError(400,'bad_request');
    if(!app.has('social'))throw httpError(503,'service_unavailable');
    cohort??=createResidentCohort({db:app.db,progress:store,social:app.get('social'),canPlay:async account=>app.has('quest3Authority')&&(await app.get('quest3Authority').context(account))?.canPlay===true});
    try{return await cohort.find(id);}catch(e){if(e.message==='not_eligible')throw httpError(403,'not_eligible');throw e;}
  }),{bodyLimit:64});
  app.http.get('/v1/resident',safe(async req=>store.read(await identity(req))));
  app.http.post('/v1/resident',safe(async req=>store.write(await identity(req),req.json)),{bodyLimit:8192});
  app.admin.get('/admin/api/resident/metrics',()=>store.metrics(),{auth:'admin'});
}
