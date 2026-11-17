import {httpError} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {vnDay} from '../game/persist.js';
import {parseKhoa} from '../../../js/shared/school_year.js';
import {POLY, inSite} from '../../../js/nq/site.js';

// Kept in lockstep with teachers.json by the image/import regression; no runtime JSON dependency.
export const TEACHER_IDS = Object.freeze(['nq_t01','nq_t02','nq_t03','nq_t04']);
const RULES = Object.freeze({founded:1920,gradeSpan:3,firstGrade:10,yearStart:'09-05',gradFrom:'06-01',maxAgeYears:90,
  legacySpan:Object.freeze({before:1956,min:2,max:4})});
const milestones = Object.freeze([100,500,1000]);
function nearSchool(entity) {
  const x=entity?.x,z=entity?.z;
  if (!Number.isFinite(x)||!Number.isFinite(z)) return false;
  if (inSite(x,z)) return true;
  // Ten metres of tolerance along the actual campus boundary, not a yard-centred circle.
  return POLY.some((a,i)=>{
    const b=POLY[(i+1)%POLY.length],dx=b[0]-a[0],dz=b[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)));
    return Math.hypot(x-a[0]-t*dx,z-a[1]-t*dz)<=10;
  });
}
function cohort(value,at) {
  if(value===null)return null;
  if(typeof value!=='string'||!/^\d{4}[–-]\d{4}$/.test(value))throw httpError(400,'bad_request');
  for(const role of ['student','alumni']){const parsed=parseKhoa(value,at,role,RULES);if(parsed.ok)return parsed.khoa;}
  throw httpError(400,'bad_request');
}
export function register(app,opts={}) {
  const now=()=>opts.now?.()??app.nowMs?.()??Date.now();
  const reads=createKeyedLimiter({rate:1,burst:6,max:20000});
  const posts=createKeyedLimiter({rate:.2,burst:4,max:20000});
  const cache=new Map();
  async function identity(req,limiter) {
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&app.has('auth')&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
    return gateActor(app,claims.sub);
  }
  async function totals(day,label,at) {
    const key=day+':'+(label??''),saved=cache.get(key);
    if(saved&&at>=saved.at&&at-saved.at<5000)return saved.value;
    const rows=(await app.db.query('SELECT khoa_label,n FROM nq_flower_totals WHERE day=$1::date AND (khoa_label IS NULL OR khoa_label=$2)',[day,label])).rows;
    const value={enabled:true,day,total:Number(rows.find(r=>r.khoa_label===null)?.n??0),khoa:label===null?null:{label,total:Number(rows.find(r=>r.khoa_label===label)?.n??0)}};
    cache.delete(key);
    if(cache.size>=2000)cache.delete(cache.keys().next().value);
    cache.set(key,{at,value});return value;
  }
  // Same bearer -> keyed limiter -> gateActor order even with the release switch off.
  app.http.use(async(req,res)=>{
    if(!['/v1/nq/flowers','/v1/nq/flowers/'].includes(req.path)||!['GET','HEAD','POST'].includes(req.method))return;
    req.nqFlowersActor=await identity(req,req.method==='POST'?posts:reads);
    if(app.config.nqFlowers?.enabled===true)return;
    if(req.method==='POST')throw httpError(503,'nq_flowers_off');
    res.json({enabled:false});return true;
  });
  app.http.get('/v1/nq/flowers',async req=>{
    const params=new URLSearchParams(req.query??''),keys=[...params.keys()],at=now();
    if(keys.length>1||keys.some(k=>k!=='khoa'))throw httpError(400,'bad_request');
    const label=cohort(params.has('khoa')?params.get('khoa'):null,at);
    return {...await totals(vnDay(at),label,at),milestones};
  });
  app.http.post('/v1/nq/flowers',async req=>{
    const body=req.json,at=now();
    if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==2||!Object.hasOwn(body,'teacherId')||!Object.hasOwn(body,'khoa')||!TEACHER_IDS.includes(body.teacherId))throw httpError(400,'bad_request');
    const label=cohort(body.khoa,at),day=vnDay(at),id=req.nqFlowersActor.accountId;
    const session=app.get('sessions').byAccount.get(id);
    if(!session?.conn||session.state!=='active'||!nearSchool(session.entity))throw httpError(403,'not_at_school');
    const counted=await app.db.tx(async q=>{
      // Match account erasure and serialize retries before the dedup/aggregate transaction.
      if(!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE",[id]))throw httpError(401,'unauthorized');
      const row=await q.one('INSERT INTO nq_flower_gifts(account_id,day) VALUES($1,$2::date) ON CONFLICT (account_id,day) DO NOTHING RETURNING day',[id,day]);
      if(!row)return false;
      await q.query(`INSERT INTO nq_flower_totals(day,khoa_label,n) VALUES($1::date,NULL,1)
        ON CONFLICT (day) WHERE khoa_label IS NULL DO UPDATE SET n=nq_flower_totals.n+1`,[day]);
      if(label!==null)await q.query(`INSERT INTO nq_flower_totals(day,khoa_label,n) VALUES($1::date,$2,1)
        ON CONFLICT (day,khoa_label) WHERE khoa_label IS NOT NULL DO UPDATE SET n=nq_flower_totals.n+1`,[day,label]);
      return true;
    });
    if(counted)for(const key of cache.keys())if(key.startsWith(day+':'))cache.delete(key);
    return {...await totals(day,label,at),counted};
  },{bodyLimit:256});
}
