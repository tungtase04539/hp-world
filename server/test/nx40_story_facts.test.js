import test from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {readStoryFacts, loadOriginTables} from '../src/game/origin.js';
import {JOB_XP_THRESHOLDS} from '../../js/shared/jobs3.js';
import {relLevel, REL_LEVELS} from '../../js/shared/v2/npc.js';
import {randomUUID} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createQuest3Engine, loadQuest3Content} from '../src/game/quest3_engine.js';
import {createQuest3Store, ledger} from '../src/game/quest3_store.js';
import {loadV2StoryContent} from '../src/game/quest3_world.js';
import {createV2Bus} from '../src/game/v2/bus.js';
import {chapterGates, stateEventForStep} from '../../js/shared/v2/story/gates.js';
import {LEGACY_MAPS} from '../../js/shared/v2/ids.js';
import {rankOf} from '../../js/shared/v2/econ.js';

// Copy to server/test/nx40_story_facts.test.js. Expand in this file per NXHa.
// Behavioral red uses existing exports and actual merged migration schemas.
test('NX40: existing story reader observes actual v2 records', async t => {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  const tables = await loadOriginTables();
  const account = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  const other = (await db.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
  await db.query("INSERT INTO game.v2_home_owned(account_id,house_id,hold) VALUES($1,'room','rent')", [account]);
  const jobId = 'giao_hang', xp = JOB_XP_THRESHOLDS[3];
  await db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,$3,4)', [account, jobId, xp]);
  const npcId = 'npc.n01_linh', points = REL_LEVELS[1].min;
  await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [account, npcId, points]);
  const facts = await db.tx(q => readStoryFacts(q, account, {tables, chapters: []}));
  await t.test('rented room becomes visible', () => assert.equal(facts.owns?.room, true));
  await t.test('v2 rank is visible without legacy job_levels', () => assert.equal(facts.ranks?.[jobId], 'tho'));
  await t.test('canonical relationship is visible', () => assert.equal(facts.relLevels?.[npcId], relLevel(points)));
  const otherFacts = await db.tx(q => readStoryFacts(q, other, {tables, chapters: []}));
  assert.notEqual(otherFacts.owns?.room, true);
  assert.notEqual(otherFacts.ranks?.[jobId], 'tho');
  assert.notEqual(otherFacts.relLevels?.[npcId], relLevel(points));
  assert.equal(Number((await db.one('SELECT count(*) AS n FROM job_levels WHERE account_id=$1', [account])).n), 0);
});

const epoch = Date.UTC(2026, 10, 5, 17, 18);
const context = {canPlay: true, age: 18, gameHour: 10, position: {x: 0, z: 0}};
const newAccount = async q => (await q.one('INSERT INTO accounts DEFAULT VALUES RETURNING id')).id;
const read = (db, id, tables) => db.tx(q => readStoryFacts(q, id, {tables, chapters: []}));
const emptyOwns = () => ({room: false, cart: false, stall: false, front: false, vehicle: false});
async function database(t) {
  const db = await createDb({driver: 'pglite', pgliteDir: 'memory'});
  t.after(() => db.close());
  await migrate(db);
  return db;
}
async function xpRow(q, id, jobId, xp, level = 1) {
  await q.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,$3,$4)', [id, jobId, xp, level]);
}
async function legacyRow(q, id, jobId, level, xp = 0) {
  await q.query('INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,$2,$3,$4)', [id, jobId, level, xp]);
}
async function home(q, id, houseId = 'room', hold = 'rent') {
  await q.query('INSERT INTO game.v2_home_owned(account_id,house_id,hold) VALUES($1,$2,$3)', [id, houseId, hold]);
}
async function holder(q, id, kind, open = false) {
  const lot = `lot.k1.nx40_${randomUUID().replaceAll('-', '')}`;
  await q.query('INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,$2,$3)', [lot, kind, 'K1']);
  await q.query(`INSERT INTO v2_shop4_holders(lot_id,kind,account_id,hold,purchase_price,purchase_key,claim_serial,acquired_day,last_open_day,open)
    VALUES($1,$2,$3,'rent',0,$4,1,'2020-01-01','2020-01-01',$5)`, [lot, kind, id, `purchase:${lot}:1`, open]);
  return lot;
}
async function vehicle(q, id) {
  await q.query('INSERT INTO v2_fleet(account_id) VALUES($1)', [id]);
  await q.query("INSERT INTO v2_fleet_vehicles(account_id,vehicle_id,kind) VALUES($1,'vehicle.1','motorbike')", [id]);
}
async function task(q, id, {status = 'done', valid = true, quality = 1, jobId = 'giao_hang', taskId = `j4:${randomUUID()}`} = {}) {
  await q.query(`INSERT INTO v2_jobs4_task(account_id,task_id,job_id,rank,seed,task,status,valid,quality,expires_at,min_duration_s)
    VALUES($1,$2,$3,'hoc_viec','nx40','{}',$4,$5,$6,$7,0)`, [id, taskId, jobId, status, valid, quality, new Date(epoch)]);
  return taskId;
}
function guarded(q, id, calls = []) {
  const check = (sql, params) => {
    assert.doesNotMatch(sql, /\b(?:INSERT|UPDATE|DELETE|BEGIN|COMMIT|ROLLBACK|CALL)\b/i);
    assert.match(sql.trim(), /^SELECT\b/i);
    assert.match(sql, /account_id\s*=\s*\$1/);
    assert.deepEqual(params, [id]);
    assert.doesNotMatch(sql, /v2_rep_|v2_shop4_lots/);
    assert.ok(!sql.includes(id), 'account must be bound, not interpolated');
    calls.push(sql);
  };
  return {
    query(sql, params) { check(sql, params); return q.query(sql, params); },
    one(sql, params) { check(sql, params); return q.one(sql, params); },
    exec() { assert.fail('projection used exec'); },
    tx() { assert.fail('projection opened a nested transaction'); },
  };
}

test('NX40 A1: real quest3 state consumes v2 facts and opens owns/rank/rel gates', async t => {
  const db = await database(t), tables = await loadOriginTables();
  const content = await loadV2StoryContent(await loadQuest3Content());
  const roomGate = facts => chapterGates([{id: 'room', requires: [{kind: 'owns', what: 'room'}]}], [], facts, tables).room;
  const relationship = REL_LEVELS.find(row => row.id === 'than');
  const engine = createQuest3Engine({db, store: createQuest3Store(db), content, config: {enabled: true, intentRate: 1000},
    now: () => epoch, resolveTarget: target => target ? {x: 0, z: 0, reachable: true} : null, storyBus: createV2Bus()});
  t.after(() => engine.close());
  const id = await newAccount(db), other = await newAccount(db);
  let state = await engine.state(id, context);
  for (const key of ['ch2', 'ch5', 's_n02_chi_thao']) assert.equal(state.v2Gates[key], false);
  assert.equal(roomGate(state.v2Facts), false);
  await home(db, other);
  await xpRow(db, other, 'giao_hang', JOB_XP_THRESHOLDS[3]);
  await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [other, 'npc.n02_chi_thao', relationship.min]);
  state = await engine.state(id, context);
  for (const key of ['ch2', 'ch5', 's_n02_chi_thao']) assert.equal(state.v2Gates[key], false, 'B must not open a gate for A');
  assert.equal(roomGate(state.v2Facts), false);
  await home(db, id);
  await xpRow(db, id, 'giao_hang', JOB_XP_THRESHOLDS[3], 1);
  await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [id, 'npc.n02_chi_thao', relationship.min]);
  state = await engine.state(id, context);
  assert.equal(state.v2Facts.owns.room, true);
  assert.equal(state.v2Gates.ch2, true);
  assert.equal(state.v2Gates.s_n02_chi_thao, true);
  // No authored isolated room requirement exists: evaluate it on actual engine facts.
  assert.equal(roomGate(state.v2Facts), true);
  await db.query('UPDATE v2_job_xp SET xp=$2 WHERE account_id=$1', [id, JOB_XP_THRESHOLDS[6]]);
  state = await engine.state(id, context);
  assert.equal(state.v2Gates.ch5, false);
  await holder(db, id, 'cart');
  state = await engine.state(id, context);
  assert.equal(state.v2Gates.ch5, true, 'actual ownership chapter gate flips once the holder exists');
  assert.deepEqual(state.v2Gates, chapterGates(content.v2.chapters, content.v2.sides, state.v2Facts, tables));
  const step = {kind: 'own', fact: {what: 'room'}};
  assert.deepEqual(stateEventForStep(step, state.v2Facts, tables), step);
  assert.equal(Number((await db.one('SELECT count(*) n FROM job_levels WHERE account_id=$1', [id])).n), 0);
});

test('NX40 A2: ranks use v2 XP authority, retain legacy-only jobs and enforce rank caps', async t => {
  const db = await database(t), tables = await loadOriginTables();
  await t.test('lower v2 wins; stored levels and legacy XP do not select rank', async () => {
    const id = await newAccount(db);
    await legacyRow(db, id, 'shipper', 10, JOB_XP_THRESHOLDS.at(-1));
    await legacyRow(db, id, 'taxi', 4);
    await xpRow(db, id, 'giao_hang', 0, 10);
    await xpRow(db, id, 'unknown_job', JOB_XP_THRESHOLDS.at(-1), 10);
    const facts = await read(db, id, tables);
    assert.deepEqual(facts.ranks, {giao_hang: 'hoc_viec', taxi: 'tho'});
    await db.query('UPDATE v2_job_xp SET xp=$2,level=1 WHERE account_id=$1 AND job_id=$3', [id, JOB_XP_THRESHOLDS[6], 'giao_hang']);
    assert.equal((await read(db, id, tables)).ranks.giao_hang, 'tho_ca');
  });
  await t.test('table-derived rank boundaries, musician cap, no venue promotion at level ten', async () => {
    for (const row of tables.ranks.rows.filter(row => row.id !== 'chu')) {
      for (const level of new Set([Math.max(1, row.minLevel - 1), row.minLevel])) {
        const id = await newAccount(db), xp = JOB_XP_THRESHOLDS[level - 1];
        await xpRow(db, id, 'giao_hang', xp, level === 1 ? 10 : 1);
        assert.equal((await read(db, id, tables)).ranks.giao_hang, rankOf(level, {hasVenue: false}));
      }
    }
    const id = await newAccount(db);
    await home(db, id);
    for (const kind of ['cart', 'stall', 'front']) await holder(db, id, kind);
    await vehicle(db, id);
    for (const job of tables.jobs.rows) await xpRow(db, id, job.id, JOB_XP_THRESHOLDS.at(-1), 1);
    const facts = await read(db, id, tables);
    assert.equal(Object.keys(facts.ranks).length, tables.jobs.rows.length);
    for (const job of tables.jobs.rows) {
      assert.equal(facts.ranks[job.id], rankOf(10, {hasVenue: false, rankCap: job.rankCap}));
      assert.notEqual(facts.ranks[job.id], 'chu');
    }
    assert.equal(facts.ranks.nghe_si, tables.jobs.rows.find(row => row.id === 'nghe_si').rankCap);
  });
  await t.test('schema-rejected XP ruleErrors remove the v2 job rather than restoring legacy', async () => {
    const id = await newAccount(db);
    await legacyRow(db, id, 'shipper', 10);
    await legacyRow(db, id, 'taxi', 4);
    await xpRow(db, id, 'giao_hang', 0);
    for (const xp of [-1, .5, NaN, Infinity, 'invalid', Number.MAX_SAFE_INTEGER + 1]) {
      await db.tx(async q => {
        const scoped = guarded(q, id);
        const instrumented = {...scoped, async query(sql, params) {
          const result = await scoped.query(sql, params);
          return /FROM v2_job_xp\b/.test(sql) ? {...result, rows: result.rows.map(row => ({...row, xp}))} : result;
        }};
        const facts = await readStoryFacts(instrumented, id, {tables, chapters: []});
        assert.equal(Object.hasOwn(facts.ranks, 'giao_hang'), false, `invalid XP ${xp}`);
        assert.equal(facts.ranks.taxi, 'tho');
      });
    }
  });
  await t.test('every mapped legacy-only job retains its legacy behavior', async () => {
    const id = await newAccount(db);
    for (const legacy of Object.keys(LEGACY_MAPS.jobs)) await legacyRow(db, id, legacy, 10);
    const facts = await read(db, id, tables);
    for (const [legacy, mapped] of Object.entries(LEGACY_MAPS.jobs)) {
      const job = tables.jobs.rows.find(row => row.id === mapped);
      if (job) assert.equal(facts.ranks[mapped], rankOf(10, {hasVenue: false, rankCap: job.rankCap}), legacy);
    }
  });
});

test('NX40 A2: null domains, all legal home holds and actual shop/fleet holdings', async t => {
  const db = await database(t), tables = await loadOriginTables();
  await t.test('no rows keeps four optional domains null and account reputation zero', async () => {
    const id = await newAccount(db), facts = await read(db, id, tables);
    for (const key of ['relLevels', 'qualityShifts', 'owns', 'shopLevel']) assert.equal(facts[key], null);
    assert.equal(facts.reputation, 0);
    assert.deepEqual(facts.ranks, {});
  });
  await t.test('ward bed is observed but not a room; all legal holds of larger homes qualify', async () => {
    const houses = JSON.parse(await readFile(new URL('../../content/v2/houses.json', import.meta.url), 'utf8'));
    for (const row of houses.rows) for (const hold of ['rent', 'buy', 'legacy_free', 'free']) {
      const id = await newAccount(db);
      await home(db, id, row.id, hold);
      assert.deepEqual((await read(db, id, tables)).owns, {...emptyOwns(), room: row.id !== 'ward_bed'}, `${row.id}/${hold}`);
    }
  });
  await t.test('closed and lazily revoked holders count; explicit deletion removes only that holding', async () => {
    for (const kind of ['cart', 'stall', 'front']) for (const open of [false, true]) {
      const id = await newAccount(db);
      const lot = await holder(db, id, kind, open);
      assert.deepEqual((await read(db, id, tables)).owns, {...emptyOwns(), [kind]: true});
      await home(db, id, 'ward_bed', 'free');
      await db.query('DELETE FROM v2_shop4_holders WHERE lot_id=$1', [lot]);
      assert.deepEqual((await read(db, id, tables)).owns, emptyOwns());
    }
    const id = await newAccount(db);
    await vehicle(db, id);
    assert.deepEqual((await read(db, id, tables)).owns, {...emptyOwns(), vehicle: true});
    await home(db, id, 'ward_bed', 'free');
    await db.query('DELETE FROM v2_fleet_vehicles WHERE account_id=$1', [id]);
    assert.deepEqual((await read(db, id, tables)).owns, emptyOwns());
    await db.query('DELETE FROM game.v2_home_owned WHERE account_id=$1', [id]);
    assert.equal((await read(db, id, tables)).owns, null);
  });
  await t.test('offers, queues and receipt claims are not holdings', async () => {
    const id = await newAccount(db), lot = `lot.k1.nx40_${randomUUID().replaceAll('-', '')}`;
    await db.query("INSERT INTO v2_shop4_lots(lot_id,kind,zone) VALUES($1,'stall','K1')", [lot]);
    await db.query("INSERT INTO v2_shop4_queue(zone,account_id,device_id,position,joined_at) VALUES('K1',$1,$2,1,0)", [id, randomUUID()]);
    await db.query("INSERT INTO v2_shop4_offers(lot_id,account_id,zone,offered_at,expires_at) VALUES($1,$2,'K1',0,1)", [lot, id]);
    await db.query('INSERT INTO game.v2_home_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [id, randomUUID(), '{}', '{"houseId":"room"}']);
    assert.equal((await read(db, id, tables)).owns, null);
    await home(db, id, 'room', 'free');
    await db.query('DELETE FROM game.v2_home_owned WHERE account_id=$1', [id]);
    assert.equal((await read(db, id, tables)).owns, null, 'released home must disappear');
  });
});

test('NX40 A2: relationship levels follow canonical IDs and every owner threshold', async t => {
  const db = await database(t), tables = await loadOriginTables(), id = await newAccount(db);
  for (let k = 0; k < REL_LEVELS.length; k++) {
    const boundary = REL_LEVELS[k];
    for (const points of new Set([Math.max(0, boundary.min - 1), boundary.min])) {
      await db.query(`INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)
        ON CONFLICT(account_id,npc_id) DO UPDATE SET points=EXCLUDED.points`, [id, 'npc.n01_linh', points]);
      const expected = points >= boundary.min ? boundary.id : REL_LEVELS[k - 1].id;
      assert.deepEqual((await read(db, id, tables)).relLevels, {'npc.n01_linh': expected});
    }
  }
  for (const npcId of ['n01_linh', 'man_ga', 'npc.invalid', 'npc.n01_Linh', null]) {
    await db.tx(async q => {
      const scoped = guarded(q, id);
      const facts = await readStoryFacts({...scoped, async query(sql, params) {
        const result = await scoped.query(sql, params);
        return /FROM v2_npc_rel\b/.test(sql) ? {...result, rows: [{npc_id: npcId, points: REL_LEVELS.at(-1).min}]} : result;
      }}, id, {tables, chapters: []});
      assert.deepEqual(facts.relLevels, {}, 'noncanonical rows are observed but cannot open a relationship gate');
    });
  }
  for (const points of [-1, .5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, null, false, String(REL_LEVELS[1].min)]) {
    await db.tx(async q => {
      const scoped = guarded(q, id);
      const facts = await readStoryFacts({...scoped, async query(sql, params) {
        const result = await scoped.query(sql, params);
        return /FROM v2_npc_rel\b/.test(sql) ? {...result, rows: [{npc_id: 'npc.n01_linh', points}]} : result;
      }}, id, {tables, chapters: []});
      assert.deepEqual(facts.relLevels, {});
    });
  }
});

test('NX40 A2: quality counts lifetime distinct paid task identities and retains null versus zero', async t => {
  const db = await database(t), tables = await loadOriginTables(), id = await newAccount(db), other = await newAccount(db);
  await xpRow(db, id, 'giao_hang', JOB_XP_THRESHOLDS.at(-1));
  await task(db, other);
  await task(db, id, {status: 'accepted'});
  await task(db, id, {status: 'expired'});
  await task(db, id, {status: 'offered', jobId: 'phu_bep'});
  await task(db, id, {status: 'cancelled'});
  assert.equal((await read(db, id, tables)).qualityShifts, null);
  await task(db, id, {valid: false, quality: 1.25});
  assert.equal((await read(db, id, tables)).qualityShifts, 0);
  await task(db, id, {valid: null});
  await task(db, id, {quality: .999});
  await task(db, id, {quality: null});
  assert.equal((await read(db, id, tables)).qualityShifts, 0);
  const identity = await task(db, id);
  await db.query('UPDATE v2_jobs4_task SET quality=1.25,revision=revision+1 WHERE account_id=$1 AND task_id=$2', [id, identity]);
  await task(db, other, {taskId: identity});
  assert.equal((await read(db, id, tables)).qualityShifts, 1);
  // A later invalid result never resets the lifetime count; all job producers share this table.
  await task(db, id, {valid: false});
  for (const jobId of ['boc_xep', 'chup_anh', 'phu_bep']) await task(db, id, {jobId, quality: 1.25});
  const facts = await read(db, id, tables);
  assert.equal(facts.qualityShifts, 4);
  const gate = min => chapterGates([{id: 'quality', requires: [{kind: 'quality_shifts', min, count: 4}]}], [], facts, tables).quality;
  assert.equal(gate(1), true);
  assert.equal(gate(.8), false);
  await db.tx(async q => {
    const calls = [];
    await readStoryFacts(guarded(q, id, calls), id, {tables, chapters: []});
    assert.ok(calls.includes("SELECT count(DISTINCT task_id) n FROM v2_jobs4_task WHERE account_id=$1 AND status='done' AND valid IS TRUE AND quality >= 1"));
  });
});

test('NX40 A2: shop level belongs to this account; reputation board values never become a story scalar', async t => {
  const db = await database(t), tables = await loadOriginTables(), id = await newAccount(db), other = await newAccount(db);
  await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,4)', [other]);
  await holder(db, id, 'front');
  assert.equal((await read(db, id, tables)).shopLevel, null);
  await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,1)', [id]);
  for (const level of [1, 2, 3, 4]) {
    await db.query('UPDATE v2_shop4_accounts SET level=$2 WHERE account_id=$1', [id, level]);
    assert.equal((await read(db, id, tables)).shopLevel, level);
  }
  await db.query("INSERT INTO v2_rep_rank(board,scope_key,subject,account_id,rank,value) VALUES('busy_shop','nx40',$1,$2,1,999999)", [id, id]);
  const facts = await read(db, id, tables);
  assert.equal(facts.reputation, 0);
  assert.equal(chapterGates([{id: 'rep', requires: [{kind: 'reputation', min: 0}]}], [], facts, tables).rep, true);
});

test('NX40 A3: enclosing q only, immutable projections, unchanged rows over three reads, rollback and SQL errors', async t => {
  const db = await database(t), tables = await loadOriginTables(), id = await newAccount(db), other = await newAccount(db);
  await home(db, id);
  await xpRow(db, id, 'giao_hang', JOB_XP_THRESHOLDS[3]);
  await legacyRow(db, id, 'taxi', 4);
  await holder(db, id, 'cart');
  await vehicle(db, id);
  await task(db, id);
  await db.query('INSERT INTO v2_shop4_accounts(account_id,level) VALUES($1,2)', [id]);
  await db.query('INSERT INTO v2_npc_rel(account_id,npc_id,points) VALUES($1,$2,$3)', [id, 'npc.n01_linh', REL_LEVELS[1].min]);
  await db.query('INSERT INTO v2_npc_rel_receipts(account_id,request_id,fingerprint,result) VALUES($1,$2,$3,$4)', [id, randomUUID(), 'a'.repeat(64), '{}']);
  await db.query('INSERT INTO game.v2_home_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [id, randomUUID(), '{}', '{}']);
  await db.query('INSERT INTO v2_fleet_receipts(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [id, 'nx40_read', '{}', '{}']);
  await db.query('INSERT INTO v2_shop4_commands(account_id,request_id,intent,result) VALUES($1,$2,$3,$4)', [id, 'nx40_read', '{}', '{}']);
  await db.query("INSERT INTO quest_progress(account_id,quest_id,quest_version,status) VALUES($1,'v2story.nx40.read',1,'active')", [id]);
  await db.tx(q => ledger(q, id, `nx40:${id}`, 'quest', 100));
  const relations = ['accounts', 'game.v2_home_owned', 'game.v2_home_active', 'game.v2_home_layout', 'game.v2_home_receipts',
    'v2_shop4_accounts', 'v2_shop4_lots', 'v2_shop4_holders', 'v2_shop4_queue', 'v2_shop4_offers', 'v2_shop4_commands',
    'v2_fleet', 'v2_fleet_vehicles', 'v2_fleet_receipts', 'v2_npc_rel', 'v2_npc_rel_receipts', 'v2_jobs4_task', 'v2_jobs4_group',
    'v2_job_xp', 'job_levels', 'wallet_ledger', 'economy_daily', 'quest_progress', 'v2_account', 'v2_origin', 'v2_origin_days'];
  const snapshot = async q => {
    const result = {};
    for (const relation of relations) {
      // Relation names are this fixed fixture list, never caller input.
      const rows = (await q.query(`SELECT * FROM ${relation}`)).rows.map(row => JSON.stringify(row)).sort();
      result[relation] = {count: rows.length, rows};
    }
    return result;
  };
  const before = await snapshot(db), calls = [];
  const facts = [];
  for (let i = 0; i < 3; i++) {
    facts.push(await db.tx(async q => {
      // A global query or sibling service would escape the transaction and fail here.
      const original = Object.fromEntries(['one', 'query', 'exec', 'tx'].map(key => [key, db[key]]));
      for (const key of Object.keys(original)) db[key] = () => { assert.fail(`global db.${key} used during projection`); };
      try { return await readStoryFacts(guarded(q, id, calls), id, {tables, chapters: []}); }
      finally { Object.assign(db, original); }
    }));
    assert.deepEqual(await snapshot(db), before, `business rows changed after read ${i + 1}`);
  }
  assert.deepEqual(facts[0], facts[1]); assert.deepEqual(facts[1], facts[2]);
  assert.notEqual(facts[0], facts[1]); assert.notEqual(facts[0].ranks, facts[1].ranks);
  for (const item of [facts[0], facts[0].owns, facts[0].ranks, facts[0].relLevels, facts[0].chaptersDone]) assert.ok(Object.isFrozen(item));
  assert.throws(() => { facts[0].owns.room = false; }, TypeError);
  assert.throws(() => { facts[0].ranks.giao_hang = 'chu'; }, TypeError);
  assert.throws(() => { facts[0].relLevels['npc.n01_linh'] = 'tri_ky'; }, TypeError);
  assert.throws(() => facts[0].chaptersDone.push('ch6'), TypeError);
  const {readV2StoryFacts} = await import('../src/game/v2/story_facts.js');
  const direct = await db.tx(q => readV2StoryFacts(guarded(q, id), id, {tables}));
  for (const item of [direct, direct.owns, direct.ranks, direct.relLevels]) assert.ok(Object.isFrozen(item));
  const rollback = Error('nx40_fixture_rollback');
  await assert.rejects(db.tx(async q => {
    await q.query("DELETE FROM game.v2_home_owned WHERE account_id=$1", [id]);
    await q.query('UPDATE v2_job_xp SET xp=0 WHERE account_id=$1', [id]);
    await q.query('UPDATE v2_npc_rel SET points=0 WHERE account_id=$1', [id]);
    await q.query('UPDATE v2_jobs4_task SET valid=false WHERE account_id=$1', [id]);
    await q.query('UPDATE v2_shop4_accounts SET level=1 WHERE account_id=$1', [id]);
    await home(q, other);
    const staged = await readStoryFacts(guarded(q, id), id, {tables, chapters: []});
    assert.equal(staged.owns.room, false); assert.equal(staged.ranks.giao_hang, 'hoc_viec');
    assert.equal(staged.relLevels['npc.n01_linh'], REL_LEVELS[0].id);
    assert.equal(staged.qualityShifts, 0); assert.equal(staged.shopLevel, 1);
    assert.equal((await readStoryFacts(guarded(q, other), other, {tables, chapters: []})).owns.room, true);
    throw rollback;
  }), error => error === rollback);
  assert.deepEqual(await snapshot(db), before);
  assert.deepEqual(await read(db, id, tables), facts[0]);
  assert.equal((await read(db, other, tables)).owns, null);
  const sqlError = Error('nx40_sql_failure');
  for (const relation of ['v2_job_xp', 'v2_npc_rel', 'game.v2_home_owned', 'v2_shop4_holders', 'v2_fleet_vehicles', 'v2_jobs4_task', 'v2_shop4_accounts']) {
    await assert.rejects(db.tx(async q => {
      const scoped = guarded(q, id), fail = sql => { if (sql.includes(`FROM ${relation}`)) throw sqlError; };
      return readStoryFacts({...scoped, query(sql, params) { fail(sql); return scoped.query(sql, params); },
        one(sql, params) { fail(sql); return scoped.one(sql, params); }}, id, {tables, chapters: []});
    }), error => error === sqlError);
  }
  await assert.rejects(db.tx(q => readStoryFacts({...guarded(q, id), one: (sql, params) => /FROM v2_shop4_accounts\b/.test(sql)
    ? q.one('SELECT nx40_missing_column FROM v2_shop4_accounts WHERE account_id=$1', params) : guarded(q, id).one(sql, params)}, id, {tables, chapters: []})),
  error => error.code === '42703');
  assert.deepEqual(await read(db, id, tables), facts[0]);
  assert.deepEqual(await snapshot(db), before);
  assert.ok(calls.some(sql => sql.includes('game.v2_home_owned')));
});
