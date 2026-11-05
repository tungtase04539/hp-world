import {v2bus} from './v2/bus.js';
// Jobs are paid only for server-issued routes and server-verified work.
import { randomUUID } from 'node:crypto';
import { JOB_IDS, jobAvailable, jobLevel, jobVariant, jobWage } from '../../../js/shared/jobs3.js';
import { createQuest3Store, deferEconomy } from './quest3_store.js';

const ID = /^[a-z0-9_.:-]{1,160}$/;
const DEFAULT_COST = Object.freeze({ shipper: 1000, xeom: 2000, taxi: 3000, quancoc: 2000, guide: 0, photographer: 1000, fisher: 2000, musician: 0 });
const vnDay = t => new Date(t + 7 * 3600000).toISOString().slice(0, 10);
const fail = (message, status = 403) => { const e = new Error(message); e.status = status; throw e; };
const validRoute = route => Array.isArray(route) && route.length >= 1 && route.length <= 16 && route.every(p => p && typeof p === 'object' && p.reachable === true && p.public === true && Number.isFinite(p.x) && Number.isFinite(p.z));

export function createJobs3({ db, store = db && createQuest3Store(db), config = {}, balance, authority, onFinished = async () => {}, now = Date.now } = {}) {
  if (!db || !store || !balance || !authority) throw new TypeError('jobs3_dependencies');
  const flags = () => ({ xe2BikeSeatReady: config.xe2BikeSeatReady, xe2CarSeatReady: config.xe2CarSeatReady, dosonReady: config.dosonReady });
  async function owned(account, offerId) {
    if (typeof offerId !== 'string' || !ID.test(offerId)) fail('bad_request', 400);
    return db.one('SELECT id,offer_id,job_id,status,route,revision,accepted_at,finished_at,expires_at FROM job_contracts WHERE account_id=$1 AND offer_id=$2', [account, offerId]);
  }
  async function expireStale(q, account) {
    await q.query("UPDATE job_contracts SET status='expired',revision=revision+1 WHERE account_id=$1 AND status IN ('offered','accepted') AND expires_at<=$2", [account, new Date(now())]);
  }
  async function lockAndExpire(q, account) {
    if (!await q.one("SELECT id FROM accounts WHERE id=$1 AND status='active' FOR UPDATE", [account])) fail('not_eligible');
    await expireStale(q, account);
  }
  async function history(account, jobId, t) {
    const start = new Date(`${vnDay(t)}T00:00:00+07:00`);
    const [active, paid, worked] = await Promise.all([
      db.query("SELECT job_id FROM job_contracts WHERE account_id=$1 AND status='accepted' AND expires_at>now()", [account]),
      db.query(`SELECT l.amount,c.job_id FROM wallet_ledger l JOIN job_contracts c ON l.idempotency_key='job:'||c.offer_id
        WHERE l.account_id=$1 AND c.account_id=$1 AND l.source='job_wage' AND l.created_at >= $2`, [account, start]),
      db.query("SELECT accepted_at,finished_at FROM job_contracts WHERE account_id=$1 AND job_id=$2 AND status='done' AND finished_at >= $3", [account, jobId, start]),
    ]);
    return { active: active.rows, paid: paid.rows, minutes: worked.rows.reduce((n, r) => n + Math.max(0, Math.min(60, (new Date(r.finished_at) - new Date(r.accepted_at)) / 60000)), 0) };
  }
  async function offers(account, ctx) {
    if (config.enabled !== true) fail('unsupported', 404);
    await db.tx(q => lockAndExpire(q, account));
    const state = await store.getState(account);
    const liveContracts = (await db.query("SELECT offer_id,job_id,status,expires_at,route FROM job_contracts WHERE account_id=$1 AND status IN ('offered','accepted') AND expires_at>$2 ORDER BY expires_at DESC", [account, new Date(now())])).rows;
    const result = [];
    for (const id of JOB_IDS) {
      const available = jobAvailable(id, flags());
      const level = jobLevel(Number(state.jobs.find(j => j.job_id === id)?.xp ?? 0));
      const variant = jobVariant(id, level);
      if (!available) { result.push({ jobId: id, level, available: false, reason: 'coming_soon' }); continue; }
      const existing = liveContracts.find(c => c.job_id === id);
      if (existing) { result.push({ jobId: id, level, available: true, offerId: existing.offer_id, expiresAt: existing.expires_at, status: existing.status, route: existing.route }); continue; }
      // The authority owns routes and must use the playable public map. No target is supplied by the client.
      const plan = await authority.planJob?.(account, { jobId: id, variant: variant.id, level, ctx });
      if (!plan || !validRoute(plan.route) || !Number.isFinite(plan.routeDistanceM) || plan.routeDistanceM < 0) continue;
      const band = level >= 10 ? 10 : level >= 5 ? 5 : 1;
      const gross = balance.salaries?.[id]?.[band], cost = balance.costs?.[id] ?? DEFAULT_COST[id];
      if (!Number.isSafeInteger(gross) || !Number.isSafeInteger(cost) || cost < 0 || cost > gross) continue;
      const offerId = `j3:${randomUUID()}`;
      const expiresAt = new Date(now() + 600000);
      const route = plan.route.map(({ x, z, landmarkId, npcId, zoneId, serviceId, work, public: isPublic }) => ({ x, z, landmarkId, npcId, zoneId, serviceId, work, public: isPublic }));
      route[0].pay = { balanceVersion: balance.version, gross, cost, net: gross - cost, variant: variant.id,
        capFirst: balance.dailyCapFirst72h ?? 1500000, capLater: balance.dailyCapLater ?? 3500000,
        routeDistanceM: plan.routeDistanceM };
      const issued = await store.offerContract(account, { offerId, jobId: id, route, expiresAt });
      result.push({ jobId: id, level, available: true, offerId: issued.offer_id, expiresAt: issued.expires_at, status: issued.status, variant: variant.id, route: issued.route, balanceVersion: balance.version });
    }
    return result;
  }
  async function accept(account, offerId, reqId, ctx) {
    if (config.enabled !== true) fail('unsupported', 404);
    if (!Number.isSafeInteger(reqId) || reqId < 0 || reqId > 65535) fail('bad_request', 400);
    if (ctx?.canPlay !== true || ctx?.dailyLimitReached === true) fail('not_eligible');
    const result = await db.tx(async q => {
      // The account row serializes simultaneous accepts, including requests on other workers.
      await lockAndExpire(q, account);
      const current = await q.one('SELECT job_id,status,revision,expires_at FROM job_contracts WHERE account_id=$1 AND offer_id=$2 FOR UPDATE', [account, offerId]);
      if (!current || !jobAvailable(current.job_id, flags()) || new Date(current.expires_at).getTime() <= now()) fail('not_eligible');
      if (current.status === 'accepted') return { offerId, revision: Number(current.revision), accepted: true, fresh: false };
      if (current.status !== 'offered') fail('not_eligible');
      if (await q.one("SELECT 1 FROM job_contracts WHERE account_id=$1 AND status='accepted' LIMIT 1", [account])) fail('not_eligible');
      if(db.talentHooks)await db.talentHooks.workSlots.reserve(q,account,'jobs3:'+offerId,Date.now(),new Date(current.expires_at).getTime());
      const accepted = await q.one("UPDATE job_contracts SET status='accepted',accepted_at=now(),expires_at=now()+interval '20 minutes',revision=revision+1 WHERE account_id=$1 AND offer_id=$2 RETURNING revision", [account, offerId]);
      return { offerId, revision: Number(accepted.revision), accepted: true, fresh: true };
    });
    if (result.fresh) await authority.beginJob?.(account, await owned(account, offerId), ctx);
    const { fresh, ...response } = result;
    return response;
  }
  async function work(account, intent, ctx) {
    if (config.enabled !== true) fail('unsupported', 404);
    if (!intent || !Number.isSafeInteger(intent.reqId) || intent.reqId < 0 || intent.reqId > 65535 ||
        !['prepare', 'serve', 'frame', 'beat'].includes(intent.action) ||
        Object.keys(intent).some(k => !['offerId', 'reqId', 'action', 'yaw'].includes(k)) ||
        (intent.yaw !== undefined && !Number.isFinite(intent.yaw))) fail('bad_request', 400);
    if (ctx?.canPlay !== true || ctx.dailyLimitReached === true) fail('not_eligible');
    const row = await owned(account, intent.offerId);
    if (!row || row.status !== 'accepted' || new Date(row.expires_at).getTime() <= now() || !jobAvailable(row.job_id, flags())) fail('not_eligible');
    const result = await authority.performJob?.(account, row, intent, ctx);
    if (!result) fail('not_eligible');
    return { offerId: row.offer_id, ...result };
  }
  async function finish(account, offerId, reqId, ctx) {
    if (config.enabled !== true) fail('unsupported', 404);
    if (!Number.isSafeInteger(reqId) || reqId < 0 || reqId > 65535) fail('bad_request', 400);
    await db.tx(q => lockAndExpire(q, account));
    let row = await owned(account, offerId);
    if (!row && JOB_IDS.includes(offerId)) row = await db.one("SELECT id,offer_id,job_id,status,route,revision,accepted_at,finished_at,expires_at FROM job_contracts WHERE account_id=$1 AND job_id=$2 AND status IN ('accepted','done') ORDER BY (status='accepted') DESC,accepted_at DESC LIMIT 1", [account, offerId]);
    if (!row) fail('not_eligible');
    offerId = row.offer_id;
    if (row.status === 'done') {
      const paid = await db.one("SELECT amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2 AND source='job_wage'", [account, `job:${offerId}`]);
      if (paid) await onFinished(account, { offerId, jobId: row.job_id, wage: Number(paid.amount) }, ctx);
      return { offerId, finished: true, revision: Number(row.revision), replay: true };
    }
    if (row.status !== 'accepted' || !jobAvailable(row.job_id, flags()) || ctx?.canPlay !== true || ctx?.dailyLimitReached === true) fail('not_eligible');
    const proof = await authority.verifyJob?.(account, row, ctx);
    if (!proof || proof.verified !== true || proof.afkMs >= 300000 || ctx?.jobIdleMs >= 300000 || proof.corrected || proof.teleported) fail('not_eligible');
    const elapsed = now() - new Date(row.accepted_at).getTime();
    const pay = row.route?.[0]?.pay;
    if (!pay || !Number.isSafeInteger(pay.net) || pay.net < 0 || !Number.isSafeInteger(pay.gross) || pay.gross < 30000 || !Number.isSafeInteger(pay.cost) || pay.cost < 0 || pay.gross - pay.cost !== pay.net || !Number.isSafeInteger(pay.balanceVersion)) fail('service_unavailable', 503);
    if (!Number.isFinite(pay.routeDistanceM) || pay.routeDistanceM < 0 || elapsed < pay.routeDistanceM / 17.6 * 1000 || elapsed < 60000) fail('not_eligible');
    const h = await history(account, row.job_id, now());
    const earnedToday = h.paid.reduce((n, p) => n + Number(p.amount), 0);
    const secondJob = new Set(h.paid.map(p => p.job_id)).size === 1 && !h.paid.some(p => p.job_id === row.job_id);
    const created = new Date(ctx.accountCreatedAt ?? now()).getTime();
    const cap = !Number.isFinite(created) || now() - created < 72 * 3600000 ? pay.capFirst : pay.capLater;
    let starter = false;
    if (row.job_id === 'shipper') {
      const tutorial = await db.one('SELECT step,finished FROM onboarding WHERE account_id=$1', [account]);
      const prior = await db.one(`SELECT 1 FROM wallet_ledger l JOIN job_contracts c ON l.idempotency_key='job:'||c.offer_id
        WHERE l.account_id=$1 AND c.account_id=$1 AND c.job_id='shipper' AND l.source='job_wage' LIMIT 1`, [account]);
      starter = tutorial?.step === 10 && tutorial.finished === false && !prior;
    }
    const wage = jobWage({ base: pay.net, minutesWorked: h.minutes + Math.min(60, elapsed / 60000), earnedToday, dailyCap: cap, secondJob, afkMs: proof.afkMs ?? 0, starter });
    const xp = Math.floor(pay.gross / 1000);
    const result = await db.tx(async q => {
      await lockAndExpire(q, account);
      const current = await q.one('SELECT status,revision FROM job_contracts WHERE account_id=$1 AND offer_id=$2 FOR UPDATE', [account, offerId]);
      if (current?.status !== 'accepted' || Number(current.revision) !== Number(row.revision)) fail('not_eligible');
      // Reuse the store's ledger, XP and completion logic on this same transaction.
      const scopedStore = createQuest3Store({ tx: work => work(q) });
      const paid = await scopedStore.finishContract(account, offerId, { expectedRevision: Number(row.revision), wage, xp, idempotencyKey: `job:${offerId}` });
      const aggregate = async () => {
      if (wage) await q.query(`UPDATE economy_daily SET transactions=transactions-1,total_amount=total_amount-$2
        WHERE day=(now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date AND job_id=$1 AND flow='income' AND source='job_wage'`, [row.job_id, wage]);
      // Realized gross includes wage adjustments; gross minus the pinned cost equals the wallet credit.
      for (const [flow, source, amount] of [['income', 'job_gross', wage + pay.cost], ['expense', 'job_cost', pay.cost]]) {
        if (!amount) continue;
        await q.query(`INSERT INTO economy_daily (day,job_id,flow,source,transactions,total_amount)
          VALUES ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,$1,$2,$3,1,$4)
          ON CONFLICT (day,job_id,flow,source) DO UPDATE SET transactions=economy_daily.transactions+1,
            total_amount=economy_daily.total_amount+EXCLUDED.total_amount`, [row.job_id, flow, source, amount]);
      }
      };
      if(q.beforeCommit){
        if(wage)deferEconomy(q,row.job_id,'income','job_wage',-wage,-1);
        if(wage+pay.cost)deferEconomy(q,row.job_id,'income','job_gross',wage+pay.cost);
        if(pay.cost)deferEconomy(q,row.job_id,'expense','job_cost',pay.cost);
      }else await aggregate();
      if(db.talentHooks)await db.talentHooks.jobFinished(q,account,offerId);
      return paid;
    });
    if(v2bus.enabled)v2bus.emit('v2.legacy.jobs3.shift_paid',{accountId:account,offerId,jobId:row.job_id,amount:wage,xp});
    await onFinished(account, { offerId, jobId: row.job_id, wage }, ctx);
    return { offerId, finished: true, revision: Number(result.revision), wage, cost: pay.cost, xp, level: result.level, balanceVersion: pay.balanceVersion };
  }
  return Object.freeze({ offers, accept, work, finish });
}
