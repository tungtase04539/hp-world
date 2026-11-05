// Transactional Đợt 3 persistence. All account mutations take the account row lock first.
// The HTTP/WS engine supplies verified events; this layer never accepts client claims as facts.
import { JOB_IDS, PASSPORT_IDS, STARTER_ITEMS, REWARD_ENTITLEMENTS, TUTORIAL_STEPS } from '../../../js/shared/quest3.js';
import fs from 'node:fs';
import { ledgerLimit } from '../../../js/shared/v2/econ.js';
import { validId } from '../../../js/shared/v2/ids.js';
import { v2bus } from './v2/bus.js';

const ID = /^[a-z0-9_.]{1,96}$/;
const KEY = /^[a-z0-9_.:-]{1,160}$/;
const statuses = new Set(['locked', 'active', 'done', 'claimed', 'skipped']);
const transition = { locked: new Set(['active', 'skipped']), active: new Set(['active', 'done', 'skipped']), done: new Set(['claimed']), claimed: new Set(), skipped: new Set() };
const int = (n, lo, hi) => Number.isSafeInteger(n) && n >= lo && n <= hi;
const plain = x => x && typeof x === 'object' && !Array.isArray(x);
const assert = (yes, reason) => { if (!yes) throw new RangeError(reason); };
let v2Economy;

async function lockAccount(q, accountId) {
  const row = await q.one('SELECT id FROM accounts WHERE id = $1 AND status = $2 FOR UPDATE', [accountId, 'active']);
  assert(row, 'account_unavailable');
}

// Coalesce all anonymous aggregates into ONE final statement per transaction.
export function deferEconomy(q,job,flow,source,amount,transactions=1){
 if(!q.beforeCommit)return false;
 if(!q.economy){
  q.economy=new Map();
  q.beforeCommit(()=>q.query(`INSERT INTO economy_daily(day,job_id,flow,source,transactions,total_amount)
   SELECT (now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,x.job,x.flow,x.source,x.transactions,x.amount
   FROM jsonb_to_recordset($1::jsonb) x(job text,flow text,source text,transactions integer,amount bigint)
   ORDER BY x.job,x.flow,x.source
   ON CONFLICT(day,job_id,flow,source) DO UPDATE SET transactions=economy_daily.transactions+EXCLUDED.transactions,total_amount=economy_daily.total_amount+EXCLUDED.total_amount`,[JSON.stringify([...q.economy.values()])]));
 }
 const key=JSON.stringify([job,flow,source]),prior=q.economy.get(key)||{job,flow,source,transactions:0,amount:0};
 prior.transactions+=transactions;prior.amount+=amount;q.economy.set(key,prior);return true;
}

export async function ledger(q, accountId, key, source, amount, jobId = 'none', flow = 'grant', reference = null) {
  assert(typeof key === 'string' && KEY.test(key), 'bad_idempotency_key');
  assert(typeof source === 'string' && ID.test(source), 'bad_source');
  // The enabled registry owns the singleton's push subscriptions; unbound is size 0.
  // This also honours config overrides without a second environment decision here.
  const v2 = v2bus.size() > 0 && ['house_buy','front_buy','shop_upgrade','fleet_buy','front_refund'].includes(source);
  if (v2) {
    v2Economy ??= JSON.parse(fs.readFileSync(new URL('../../../content/v2/economy.json', import.meta.url), 'utf8'));
    const kind = v2Economy.ledger.kinds[source], limit = ledgerLimit(v2Economy, source);
    assert(int(amount, kind.direction === 'debit' ? -limit : 1, kind.direction === 'credit' ? limit : 1_500_000) && amount !== 0, 'bad_amount');
    if (source === 'front_refund') {
      assert(flow === 'refund' && plain(reference) && Object.keys(reference).sort().join(',') === 'lotId,purchaseKey', 'refund_mismatch');
      const { lotId, purchaseKey } = reference;
      assert(typeof lotId === 'string' && lotId.length <= 96 && validId('lot', lotId) && typeof purchaseKey === 'string' && KEY.test(purchaseKey), 'refund_mismatch');
      const prefix = `purchase:${lotId}:`, serial = purchaseKey.slice(prefix.length);
      assert(purchaseKey.startsWith(prefix) && /^[1-9][0-9]*$/.test(serial) && Number.isSafeInteger(Number(serial)) && key === `refund:${purchaseKey}`, 'refund_mismatch');
      const prior = await q.one('SELECT account_id,source,amount FROM wallet_ledger WHERE idempotency_key=$1', [key]);
      if (prior) assert(prior.account_id === accountId && prior.source === source && prior.amount === amount, 'idempotency_conflict');
      const purchase = await q.one('SELECT account_id,source,amount FROM wallet_ledger WHERE idempotency_key=$1', [purchaseKey]);
      assert(purchase?.account_id === accountId && purchase.source === 'front_buy' && purchase.amount === -amount, 'refund_mismatch');
    }
  } else assert(int(amount, -1_500_000, 1_500_000) && amount !== 0, 'bad_amount');
  const row = await q.one(`WITH prior AS MATERIALIZED (
      SELECT account_id,amount,balance,balance_version FROM wallet_ledger WHERE idempotency_key=$2
    ), last AS MATERIALIZED (
      SELECT balance,balance_version FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1
    ), inserted AS (
      INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version)
      SELECT $1,$2,$3,$4,COALESCE((SELECT balance FROM last),0)+$4,COALESCE((SELECT balance_version FROM last),0)+1
      WHERE NOT EXISTS(SELECT FROM prior) AND COALESCE((SELECT balance FROM last),0)+$4 BETWEEN 0 AND 2000000000
      RETURNING account_id,amount,balance,balance_version
    ) SELECT *,false AS already FROM inserted UNION ALL SELECT *,true AS already FROM prior`,[accountId,key,source,amount]);
  assert(row,'insufficient_funds');
  if(row.already){assert(row.account_id===accountId && row.amount===amount,'idempotency_conflict');return row;}
  // Aggregate by Vietnamese calendar day only; never persist account or a route here.
  const aggregate = () => q.query(`INSERT INTO economy_daily (day,job_id,flow,source,transactions,total_amount)
    VALUES ((now() AT TIME ZONE 'Asia/Ho_Chi_Minh')::date,$1,$2,$3,1,$4)
    ON CONFLICT (day,job_id,flow,source) DO UPDATE SET transactions = economy_daily.transactions + 1,
      total_amount = economy_daily.total_amount + EXCLUDED.total_amount`, [jobId, flow, source, amount]);
  if(!deferEconomy(q,jobId,flow,source,amount))await aggregate();
  return { ...row, already: false };
}

async function entitlement(q, accountId, itemId) {
  assert(REWARD_ENTITLEMENTS.includes(itemId), 'bad_entitlement');
  const r = await q.query(`INSERT INTO account_entitlements (account_id,item_id,quantity) VALUES ($1,$2,1)
    ON CONFLICT (account_id,item_id) DO NOTHING`, [accountId, itemId]);
  return r.rowCount > 0;
}

function validateProgress(progress, cycle, expectedRevision) {
  assert(plain(progress) && ID.test(progress.questId) && int(progress.version, 1, 1_000_000) && statuses.has(progress.status) && progress.status !== 'claimed' && (progress.stepId === null || ID.test(progress.stepId)) && plain(progress.counters) && Object.entries(progress.counters).every(([id, value]) => ID.test(id) && int(value, 0, 1000)) && plain(progress.choices) && Array.isArray(progress.eventIds) && progress.eventIds.length <= 512 && progress.eventIds.every(id => typeof id === 'string' && KEY.test(id)) && int(expectedRevision, 0, 1_000_000_000) && KEY.test(cycle), 'bad_progress');
}

export function createQuest3Store(db) {
  assert(db && typeof db.tx === 'function', 'db_required');
  return Object.freeze({
    async getState(accountId, { limit = 100, activeFirst = false } = {}) {
      assert(int(limit, 1, 100), 'bad_limit');
      const state=await db.one(`SELECT
       COALESCE((SELECT jsonb_agg(to_jsonb(p)) FROM (SELECT quest_id AS "questId",cycle,quest_version AS version,status,step_id AS "stepId",counters,choices,event_ids AS "eventIds",revision,updated_at AS "updatedAt",claimed_at AS "claimedAt" FROM quest_progress WHERE account_id=$1 ORDER BY ${activeFirst ? "(status='active') DESC," : ''}updated_at DESC LIMIT $2) p),'[]') AS progress,
       COALESCE((SELECT jsonb_agg(to_jsonb(j)) FROM (SELECT job_id,xp,level FROM job_levels WHERE account_id=$1) j),'[]') AS jobs,
       COALESCE((SELECT jsonb_agg(to_jsonb(c)) FROM (SELECT id,offer_id,job_id,status,route,expires_at,revision FROM job_contracts WHERE account_id=$1 AND status IN ('offered','accepted') ORDER BY expires_at LIMIT 100) c),'[]') AS contracts,
       (SELECT to_jsonb(o) FROM (SELECT step,skipped,finished,starter_granted_at,appearance_pending,revision,started_at,completed_at FROM onboarding WHERE account_id=$1) o) AS onboarding,
       COALESCE((SELECT jsonb_agg(to_jsonb(s)) FROM (SELECT landmark_id,stamped_at FROM passport_stamps WHERE account_id=$1 ORDER BY stamped_at) s),'[]') AS stamps,
       COALESCE((SELECT jsonb_agg(to_jsonb(e)) FROM (SELECT item_id,quantity FROM account_entitlements WHERE account_id=$1) e),'[]') AS entitlements,
       COALESCE((SELECT to_jsonb(w) FROM (SELECT balance,balance_version FROM wallet_ledger WHERE account_id=$1 ORDER BY id DESC LIMIT 1) w),'{}') AS wallet`,[accountId,limit]);
      if(state.wallet.balance===undefined)state.wallet={balance:0,balance_version:0};
      return state;
    },

    async getClaimable(accountId, questId) {
      assert(ID.test(questId), 'bad_quest');
      return db.one(`SELECT quest_id AS "questId",cycle,quest_version AS version,status,choices,revision
        FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND status='done'
        ORDER BY updated_at,cycle LIMIT 1`, [accountId, questId]);
    },

    async saveProgress(accountId, progress, { cycle = 'once', expectedRevision = 0 } = {}) {
      validateProgress(progress, cycle, expectedRevision);
      return db.tx(async q => {
        await lockAccount(q, accountId);
        const old = await q.one('SELECT revision,status,quest_version,counters,event_ids FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3 FOR UPDATE', [accountId, progress.questId, cycle]);
        assert((old?.revision ?? 0) === expectedRevision, 'stale_revision');
        assert(!old || old.quest_version === progress.version, 'version_pinned');
        assert(!old || old.status === progress.status || transition[old.status].has(progress.status), 'invalid_transition');
        assert(!old || old.status !== 'claimed', 'already_claimed');
        assert(!old || Object.entries(old.counters).every(([id, value]) => int(progress.counters[id], value, 1000)), 'counter_regression');
        assert(!old || old.event_ids.every(id => progress.eventIds.includes(id)), 'event_regression');
        const row = await q.one(`INSERT INTO quest_progress (account_id,quest_id,cycle,quest_version,status,step_id,counters,choices,event_ids,revision)
          VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,1)
          ON CONFLICT (account_id,quest_id,cycle) DO UPDATE SET status=EXCLUDED.status,step_id=EXCLUDED.step_id,
            counters=EXCLUDED.counters,choices=EXCLUDED.choices,event_ids=EXCLUDED.event_ids,
            revision=quest_progress.revision+1,updated_at=now()
          RETURNING revision,updated_at`, [accountId, progress.questId, cycle, progress.version, progress.status, progress.stepId, JSON.stringify(progress.counters), JSON.stringify(progress.choices), JSON.stringify(progress.eventIds)]);
        return row;
      });
    },

    // One atomic statement for an existing, server-validated row. The materialized
    // account lock preserves the same ordering as all other account writers.
    async updateProgress(accountId, progress, { cycle = 'once', expectedRevision, expectedGeneration = null } = {}) {
      validateProgress(progress, cycle, expectedRevision);
      assert(expectedGeneration === null || int(expectedGeneration, 0, Number.MAX_SAFE_INTEGER), 'bad_generation');
      const row = await db.one(`WITH account AS MATERIALIZED (
        SELECT id FROM accounts WHERE id=$1 AND status='active'
          AND ($11::bigint IS NULL OR quest_cache_version=$11) FOR UPDATE
      ), updated AS (UPDATE quest_progress p SET status=$5,step_id=$6,counters=$7,choices=$8,event_ids=$9,
          revision=p.revision+1,updated_at=now()
        FROM account a WHERE p.account_id=a.id AND p.quest_id=$2 AND p.cycle=$3
          AND p.quest_version=$4 AND p.revision=$10 AND p.status='active'
          AND $5 IN ('active','done')
          AND NOT EXISTS (SELECT 1 FROM jsonb_each_text(p.counters) c
            WHERE NOT ($7::jsonb ? c.key) OR ($7::jsonb->>c.key)::integer < c.value::integer)
          AND p.event_ids <@ $9::jsonb
          AND NOT EXISTS (SELECT 1 FROM quest_progress h WHERE h.account_id=$1 AND h.quest_id=$2
            AND h.cycle<>$3 AND h.event_ids ?| ARRAY(SELECT jsonb_array_elements_text($9::jsonb)))
        RETURNING p.revision,p.updated_at,false AS replayed)
        SELECT * FROM updated
        UNION ALL
        SELECT p.revision,p.updated_at,true AS replayed FROM quest_progress p,account a
          WHERE p.account_id=a.id AND p.quest_id=$2 AND p.cycle=$3
            AND NOT EXISTS (SELECT 1 FROM updated)
            AND EXISTS (SELECT 1 FROM quest_progress h WHERE h.account_id=$1 AND h.quest_id=$2
              AND h.cycle<>$3 AND h.event_ids ?| ARRAY(SELECT jsonb_array_elements_text($9::jsonb)))`,
        [accountId, progress.questId, cycle, progress.version,
        progress.status, progress.stepId, JSON.stringify(progress.counters), JSON.stringify(progress.choices), JSON.stringify(progress.eventIds), expectedRevision, expectedGeneration]);
      assert(row, 'stale_revision');
      return row;
    },

    async claimQuest(accountId, questId, { cycle = 'once', expectedRevision, rewards = {}, finishIntro = false } = {}) {
      assert(ID.test(questId) && KEY.test(cycle) && int(expectedRevision, 0, 1_000_000_000) && plain(rewards), 'bad_claim');
      assert(Object.keys(rewards).every(k => ['money', 'entitlements', 'stamps'].includes(k)), 'bad_rewards');
      assert(rewards.money === undefined || int(rewards.money, 0, 1_500_000), 'bad_money');
      return db.tx(async q => {
        await lockAccount(q, accountId);
        const row = await q.one('SELECT status,revision FROM quest_progress WHERE account_id=$1 AND quest_id=$2 AND cycle=$3 FOR UPDATE', [accountId, questId, cycle]);
        assert(row, 'quest_missing');
        if (row.status === 'claimed') return { claimed: false, revision: row.revision };
        assert(row.status === 'done' && row.revision === expectedRevision, 'stale_revision');
        let wallet = null;
        if (rewards.money) wallet = await ledger(q, accountId, `quest:${accountId}:${questId}:${cycle}`, 'quest', rewards.money, 'none', 'income');
        for (const id of rewards.entitlements ?? []) await entitlement(q, accountId, id);
        if (finishIntro) {
          assert(questId === 'story.1.3', 'bad_intro_claim');
          for (const id of STARTER_ITEMS) await entitlement(q, accountId, id);
          await q.query(`UPDATE onboarding SET step=NULL,finished=true,
            starter_granted_at=COALESCE(starter_granted_at,now()),
            completed_at=COALESCE(completed_at,now()),revision=revision+1,updated_at=now(),
            history=history||jsonb_build_array(jsonb_build_object('at',now(),'step',NULL,'skipped',skipped,'finished',true))
            WHERE account_id=$1 AND NOT finished`, [accountId]);
        }
        for (const id of rewards.stamps ?? []) {
          assert(PASSPORT_IDS.includes(id), 'bad_stamp');
          await q.query('INSERT INTO passport_stamps (account_id,landmark_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [accountId, id]);
        }
        const done = await q.one(`UPDATE quest_progress SET status='claimed',claimed_at=now(),revision=revision+1,updated_at=now()
          WHERE account_id=$1 AND quest_id=$2 AND cycle=$3 RETURNING revision,claimed_at`, [accountId, questId, cycle]);
        if(db.talentHooks)await db.talentHooks.questClaimed(q,accountId,questId,cycle);
        return { claimed: true, ...done, wallet };
      });
    },

    async walletEntry(accountId, { key, source, amount, jobId = 'none', flow = 'grant' }) {
      assert(['income', 'expense', 'grant', 'refund'].includes(flow) && (jobId === 'none' || JOB_IDS.includes(jobId)), 'bad_flow');
      return db.tx(async q => { await lockAccount(q, accountId); return ledger(q, accountId, key, source, amount, jobId, flow); });
    },

    async grantStartMoney(accountId) {
      return db.tx(async q => { await lockAccount(q, accountId); return ledger(q, accountId, `start:${accountId}`, 'start_money', 150000); });
    },

    // Idempotent first entry, including reconnects and server restarts. Revision zero
    // keeps first intents compatible; all timestamps originate in PostgreSQL.
    async enterOnboarding(accountId) {
      return db.tx(async q => {
        await lockAccount(q, accountId);
        await q.query(`INSERT INTO onboarding(account_id,step,appearance_pending,started_at,history)
          VALUES($1,0,true,now(),jsonb_build_array(jsonb_build_object('at',now(),'step',0,'skipped',0,'finished',false)))
          ON CONFLICT(account_id) DO NOTHING`, [accountId]);
      });
    },

    async saveOnboarding(accountId, state, { expectedRevision = 0 } = {}) {
      const step = state?.step === null ? null : TUTORIAL_STEPS.findIndex(s => s.id === state?.step);
      assert((step === null || step >= 0) && Array.isArray(state?.skipped) && state.skipped.every(s => TUTORIAL_STEPS.some(t => t.id === s)) && typeof state.finished === 'boolean' && typeof state.appearancePending === 'boolean' && typeof state.starterGranted === 'boolean' && state.finished === (step === null) && (!state.finished || state.starterGranted) && int(expectedRevision, 0, 1_000_000_000), 'bad_onboarding');
      const skipped = state.skipped.reduce((bits, id) => bits | (1 << TUTORIAL_STEPS.findIndex(s => s.id === id)), 0);
      return db.tx(async q => {
        await lockAccount(q, accountId);
        const old = await q.one('SELECT revision,step,skipped,finished,starter_granted_at FROM onboarding WHERE account_id=$1 FOR UPDATE', [accountId]);
        assert((old?.revision ?? 0) === expectedRevision, 'stale_revision');
        assert(!old?.finished || state.finished, 'onboarding_regression');
        assert(!old || state.finished || (step !== null && step >= old.step), 'onboarding_regression');
        assert(!old || (skipped & old.skipped) === old.skipped, 'skipped_regression');
        const grant = state.starterGranted === true && !old?.starter_granted_at;
        if (grant) for (const item of STARTER_ITEMS) await entitlement(q, accountId, item);
        const row = await q.one(`INSERT INTO onboarding (account_id,step,skipped,finished,starter_granted_at,appearance_pending,revision,started_at,completed_at,history)
          VALUES ($1,$2,$3,$4,$5,$6,1,now(),CASE WHEN $4 THEN now() END,
            jsonb_build_array(jsonb_build_object('at',now(),'step',$2::smallint,'skipped',$3::integer,'finished',$4::boolean)))
          ON CONFLICT (account_id) DO UPDATE SET step=EXCLUDED.step,skipped=EXCLUDED.skipped,finished=EXCLUDED.finished,
            starter_granted_at=COALESCE(onboarding.starter_granted_at,EXCLUDED.starter_granted_at),
            appearance_pending=EXCLUDED.appearance_pending,revision=onboarding.revision+1,updated_at=now(),
            completed_at=COALESCE(onboarding.completed_at,CASE WHEN EXCLUDED.finished THEN now() END),
            history=onboarding.history || EXCLUDED.history
          RETURNING revision,starter_granted_at,started_at,completed_at`, [accountId, step, skipped, state.finished, grant ? new Date() : old?.starter_granted_at ?? null, state.appearancePending]);
        return { ...row, granted: grant };
      });
    },

    async addStamp(accountId, landmarkId) {
      assert(PASSPORT_IDS.includes(landmarkId), 'bad_stamp');
      return db.tx(async q => { await lockAccount(q, accountId); return (await q.query('INSERT INTO passport_stamps (account_id,landmark_id) VALUES ($1,$2) ON CONFLICT DO NOTHING', [accountId, landmarkId])).rowCount > 0; });
    },

    async offerContract(accountId, { offerId, jobId, route, expiresAt }) {
      assert(KEY.test(offerId) && JOB_IDS.includes(jobId) && Array.isArray(route) && route.length <= 16 && Number.isFinite(new Date(expiresAt).getTime()), 'bad_offer');
      return db.tx(async q => {
        await lockAccount(q, accountId);
        // The account lock spans lookup and insertion, including other workers.
        const live = await q.one(`SELECT id,offer_id,job_id,status,revision,expires_at,route FROM job_contracts
          WHERE account_id=$1 AND job_id=$2 AND status IN ('offered','accepted') AND expires_at>now()
          ORDER BY expires_at DESC LIMIT 1`, [accountId, jobId]);
        if (live) return live;
        return q.one(`INSERT INTO job_contracts (account_id,offer_id,job_id,status,route,expires_at)
          VALUES ($1,$2,$3,'offered',$4,$5) ON CONFLICT (account_id,offer_id) DO UPDATE SET offer_id=job_contracts.offer_id
          RETURNING id,offer_id,job_id,status,revision,expires_at,route`, [accountId, offerId, jobId, JSON.stringify(route), expiresAt]);
      });
    },

    async acceptContract(accountId, offerId, expectedRevision = 0) {
      assert(KEY.test(offerId) && int(expectedRevision, 0, 1_000_000_000), 'bad_accept');
      return db.tx(async q => {
        await lockAccount(q, accountId);
        const row = await q.one(`UPDATE job_contracts SET status='accepted',accepted_at=now(),revision=revision+1
          WHERE account_id=$1 AND offer_id=$2 AND status='offered' AND revision=$3 AND expires_at>now()
          RETURNING id,job_id,revision`, [accountId, offerId, expectedRevision]);
        assert(row, 'offer_unavailable');
        return row;
      });
    },

    async finishContract(accountId, offerId, { expectedRevision, wage, xp, idempotencyKey }) {
      assert(KEY.test(offerId) && KEY.test(idempotencyKey) && int(expectedRevision, 0, 1_000_000_000) && int(wage, 0, 1_500_000) && int(xp, 0, 10500), 'bad_finish');
      return db.tx(async q => {
        await lockAccount(q, accountId);
        const contract = await q.one('SELECT id,job_id,status,revision FROM job_contracts WHERE account_id=$1 AND offer_id=$2 FOR UPDATE', [accountId, offerId]);
        assert(contract, 'contract_missing');
        if (contract.status === 'done') return { finished: false, revision: contract.revision };
        assert(contract.status === 'accepted' && contract.revision === expectedRevision, 'stale_revision');
        const wallet = wage ? await ledger(q, accountId, idempotencyKey, 'job_wage', wage, contract.job_id, 'income') : null;
        const level = await q.one(`INSERT INTO job_levels (account_id,job_id,xp,level) VALUES ($1,$2,$3,1)
          ON CONFLICT (account_id,job_id) DO UPDATE SET xp=LEAST(1000000000,job_levels.xp+EXCLUDED.xp),updated_at=now()
          RETURNING xp`, [accountId, contract.job_id, xp]);
        const thresholds = [0, 150, 400, 800, 1400, 2300, 3500, 5200, 7500, 10500];
        const jobLevel = thresholds.filter(t => level.xp >= t).length;
        await q.query('UPDATE job_levels SET level=$3 WHERE account_id=$1 AND job_id=$2', [accountId, contract.job_id, jobLevel]);
        const done = await q.one(`UPDATE job_contracts SET status='done',finished_at=now(),revision=revision+1
          WHERE id=$1 RETURNING revision,finished_at`, [contract.id]);
        return { finished: true, ...done, wallet, xp: level.xp, level: jobLevel };
      });
    },
  });
}

export default createQuest3Store;
