import crypto from 'node:crypto';
import {httpError,createRouter} from '../http/router.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid,extraEnv} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {createIpAllow,createHostAllow,safeEqual,SEC_HEADERS} from '../admin/security.js';
import {AOI,NET} from '../../../js/shared/constants.js';
import {givenName} from '../../../js/shared/person_name.js';
import {isMinor} from '../../../js/shared/safety.js';
import {inSite} from '../../../js/nq/site.js';
import {normalizeId,needsReview} from './nq_id_rules.js';

const MAX=20000,RETAIN_MS=30*60000,REPORT_MAX=2000,DENY_MAX=5000;
const active=s=>!!s?.conn&&s.state==='active';
const chanOf=s=>{const k=Number(s?.channel);return Number.isInteger(k)&&k>=1?k:1;};
const exact=(v,keys)=>v&&typeof v==='object'&&!Array.isArray(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const same=(a,b)=>a?.kind===b?.kind&&a?.given===b?.given&&a?.name===b?.name&&a?.khoa===b?.khoa;

export function register(app,opts={}){
  const now=()=>opts.now?.()??app.nowMs?.()??Date.now();
  const ids=new Map(),reports=new Map(),personalReports=new Map(),denied=new Set();
  const secret=crypto.randomBytes(32);
  // NQIDQA1: moderation belongs to one account/name, never everyone called An.
  const hashOf=(accountId,row)=>row.name||row.given?crypto.createHmac('sha256',secret).update(accountId+'\0'+(row.name??row.given)).digest('hex').slice(0,12):null;
  const denyKey=(id,hash)=>id+':'+hash;
  const readLimiter=createKeyedLimiter({rate:.4,burst:6,max:MAX});
  const postLimiter=createKeyedLimiter({rate:.2,burst:3,max:MAX});
  const reportLimiter=createKeyedLimiter({rate:.05,burst:3,max:MAX});
  const reportN=Math.max(2,app.config.nqId?.reportN??3);
  let swept=-Infinity;
  const sessions=()=>app.get('sessions').byAccount;
  function sweep(at){
    if(at-swept<60000)return;swept=at;
    const live=sessions();
    for(const [id,value]of ids){const s=live.get(id);if(active(s))value.at=at;else{
      const disconnected=Number(s?.limboUntil)-NET.RESUME_S*1000;
      const seen=Number.isFinite(disconnected)?Math.max(value.at,disconnected):value.at;
      if(at-seen>RETAIN_MS)ids.delete(id);
    }}
    for(const [hash,report]of reports)if(!ids.has(report.accountId)&&at-report.at>RETAIN_MS){reports.delete(hash);clearPersonal(hash);}
    for(const key of personalReports.keys()){const [id,hash]=key.split(':');if(ids.get(id)?.hash!==hash)personalReports.delete(key);}
  }
  function downgrade(accountId,band){
    const previous=ids.get(accountId);
    if(!isMinor(band)||!previous?.row.name)return;
    const row={kind:previous.row.kind,given:givenName(previous.row.name),khoa:previous.row.khoa};
    // Round 2: the given name alone is judged again; a held one stays hidden.
    ids.set(accountId,{row,at:previous.at,hash:hashOf(accountId,row),...(needsReview({given:row.given})?{pending:true}:{})});
    if(reports.get(previous.hash)?.accountId===accountId){reports.delete(previous.hash);clearPersonal(previous.hash);}
  }
  app.bus.on('account:age_band',({accountId,band}={})=>downgrade(accountId,band));
  app.bus.on('player:leave',({session}={})=>{const row=ids.get(session?.accountId);if(row)row.at=now();});
  function clearPersonal(hash){for(const key of personalReports.keys())if(key.endsWith(':'+hash))personalReports.delete(key);}
  function queued(accountId,value){
    let q=reports.get(value.hash);
    if(!q){if(reports.size>=REPORT_MAX){const oldest=reports.keys().next().value;reports.delete(oldest);clearPersonal(oldest);}q={accountId,row:value.row,reporters:new Set(),at:now(),held:false,allowed:false};reports.set(value.hash,q);}
    return q;
  }
  function blocked(a,b){
    if(!app.has('chat'))return false;
    const chat=app.get('chat');return chat.blocks?.(a)?.has(b)||chat.blocks?.(b)?.has(a);
  }
  function near(accountId){
    const s=sessions().get(accountId),e=s?.entity,result=[];
    if(!active(s)||!Number.isFinite(e?.x)||!Number.isFinite(e?.z))return result;
    // FB-NQID 19/11 (owner): name and cohort exist only inside the campus. A viewer outside
    // it is sent nobody, and a player outside it is sent to nobody (six-vertex polygon test).
    if(!inSite(e.x,e.z))return result;
    const ch=chanOf(s),radius=AOI.RADIUS_MAX;
    app.get('social').sessionsNear(e.x,e.z,radius,other=>{
      if(!active(other)||other.accountId===accountId||chanOf(other)!==ch||!Number.isInteger(other.netId)||other.netId<=0||!other.entity||blocked(accountId,other.accountId))return;
      if(Object.hasOwn(other,'ageBand'))downgrade(other.accountId,other.ageBand);
      const value=ids.get(other.accountId);if(!value||!inSite(other.entity.x,other.entity.z))return;
      const d2=(other.entity.x-e.x)**2+(other.entity.z-e.z)**2;
      if(!Number.isFinite(d2)||d2>radius*radius)return;
      result.push({session:other,value,d2});
    },ch);
    result.sort((a,b)=>a.d2-b.d2||a.session.netId-b.session.netId);return result;
  }
  // FB-NQID round 2: hold-by-default. `pending` lives on the stored row, so a review
  // entry evicted from the bounded queue never makes its name visible.
  const waiting=value=>value?.pending===true&&reports.get(value.hash)?.allowed!==true;
  function project(accountId,{session,value}){
    const q=reports.get(value.hash),hide=waiting(value)||q?.held||personalReports.get(denyKey(session.accountId,value.hash))?.has(accountId)||denied.has(denyKey(session.accountId,value.hash));
    const {kind,khoa}=value.row;
    return {netId:session.netId,kind,...(!hide&&value.row.name?{name:value.row.name}:{}),...(!hide&&value.row.given?{given:value.row.given}:{}),khoa};
  }
  async function identity(req,limiter){
    const token=/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1];
    const claims=token&&app.has('auth')&&await app.get('auth').verifyAccess(token).catch(()=>null);
    if(!isUuid(claims?.sub))throw httpError(401,'unauthorized');
    if(!limiter.take(claims.sub,now()))throw httpError(429,'rate_limited');
    const actor=await gateActor(app,claims.sub);downgrade(actor.accountId,actor.ageBand);return actor;
  }
  // As nq_look: authentication, account limiter and actor gate precede JSON.
  app.http.use(async(req,res)=>{
    const root=['/v1/nq/id','/v1/nq/id/'].includes(req.path),report=['/v1/nq/id/report','/v1/nq/id/report/'].includes(req.path);
    if(!(root&&['GET','HEAD','POST','DELETE'].includes(req.method)||report&&req.method==='POST'))return;
    req.nqIdActor=await identity(req,report?reportLimiter:['POST','DELETE'].includes(req.method)?postLimiter:readLimiter);
    if(app.config.nqId?.enabled===true)return;
    if(!['GET','HEAD'].includes(req.method))throw httpError(503,'nq_id_off');
    res.json({enabled:false,ids:[]});return true;
  });
  app.http.post('/v1/nq/id',req=>{
    const actor=req.nqIdActor,row=normalizeId(req.json,{ageBand:actor.ageBand,nowMs:now()});
    if(!row)throw httpError(400,'bad_request');
    const hash=hashOf(actor.accountId,row);if(hash&&denied.has(denyKey(actor.accountId,hash)))throw httpError(400,'bad_request');
    sweep(now());
    const previous=ids.get(actor.accountId),review=!!hash&&needsReview(row);
    if(!same(previous?.row,row)){
      if(!previous&&ids.size>=MAX)throw httpError(503,'nq_id_full');
      if(previous?.hash!==hash){const old=reports.get(previous?.hash);if(old?.accountId===actor.accountId&&old.allowed)reports.delete(previous.hash);}
      const value={row,at:now(),hash,...(review?{pending:true}:{})};ids.set(actor.accountId,value);
      if(review)queued(actor.accountId,value);
    }else if(previous.pending&&!reports.has(previous.hash))queued(actor.accountId,previous);
    return {enabled:true,self:row,...(waiting(ids.get(actor.accountId))?{pending:true}:{})};
  },{bodyLimit:256});
  app.http.delete('/v1/nq/id',req=>{sweep(now());ids.delete(req.nqIdActor.accountId);return {enabled:true,self:null};},{bodyLimit:256});
  app.http.get('/v1/nq/id',req=>{
    if(Object.keys(req.queryObj).length)throw httpError(400,'bad_request');sweep(now());
    const id=req.nqIdActor.accountId;
    return {enabled:true,self:ids.get(id)?.row??null,...(waiting(ids.get(id))?{pending:true}:{}),ids:near(id).slice(0,128).map(value=>project(id,value))};
  });
  app.http.post('/v1/nq/id/report',req=>{
    const body=req.json;if(!exact(body,['netId'])||!Number.isInteger(body.netId)||body.netId<=0)throw httpError(400,'bad_request');
    sweep(now());const id=req.nqIdActor.accountId,target=near(id).find(x=>x.session.netId===body.netId);
    if(!target?.value.hash)throw httpError(404,'not_found');
    const q=queued(target.session.accountId,target.value);
    const key=denyKey(target.session.accountId,target.value.hash);
    if(!personalReports.has(key)){if(personalReports.size>=REPORT_MAX)personalReports.delete(personalReports.keys().next().value);personalReports.set(key,new Set());}
    personalReports.get(key).add(id);
    q.reporters.add(id);if(!q.allowed&&q.reporters.size>=reportN)q.held=true;
    return {ok:true};
  },{bodyLimit:64});
  const adminRead=req=>{
    if(Object.keys(req.queryObj).length)throw httpError(400,'bad_request');sweep(now());
    return {reports:[...reports].map(([hash,q])=>({hash,accountId:q.accountId,row:{...q.row},reporters:q.reporters.size,at:q.at,held:q.held,allowed:q.allowed,pending:ids.get(q.accountId)?.hash===hash&&waiting(ids.get(q.accountId))}))};
  };
  const adminReview=req=>{
    const b=req.json;if(!exact(b,['hash','action'])||typeof b.hash!=='string'||!/^[a-f0-9]{12}$/.test(b.hash)||!['allow','deny'].includes(b.action))throw httpError(400,'bad_request');
    const q=reports.get(b.hash);if(!q)throw httpError(404,'not_found');
    q.held=false;q.reporters.clear();clearPersonal(b.hash);q.allowed=b.action==='allow';
    if(b.action==='deny'){
      const key=denyKey(q.accountId,b.hash);if(!denied.has(key)&&denied.size>=DENY_MAX)denied.delete(denied.values().next().value);denied.add(key);
    }else denied.delete(denyKey(q.accountId,b.hash));
    return {ok:true};
  };
  app.admin.get('/admin/api/nq/id/reports',adminRead,{auth:'admin'});
  app.admin.post('/admin/api/nq/id/review',adminReview,{auth:'admin',bodyLimit:256});
  // The existing admin listener has an inner catch-all; preserve its boundaries.
  const admin=createRouter({auth:{admin:req=>safeEqual(/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1],app.config.secrets.adminToken)}});
  admin.get('/admin/api/nq/id/reports',adminRead,{auth:'admin'});
  admin.post('/admin/api/nq/id/review',adminReview,{auth:'admin',bodyLimit:256});
  const ipOk=createIpAllow(extraEnv(app,'ADMIN_ALLOW_IPS')),hostOk=createHostAllow(extraEnv(app,'ADMIN_ALLOW_HOSTS'));
  app.admin.use(async(req,res)=>{
    if(!['/admin/api/nq/id/reports','/admin/api/nq/id/review'].includes(req.path))return;
    const deny=(status,error)=>{res.json({error},status,SEC_HEADERS);return true;};
    if(!ipOk(req.ip))return deny(403,'forbidden_ip');if(!hostOk(req.headers.host))return deny(403,'forbidden_host');
    const origin=req.headers.origin;if(origin&&origin.toLowerCase()!==`http://${String(req.headers.host).toLowerCase()}`)return deny(403,'origin_not_allowed');
    if(!['GET','HEAD'].includes(req.method)&&!String(req.headers['content-type']||'').startsWith('application/json'))return deny(415,'json_required');
    if(origin)delete req.headers.origin;
    await admin.handle(req,{get sent(){return res.sent;},get aborted(){return res.aborted;},send:(status,headers,body)=>res.send(status,{...SEC_HEADERS,...headers},body)});return true;
  });
  // FB-NQID: role lookup for the cohort wall. Role and cohort only; never a name.
  app.nqIdRole=accountId=>{
    if(app.config.nqId?.enabled!==true)return null;
    const row=ids.get(accountId)?.row;return row?{kind:row.kind,khoa:row.khoa}:null;
  };
  // Counts only; no stored identity enters diagnostics.
  app.nqIdStats=()=>({rows:ids.size,reports:reports.size,held:[...reports.values()].filter(q=>q.held).length,pending:[...ids.values()].filter(waiting).length});
}
