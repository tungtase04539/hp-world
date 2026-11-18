import fs from 'node:fs';
import {httpError, createRouter} from '../http/router.js';
import {createIpAllow, createHostAllow, safeEqual, SEC_HEADERS} from '../admin/security.js';
import {gateActor} from '../http/actor_gate.js';
import {isUuid, extraEnv} from '../chat/util.js';
import {createKeyedLimiter} from '../game/ratelimit.js';
import {vnDay} from '../game/persist.js';
import {trustFor, readsFree} from '../../../js/shared/trust.js';
import {checkBoardText, composeTemplate} from '../../../js/nq/board/rules.js';
import {parseKhoa} from '../../../js/nq/wall/wall.js';
export {parseKhoa};

const templates = JSON.parse(fs.readFileSync(new URL('../../../content/nq/board_templates.json', import.meta.url), 'utf8'));
const plain = value => value && typeof value === 'object' && !Array.isArray(value);
const exact = (value, keys) => plain(value) && Object.keys(value).length === keys.length && keys.every(key => Object.hasOwn(value,key));
const surfaces = new Set(['board','wall']);
const columns = 'id,surface,kind,tpl,text,sig,khoa,day::text AS day,created_at';
const project = row => ({id:String(row.id), surface:row.surface, kind:row.kind, tpl:row.tpl, text:row.text,
  sig:row.sig, khoa:row.khoa, day:row.day, at:new Date(row.created_at).getTime()});

export function register(app, opts={}) {
  const now = () => opts.now?.() ?? app.nowMs?.() ?? Date.now();
  const readLimiter = createKeyedLimiter({rate:2, burst:12, max:20000});
  const postLimiter = createKeyedLimiter({rate:1, burst:4, max:20000});
  async function identity(req, limiter) {
    const token = /^Bearer (.{1,4096})$/.exec(req.headers.authorization || '')?.[1];
    const claims = token && app.has('auth') && await app.get('auth').verifyAccess(token).catch(() => null);
    if (!isUuid(claims?.sub)) throw httpError(401,'unauthorized');
    if (!limiter.take(claims.sub,now())) throw httpError(429,'rate_limited');
    return gateActor(app,claims.sub);
  }
  async function freeSay(actor) {
    try {
      if (!readsFree(actor.ageBand) || !app.has('trust')) return false;
      const trust=app.get('trust'), input=await trust.inputs(actor.accountId);
      if (!input) return false;
      let enabled=app.config.safety?.chatFreeText === true;
      if (app.has('safetySwitch')) enabled=app.get('safetySwitch').chatFreeText() === true;
      const backlog=trust.backlog();
      if (typeof backlog?.over !== 'boolean') return false;
      return trustFor({...input,band:actor.ageBand,freeTextEnabled:enabled,backlog:backlog.over},now(),app.config.trust).caps.freeSay === true;
    } catch { return false; }
  }
  async function validate(body, actor) {
    if (!surfaces.has(body?.surface) || !['tpl','free'].includes(body?.kind)) throw httpError(400,'bad_request');
    const field=body.kind==='tpl'?'tpl':'text', signature=body.surface==='board'?'sig':'khoa';
    if (!exact(body,['surface','clientId','kind',field,signature]) || typeof body.clientId!=='string' || !/^[A-Za-z0-9_.:-]{1,64}$/.test(body.clientId) || /[\r\n]/.test(body.clientId)) throw httpError(400,'bad_request');
    let khoa=null;
    if (body.surface==='board') {
      if (!['student','alumni','parent'].includes(body.sig)) throw httpError(400,'bad_request');
    } else {
      khoa=parseKhoa(body.khoa,{nowMs:now()})?.label;
      if (!khoa) throw httpError(400,'bad_request');
    }
    if (body.kind==='tpl') {
      if (!exact(body.tpl,['o','t','w']) || Object.values(body.tpl).some(v=>typeof v!=='string') || composeTemplate(templates,body.tpl,'vi')===null) throw httpError(400,'bad_request');
    } else {
      if (typeof body.text!=='string') throw httpError(400,'bad_request');
      if (!await freeSay(actor)) throw httpError(403,'free_text_not_allowed');
      const verdict=checkBoardText(body.text,{freeSay:true,schoolNames:templates.schoolNames});
      if (!verdict.ok || !verdict.text.trim() || [...body.text].length>140) throw httpError(422,'text_refused');
    }
    if (body.surface!=='board') {
      // FB-NQID: with identities on, a stored non-alumnus identity cannot sign a cohort
      // wall. No stored identity (NQ_ID off, restart, old client) keeps the former rule,
      // so this is a courtesy check on a self-declared role, not an access control.
      // Looked up per request: api/nq-id registers after this module. Round 2: checked
      // last, so every malformed or refused note keeps its own 400/403/422 answer.
      const role=app.config.nqId?.enabled===true&&typeof app.nqIdRole==='function'?app.nqIdRole(actor.accountId):null;
      if (role && role.kind!=='a') throw httpError(403,'alumni_only');
    }
    return {...body,khoa};
  }
  // Authenticate before the router reads or parses a POST body as well.
  app.http.use(async(req,res)=>{
    if(!['/v1/nq/board','/v1/nq/board/'].includes(req.path))return;
    if(!['GET','HEAD','POST'].includes(req.method))return;
    req.nqActor=await identity(req,req.method==='POST'?postLimiter:readLimiter);
    if(app.config.nqBoard?.enabled===true)return;
    if(req.method==='POST')throw httpError(503,'nq_board_off');
    res.json({enabled:false,entries:[]});return true;
  });
  app.http.get('/v1/nq/board',async req => {
    const actor=req.nqActor;
    const surface=req.queryObj.surface;
    if (!surfaces.has(surface) || Object.keys(req.queryObj).some(key=>key!=='surface')) throw httpError(400,'bad_request');
    const rows=(await app.db.query(`SELECT ${columns} FROM nq_board_entries WHERE surface=$1 AND NOT hidden
      AND ($2::boolean OR kind='tpl') ORDER BY created_at DESC,id DESC LIMIT $3`,[surface,readsFree(actor.ageBand),surface==='board'?120:240])).rows;
    return {enabled:true,entries:rows.map(project)};
  });
  app.http.post('/v1/nq/board',async req => {
    const actor=req.nqActor;
    const body=await validate(req.json,actor), at=now(), day=vnDay(at);
    const row=await app.db.tx(async q => {
      // Serialize both surfaces, retries and daily admission for this account.
      if (!await q.one('SELECT id FROM accounts WHERE id=$1 FOR UPDATE',[actor.accountId])) throw httpError(401,'unauthorized');
      const existing=await q.one(`SELECT ${columns} FROM nq_board_entries WHERE account_id=$1 AND surface=$2 AND client_id=$3`,[actor.accountId,body.surface,body.clientId]);
      if (existing) return existing;
      const used=await q.one('SELECT count(*)::int AS n FROM nq_board_entries WHERE account_id=$1 AND surface=$2 AND day=$3::date',[actor.accountId,body.surface,day]);
      if (used.n >= (body.surface==='board'?5:1)) throw httpError(409,'daily_limit');
      return q.one(`INSERT INTO nq_board_entries(account_id,surface,client_id,kind,tpl,text,sig,khoa,day,created_at)
        VALUES($1,$2,$3,$4,$5::jsonb,$6,$7,$8,$9::date,$10) RETURNING ${columns}`,
      [actor.accountId,body.surface,body.clientId,body.kind,body.kind==='tpl'?JSON.stringify(body.tpl):null,
        body.kind==='free'?body.text:null,body.surface==='board'?body.sig:null,body.khoa,day,new Date(at)]);
    });
    return {enabled:true,entry:project(row)};
  },{bodyLimit:4096});
  const adminRead=async req => {
    const surface=req.queryObj.surface;
    if (surface!==undefined&&!surfaces.has(surface)) throw httpError(400,'bad_request');
    const rows=(await app.db.query(`SELECT ${columns},hidden FROM nq_board_entries WHERE ($1::text IS NULL OR surface=$1) ORDER BY created_at DESC,id DESC LIMIT 240`,[surface??null])).rows;
    return {entries:rows.map(row=>({...project(row),hidden:row.hidden}))};
  };
  const adminHide=async req => {
    const body=req.json;
    if (!exact(body,['id','hidden']) || typeof body.id!=='string' || !/^[1-9][0-9]{0,18}$/.test(body.id) || typeof body.hidden!=='boolean') throw httpError(400,'bad_request');
    const row=await app.db.one('UPDATE nq_board_entries SET hidden=$2 WHERE id=$1 RETURNING id,hidden',[body.id,body.hidden]);
    if (!row) throw httpError(404,'not_found');
    return {id:String(row.id),hidden:row.hidden};
  };
  app.admin.get('/admin/api/nq/board',adminRead,{auth:'admin'});
  app.admin.post('/admin/api/nq/board/hide',adminHide,{auth:'admin',bodyLimit:256});
  // admin/index owns a catch-all inner router. Dispatch these two extensions
  // before it, retaining the same IP, Host, origin and JSON write boundaries.
  const admin=createRouter({auth:{admin:req=>safeEqual(/^Bearer (.{1,4096})$/.exec(req.headers.authorization||'')?.[1],app.config.secrets.adminToken)}});
  admin.get('/admin/api/nq/board',adminRead,{auth:'admin'});
  admin.post('/admin/api/nq/board/hide',adminHide,{auth:'admin',bodyLimit:256});
  const ipOk=createIpAllow(extraEnv(app,'ADMIN_ALLOW_IPS')), hostOk=createHostAllow(extraEnv(app,'ADMIN_ALLOW_HOSTS'));
  app.admin.use(async(req,res)=>{
    if (!['/admin/api/nq/board','/admin/api/nq/board/hide'].includes(req.path)) return;
    const deny=(status,error)=>{res.json({error},status,SEC_HEADERS);return true;};
    if (!ipOk(req.ip)) return deny(403,'forbidden_ip');
    if (!hostOk(req.headers.host)) return deny(403,'forbidden_host');
    const origin=req.headers.origin;
    if (origin && origin.toLowerCase()!==`http://${String(req.headers.host).toLowerCase()}`) return deny(403,'origin_not_allowed');
    if (!['GET','HEAD'].includes(req.method) && !String(req.headers['content-type']||'').startsWith('application/json')) return deny(415,'json_required');
    if (origin) delete req.headers.origin;
    await admin.handle(req,{get sent(){return res.sent;},get aborted(){return res.aborted;},send:(status,headers,body)=>res.send(status,{...SEC_HEADERS,...headers},body)});
    return true;
  });
}
