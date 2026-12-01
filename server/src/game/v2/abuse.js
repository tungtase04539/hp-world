// G22 proposals; observations reach F2 only, never gameplay authority.
import { SERVICE_PAIR_CAPS } from '../../../../js/shared/v2/services.js';
import { vnDay } from '../../../../js/shared/v2/clock.js';
import { weekKey } from '../../../../js/shared/v2/rep.js';
import { normalizeLog, logLimits } from '../../../../js/shared/v2/jobs/score_util.js';
import { assessShiftLog, assessShiftHistory, assessReplays, PLAUSIBILITY_POLICY } from '../jobs4/plausibility.js';
import { parseBool } from './registry.js';

export const ABUSE_POLICY = Object.freeze({
  serviceWindowDays: 7, saturationDays: 5, reciprocalDays: 4,
  concentrationShare: .9, concentrationMinN: 30, concentrationBuyers: 2,
  servicePairCaps: SERVICE_PAIR_CAPS,
  voteWindowWeeks: 4, reciprocalWeeks: 2, cliqueMinN: 3,
  freshShare: .8, freshMinN: 8, freshAgeDays: 3, burstN: 6, burstWindowMin: 5,
  shiftWindowDays: 7, groupCloneMinN: 2, minN: PLAUSIBILITY_POLICY.minN, lockstepMs: 20, lockstepShare: .9,
  groupTtlMs: 1800000, maxGroupEntries: 5000, maxDedupeKeys: 20000,
  queryLimit: 20000, accountLimit: 40000, dedupeQueryLimit: 20000,
  scanEveryMs: 600000, alertEveryMs: 3600000, advisoryLock: 72420222,
  collectorBatch: 50, collectorDrainPasses: 102, maxPendingObservations: 64,
});
export const V2_ABUSE_ALERT_KINDS = Object.freeze({
  v2_plausibility: Object.freeze(['warning', 'Ca làm việc v2 có dấu hiệu thao tác không giống người thật.', 'Mở Nghi gian lận, xem bằng chứng v2 của tài khoản; đây chỉ là dấu hiệu, không tự kết luận hay xử phạt.']),
  v2_service_abuse: Object.freeze(['warning', 'Dịch vụ giữa người chơi có dấu hiệu lạm dụng theo cặp.', 'Xem bằng chứng v2 của các tài khoản liên quan; trần theo cặp vẫn chặn tiền vượt mức.']),
  v2_vote_abuse: Object.freeze(['warning', 'Bình chọn Nhà đẹp có dấu hiệu bầu chéo hoặc dồn phiếu.', 'Xem bằng chứng v2; phiếu chỉ bị loại khi quản trị quyết định.']),
  v2_group_abuse: Object.freeze(['warning', 'Việc nhóm có dấu hiệu nhiều tài khoản do một người điều khiển.', 'Xem bằng chứng v2 của các thành viên; thưởng nhóm không tự bị thu hồi.']),
});
const DAY = 86400000, empty = Object.freeze([]);
const id = x => typeof x === 'string' && x.length > 0 && x.length <= 160;
const date = x => typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x));
const key = (...xs) => JSON.stringify(xs);
const policyOf = overrides => {
  const p = {...ABUSE_POLICY};
  for (const [name,value] of Object.entries(overrides ?? {}))
    if (typeof p[name] === 'number' && Number.isFinite(value) && value > 0) p[name]=value;
  if (overrides?.servicePairCaps && typeof overrides.servicePairCaps==='object') p.servicePairCaps=overrides.servicePairCaps;
  return p;
};
const safe = fn => Object.freeze((...args) => {
  try { return Object.freeze(fn(...args).map(s => Object.freeze(s))); } catch { return empty; }
});
const signal = (accountId, code, value, limit, n) => ({accountId, code, value, limit, n});
const unique = signals => {
  const out = new Map();
  for (const s of signals) if (id(s.accountId) && id(s.code) && [s.value,s.limit,s.n].every(Number.isFinite)) {
    const k = key(s.accountId, s.code), old = out.get(k);
    if (!old || s.value > old.value) out.set(k, s);
  }
  return [...out.values()].sort((a, b) => key(a.accountId,a.code) < key(b.accountId,b.code) ? -1 : 1);
};
export const detectServiceAbuse = safe((rows, {policy} = {}) => {
  const p = policyOf(policy);
  if (!Array.isArray(rows) || rows.length > ABUSE_POLICY.queryLimit) return [];
  let counted = rows.filter(r => r?.counted === true && id(r.buyerId) && id(r.sellerId) && r.buyerId !== r.sellerId && date(r.vnDay) && Object.hasOwn(p.servicePairCaps, r.kind));
  const last = Math.max(...counted.map(r => Date.parse(r.vnDay)));
  counted = counted.filter(r => Date.parse(r.vnDay) > last - p.serviceWindowDays * DAY);
  const pairs = new Map(), directions = new Map(), sellers = new Map(), out = [];
  for (const r of counted) {
    const k = key(r.buyerId,r.sellerId,r.kind);
    if (!pairs.has(k)) pairs.set(k, {buyer:r.buyerId,seller:r.sellerId,kind:r.kind,days:new Map()});
    const pair = pairs.get(k); pair.days.set(r.vnDay, (pair.days.get(r.vnDay) ?? 0) + 1);
    const d = key(r.buyerId,r.sellerId);
    if (!directions.has(d)) directions.set(d, new Set());
    directions.get(d).add(r.vnDay);
    if (!sellers.has(r.sellerId)) sellers.set(r.sellerId, new Map());
    const buyers = sellers.get(r.sellerId); buyers.set(r.buyerId, (buyers.get(r.buyerId) ?? 0) + 1);
  }
  for (const {buyer,seller,kind,days} of pairs.values()) {
    const cap = p.servicePairCaps[kind], n = [...days.values()].filter(v => Number.isFinite(cap) && cap > 0 && v >= cap).length;
    if (n >= p.saturationDays) for (const account of [buyer,seller]) out.push(signal(account,'svc_pair_saturation',n,p.saturationDays,n));
    if (buyer < seller) {
      const forward = directions.get(key(buyer,seller)), reverse = directions.get(key(seller,buyer));
      const both = reverse ? [...forward].filter(d => reverse.has(d)).length : 0;
      if (both >= p.reciprocalDays) for (const account of [buyer,seller]) out.push(signal(account,'svc_reciprocal',both,p.reciprocalDays,both));
    }
  }
  for (const [seller,buyers] of sellers) {
    const sorted = [...buyers].sort((a,b) => b[1]-a[1]), n = sorted.reduce((a,b) => a+b[1],0), top = sorted.slice(0,p.concentrationBuyers);
    const share = top.reduce((a,b) => a+b[1],0)/n;
    if (n >= p.concentrationMinN && share >= p.concentrationShare)
      for (const account of [seller,...top.map(r=>r[0])]) out.push(signal(account,'svc_concentration',share,p.concentrationShare,n));
  }
  return unique(out);
});
export const detectVoteAbuse = safe((rows, accounts, {policy} = {}) => {
  const p = policyOf(policy);
  if (!Array.isArray(rows) || rows.length > ABUSE_POLICY.queryLimit || !Array.isArray(accounts)) return [];
  const deduped = new Map();
  for (const r of rows) if (r?.counted === true && id(r.voterId) && id(r.targetId) && r.voterId !== r.targetId && date(r.weekKey)) deduped.set(key(r.weekKey,r.voterId,r.targetId),r);
  const last = Math.max(...[...deduped.values()].map(r=>Date.parse(r.weekKey)));
  const counted = [...deduped.values()].filter(r=>Date.parse(r.weekKey)>last-p.voteWindowWeeks*7*DAY);
  const directed = new Map(), weeks = new Map(), targets = new Map(), bursts = new Map(), out = [];
  const ages = new Map(accounts.filter(a=>id(a?.id)&&Number.isFinite(a.createdAtMs)).map(a=>[a.id,a.createdAtMs]));
  for (const r of counted) {
    const pair = key(r.voterId,r.targetId); if (!directed.has(pair)) directed.set(pair,new Set()); directed.get(pair).add(r.weekKey);
    if (!weeks.has(r.weekKey)) weeks.set(r.weekKey,new Map());
    const graph = weeks.get(r.weekKey); if (!graph.has(r.voterId)) graph.set(r.voterId,new Set()); graph.get(r.voterId).add(r.targetId);
    const target = key(r.weekKey,r.targetId); if (!targets.has(target)) targets.set(target,[]); targets.get(target).push(r);
    if (Number.isFinite(r.createdAtMs)) { if (!bursts.has(r.targetId)) bursts.set(r.targetId,[]); bursts.get(r.targetId).push(r.createdAtMs); }
  }
  for (const r of counted) if (r.voterId < r.targetId) {
    const a = directed.get(key(r.voterId,r.targetId)), b = directed.get(key(r.targetId,r.voterId));
    const n = b ? [...a].filter(w=>b.has(w)).length : 0;
    if (n >= p.reciprocalWeeks) for (const account of [r.voterId,r.targetId]) out.push(signal(account,'vote_reciprocal',n,p.reciprocalWeeks,n));
  }
  const cliqueAccounts = new Set();
  for (const graph of weeks.values()) {
    const mutual = new Map();
    for (const [a,neighbors] of graph) mutual.set(a,new Set([...neighbors].filter(b=>graph.get(b)?.has(a))));
    for (const [a,neighbors] of mutual) for (const b of neighbors) if (a < b) {
      const other = mutual.get(b), smaller = neighbors.size < other.size ? neighbors : other;
      for (const c of smaller) if (c > b && neighbors.has(c) && other.has(c))
        for (const account of [a,b,c]) cliqueAccounts.add(account);
    }
  }
  for (const account of cliqueAccounts) out.push(signal(account,'vote_clique',3,p.cliqueMinN,3));
  for (const votes of targets.values()) {
    const fresh = votes.filter(r=>Number.isFinite(r.createdAtMs) && ages.has(r.voterId) && r.createdAtMs>=ages.get(r.voterId) && r.createdAtMs-ages.get(r.voterId)<p.freshAgeDays*DAY).length;
    if (votes.length >= p.freshMinN && fresh/votes.length >= p.freshShare) out.push(signal(votes[0].targetId,'vote_fresh_accounts',fresh/votes.length,p.freshShare,votes.length));
  }
  for (const [target,times] of bursts) {
    times.sort((a,b)=>a-b); let left = 0, peak = 0;
    for (let right=0;right<times.length;right++) { while (times[right]-times[left]>p.burstWindowMin*60000) left++; peak=Math.max(peak,right-left+1); }
    if (peak >= p.burstN) out.push(signal(target,'vote_burst',peak,p.burstN,peak));
  }
  return unique(out);
});
export const detectGroupAbuse = safe((rows, {policy} = {}) => {
  const p = policyOf(policy);
  if (!Array.isArray(rows) || rows.length > ABUSE_POLICY.queryLimit) return [];
  const groups = new Map(), out = [];
  for (const r of rows) if (id(r?.groupId) && id(r.accountId) && id(r.taskId) && id(r.eventsHash)) {
    const k = key(r.groupId,r.eventsHash); if (!groups.has(k)) groups.set(k,new Set()); groups.get(k).add(r.accountId);
  }
  for (const members of groups.values()) if (members.size >= p.groupCloneMinN) for (const account of members) out.push(signal(account,'group_clone_log',members.size,p.groupCloneMinN,members.size));
  return unique(out);
});
const lockstepTimes = (a, b, p) => {
  if (a.length !== b.length || a.length < p.minN) return [];
  let matches = 0;
  for (let i=0;i<a.length;i++) { if (!Number.isFinite(a[i]) || !Number.isFinite(b[i])) return []; if (Math.abs(a[i]-b[i])<=p.lockstepMs) matches++; }
  const share = matches/a.length;
  return share >= p.lockstepShare ? [{code:'group_lockstep',value:share,limit:p.lockstepShare,n:a.length}] : [];
};
export const groupLockstep = safe((eventsA, eventsB, {policy} = {}) => {
  if (!Array.isArray(eventsA) || !Array.isArray(eventsB) || eventsA.length>logLimits({}).maxEvents || eventsB.length>logLimits({}).maxEvents) return [];
  return lockstepTimes(eventsA.map(e=>e?.atMs),eventsB.map(e=>e?.atMs),policyOf(policy));
});
const familyOf = code => code.startsWith('svc_') ? 'v2_service_abuse' : code.startsWith('vote_') ? 'v2_vote_abuse' : code.startsWith('group_') ? 'v2_group_abuse' : 'v2_plausibility';
const realDay = () => vnDay(Date.now());
const dayStart = day => new Date(day+'T00:00:00+07:00');
const persistedKeys = rows => new Set(rows.map(r=>key(r.account_id,r.kind.slice(3))));
const dedupeSql = `SELECT DISTINCT account_id,kind FROM anticheat_events
  WHERE event_type='violation' AND kind LIKE 'v2!_%' ESCAPE '!' AND occurred_at >= $1
  AND account_id=ANY($2::uuid[]) LIMIT $3`;

export const createAbuseMonitor = Object.freeze(({db,tables,collector,emitAlert=()=>{},now=Date.now,policy} = {}) => {
  const p = policyOf(policy), lru = new Map(), groups = new Map(), lastAlert = new Map();
  const rowLimit = Math.min(ABUSE_POLICY.queryLimit,Math.max(1,Math.floor(p.queryLimit)));
  let running = null, delivery = Promise.resolve(), stopped = false, watermark = null, observing = 0;
  const enabled = () => !stopped && collector?.enabled === true;
  const remember = k => {
    lru.delete(k); lru.set(k,true);
    while (lru.size>Math.min(p.maxDedupeKeys,ABUSE_POLICY.maxDedupeKeys)) lru.delete(lru.keys().next().value);
  };
  const queue = fn => { const next = delivery.then(fn,fn); delivery=next.catch(()=>{}); return next; };
  async function record(signals, snapshot, observedElapsedS) {
    if (!enabled() || !signals.length) return;
    const day = realDay(), candidates = unique(signals), missing = candidates.filter(s=>{
      const k=key(day,s.accountId,s.code); if (!lru.has(k)) return true; remember(k); return false;
    });
    const dedupeLimit=Math.min(p.dedupeQueryLimit,ABUSE_POLICY.dedupeQueryLimit);
    let known = snapshot?.day===day ? snapshot.known : new Set(), saturated=snapshot?.saturated===true;
    if (!snapshot && missing.length) {
      const rows=(await db.query(dedupeSql,[dayStart(day),[...new Set(missing.map(s=>s.accountId))],dedupeLimit])).rows;
      known=persistedKeys(rows); saturated=rows.length>=dedupeLimit;
    }
    const byAccount = new Map();
    for (const s of missing) {
      const k = key(day,s.accountId,s.code);
      if (known.has(key(s.accountId,s.code))) { remember(k); continue; }
      if (saturated) continue;
      if (!byAccount.has(s.accountId)) byAccount.set(s.accountId,[]); byAccount.get(s.accountId).push(s);
    }
    let buffered = 0;
    for (const [accountId,signals] of byAccount) {
      if (!enabled()) break;
      const session = {accountId,sessionKey:'v2-abuse'};
      try {
        for (const s of signals) {
          const windowS = s.code.startsWith('vote_') ? p.voteWindowWeeks*7*DAY/1000 : s.code.startsWith('svc_') ? p.serviceWindowDays*DAY/1000 : s.code==='group_lockstep' ? Math.min(p.groupTtlMs,ABUSE_POLICY.groupTtlMs)/1000 : Number.isFinite(observedElapsedS) ? Math.max(0,observedElapsedS) : p.shiftWindowDays*DAY/1000;
          await collector.recordViolation(session,'v2_'+s.code,{reason:'v2:'+s.code,points:Math.round(s.value*1000),limit:Math.round(s.limit*1000),sequence:s.n,dtS:windowS});
          remember(key(day,accountId,s.code)); buffered++;
        }
      } finally { await collector.endSession(session,Date.now()); }
      if (buffered >= Math.min(p.collectorBatch,ABUSE_POLICY.collectorBatch)) { await collector.flush(); buffered=0; }
    }
    // F2's shared queue can already hold 10000 events, and flush drains 100.
    // Allow one in-flight snapshot and our last batch as well as that backlog.
    for (let i=0;i<ABUSE_POLICY.collectorDrainPasses;i++) await collector.flush();
    const at = now();
    if (Number.isFinite(at)) for (const family of new Set(candidates.map(s=>familyOf(s.code)))) {
      if (!lastAlert.has(family) || at-lastAlert.get(family)>=Math.max(p.alertEveryMs,ABUSE_POLICY.alertEveryMs)) {
        lastAlert.set(family,at); try { await emitAlert(family); } catch {}
      }
    }
  }
  async function runScan() {
    if (!enabled()) return empty;
    const at = now(); if (!Number.isFinite(at)) return empty;
    const result = await db.tx(async q => {
      await q.exec('SET TRANSACTION READ ONLY');
      const lock = await q.one('SELECT pg_try_advisory_xact_lock($1) AS acquired LIMIT 1',[p.advisoryLock]);
      if (lock?.acquired !== true) return null;
      const from = days => new Date((watermark ?? at)-days*DAY);
      const shiftRows = (await q.query(`SELECT account_id AS "accountId",task_id AS "taskId",job_id AS "jobId",group_id AS "groupId",
        events_hash AS "eventsHash",quality::float8 AS quality,valid,extract(epoch from finished_at)::float8*1000 AS "atMs"
        FROM v2_jobs4_task WHERE status='done' AND finished_at >= $1 AND finished_at <= $2
        ORDER BY finished_at DESC,task_id DESC LIMIT $3`,[from(p.shiftWindowDays),new Date(at),rowLimit])).rows;
      const serviceRows = (await q.query(`SELECT buyer_id AS "buyerId",seller_id AS "sellerId",kind,vn_day::text AS "vnDay",counted
        FROM v2_service_log WHERE created_at >= $1 AND created_at <= $2 AND vn_day >= $3 AND vn_day <= $4
        ORDER BY created_at DESC,order_id DESC LIMIT $5`,[from(p.serviceWindowDays),new Date(at),vnDay(at-(p.serviceWindowDays-1)*DAY),vnDay(at),rowLimit])).rows;
      const firstWeek = weekKey(at-(p.voteWindowWeeks-1)*7*DAY);
      const voteRows = (await q.query(`SELECT week_key::text AS "weekKey",voter_id AS "voterId",target_id AS "targetId",counted,
        extract(epoch from created_at)::float8*1000 AS "createdAtMs" FROM v2_rep_vote
        WHERE created_at >= $1 AND created_at <= $2 AND week_key >= $3 AND week_key <= $4
        ORDER BY created_at DESC,id DESC LIMIT $5`,[from(p.voteWindowWeeks*7),new Date(at),firstWeek,weekKey(at),rowLimit])).rows;
      const ids = [...new Set(voteRows.map(r=>r.voterId))];
      const accounts = (await q.query(`SELECT id,extract(epoch from created_at)::float8*1000 AS "createdAtMs" FROM accounts
        WHERE id=ANY($1::uuid[]) ORDER BY id LIMIT $2`,[ids,Math.min(p.accountLimit,ABUSE_POLICY.accountLimit)])).rows;
      const signals = [...detectServiceAbuse(serviceRows,{policy:p}),...detectVoteAbuse(voteRows,accounts,{policy:p}),...detectGroupAbuse(shiftRows,{policy:p}),...assessReplays(shiftRows)];
      const histories = new Map();
      for (const r of [...shiftRows].reverse()) { const k=key(r.accountId,r.jobId); if (!histories.has(k)) histories.set(k,[]); histories.get(k).push(r); }
      for (const rows of histories.values()) for (const s of assessShiftHistory({tables,shifts:rows})) signals.push({accountId:rows[0].accountId,...s});
      const candidates = unique(signals), day = realDay();
      const dedupeLimit=Math.min(p.dedupeQueryLimit,ABUSE_POLICY.dedupeQueryLimit);
      const knownRows=(await q.query(dedupeSql,[dayStart(day),[...new Set(candidates.map(s=>s.accountId))],dedupeLimit])).rows;
      return {signals:candidates,snapshot:{day,known:persistedKeys(knownRows),saturated:knownRows.length>=dedupeLimit}};
    });
    if (!result) return empty;
    // No collector work may run while the read transaction is open.
    await queue(()=>record(result.signals,result.snapshot)); watermark=at;
    return Object.freeze(result.signals.map(Object.freeze));
  }
  function scan() {
    if (running) return running;
    if (!enabled()) return Promise.resolve(empty);
    running=runScan().catch(()=>empty).finally(()=>{running=null;}); return running;
  }
  async function observeShift(input) {
    if (!enabled() || observing>=Math.min(p.maxPendingObservations,ABUSE_POLICY.maxPendingObservations)) return empty;
    observing++;
    try {
      if (!enabled() || !id(input?.accountId) || !id(input.taskId)) return empty;
      const {accountId,taskId,jobId,groupId,events,elapsedS}=input, at=now();
      const signals=assessShiftLog({tables,events,elapsedS}).map(s=>({accountId,...s}));
      for (const [k,row] of groups) if (at-row.at>=Math.min(p.groupTtlMs,ABUSE_POLICY.groupTtlMs)) groups.delete(k);
      const normalized=normalizeLog(events,logLimits(tables?.jobs));
      if (id(groupId) && Number.isFinite(at) && Array.isArray(normalized) && normalized.length>=p.minN && normalized.length<=logLimits({}).maxEvents) {
        const times=Float64Array.from(normalized,e=>e.atMs);
        for (const row of groups.values()) if (row.groupId===groupId && row.jobId===jobId && row.accountId!==accountId && row.taskId!==taskId)
          for (const s of lockstepTimes(row.times,times,p)) for (const account of [row.accountId,accountId]) signals.push({accountId:account,...s});
        const k=key(accountId,taskId); groups.delete(k); groups.set(k,{accountId,taskId,jobId,groupId,at,times});
        while (groups.size>Math.min(p.maxGroupEntries,ABUSE_POLICY.maxGroupEntries)) groups.delete(groups.keys().next().value);
      }
      const out=Object.freeze(unique(signals).map(Object.freeze)); await queue(()=>record(out,undefined,elapsedS)).catch(()=>{}); return out;
    } catch { return empty; } finally { observing--; }
  }
  async function listSignals(q=db,{sinceMs=0,limit=100}={}) {
    if (!enabled()) return empty;
    const bounded=Number.isFinite(limit)?Math.max(1,Math.min(500,Math.floor(limit))):100;
    return (await q.query(`SELECT account_id,kind,occurred_at,detail FROM anticheat_events
      WHERE event_type='violation' AND kind LIKE 'v2!_%' ESCAPE '!' AND occurred_at >= $1
      ORDER BY occurred_at DESC,event_id DESC LIMIT $2`,[new Date(Number.isFinite(sinceMs)?sinceMs:0),bounded])).rows;
  }
  async function stop() { stopped=true; await running; await delivery; groups.clear(); lru.clear(); lastAlert.clear(); }
  return Object.freeze({scan,observeShift,listSignals,stop});
});

export function register(app, opts = {}) {
  if ((opts.enabled ?? app.config?.v2?.enabled ?? parseBool(process.env.V2_ENABLED)) !== true) return;
  let monitor, cancel, stopped=false;
  const start = async () => {
    if (stopped || monitor) return;
    let collector; try { collector=app.get('anticheat'); } catch { return; }
    if (collector?.enabled !== true) return;
    let tables=opts.tables;
    if (!tables) {
      const fs=await import('node:fs');
      tables=Object.fromEntries(['jobs','economy'].map(name=>[name,JSON.parse(fs.readFileSync(new URL(`../../../../content/v2/${name}.json`,import.meta.url),'utf8'))]));
    }
    if (stopped) return;
    monitor=createAbuseMonitor({db:app.db,tables,collector,now:opts.now??Date.now,policy:opts.policy,emitAlert:kind=>app.bus.emit('alert',{kind})});
    app.provide('v2abuse',monitor);
    cancel=app.timers.every(opts.policy?.scanEveryMs??ABUSE_POLICY.scanEveryMs,'v2_abuse_scan',()=>monitor.scan());
  };
  const off=app.bus.once('start',start);
  app.onStop(async()=>{stopped=true;off?.();cancel?.();await monitor?.stop();});
}
