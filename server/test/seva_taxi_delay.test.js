import test, {before, after} from 'node:test';
import assert from 'node:assert/strict';
import {createDb} from '../src/db/db.js';
import {migrate} from '../src/db/migrate.js';
import {createJobs4} from '../src/game/jobs4/index.js';
import {createTransportServer, register as registerTransport} from '../src/game/jobs4/transport.js';
import {register as registerJobs4} from '../src/api/jobs4.js';
import {ledger} from '../src/game/quest3_store.js';
import {createSoloTransportJobs4} from '../../js/v2/solo/transport.js';
import {createLocalSoloStore} from '../../js/v2/solo/store.js';
import {createSoloWallet} from '../../js/v2/solo/wallet.js';
import {GAME_DAY_S, V2_CLOCK_EPOCH_MS} from '../../js/shared/v2/clock.js';
import {loadTables} from '../../tests/v2/harness.mjs';
import {fixture, tables as fixtureTables, fleetTables} from '../../tests/v2/helpers/g5g_fixture.mjs';

const tables = {...fixtureTables,...loadTables(undefined,['events','world_v2','transit_geo'])};
const at = h => Math.ceil(V2_CLOCK_EPOCH_MS + h * GAME_DAY_S * 1000 / 24);
const k2 = {x: -123,z: -351}, k1 = {x: 0,z: 0};
const seed5 = tables.transit_geo.zones.find(z => z.id === 'K5').seeds[0], k5 = {x: seed5[0],z: seed5[1]};
let db;
before(async () => { db = await createDb({driver: 'pglite',pgliteDir: 'memory'}); await migrate(db); });
after(async () => db?.close());
async function setup(position = k2, hour = 10) {
  let now = at(hour);
  const f = fixture(), account = (await db.one("INSERT INTO accounts(age_band,created_at) VALUES('18+',$1) RETURNING id",[new Date(at(0) - 96 * 3600000)])).id;
  await db.tx(q => ledger(q,account,'seed:' + account,'fixture',100000));
  const ctx = {...f.ctx,position: {...position},canPlay: true,age: '18+',accountCreatedAt: at(0) - 96 * 3600000,playedMinutesToday: 0};
  const options = {tables,fleetTables,transportTable: f.table,...f.ports};
  const bundle = createTransportServer(options), session = {entity: {...position},channel: 1};
  const jobs = createJobs4({db,tables,...bundle,now: () => now,
    authority: {context: () => ctx,sessionOf: () => session,deviceIdOf: id => id},playtime: {usedTodayS: () => 0}});
  const routes = new Map(), services = new Map([['quest3Authority',{context: () => ctx}],
    ['auth',{verifyAccess: async () => ({sub: account})}],['social',{sessionOf: () => session}],['playtime',{usedTodayS: () => 0}]]);
  const app = {db,nowMs: () => now,has: n => services.has(n),get: n => services.get(n),provide: (n,v) => services.set(n,v),
    http: {get: (p,h) => routes.set(p,h),post: (p,h) => routes.set(p,h)}};
  await registerJobs4(app,{enabled: true,tables,...bundle});
  return {f,account,ctx,options,bundle,jobs,app,setNow: value => now = value,
    offer: async id => (await jobs.offers(account,ctx)).find(o => o.jobId === id),
    call: (path,json) => routes.get(path)({headers: {authorization: 'Bearer fixture'},json})};
}

test('SEVa taxi offer in an active ket_xe zone carries congestion', async () => {
  const f = await setup(), o = await f.offer('taxi');
  assert.equal(o.task.congestion?.typeId,'ket_xe','SEVa congestion ' + JSON.stringify(o.task.congestion));
  const row = await db.one('SELECT task,min_duration_s FROM v2_jobs4_task WHERE task_id=$1',[o.taskId]);
  assert.deepEqual(row.task,o.task);
  assert.equal(row.task.congestion.overspeedKmh,25); assert.equal(row.task.congestion.etaMul,1.6);
  const http = (await f.call('/v1/jobs4')).jobs.find(o => o.jobId === 'taxi');
  assert.deepEqual(http.task,row.task);
  const {minDurationS} = f.bundle.plugins.find(p => p.id === 'taxi');
  assert.equal(Number(row.min_duration_s),minDurationS(o.task));
});

test('SEVa server and solo policy contexts agree at every event boundary', async () => {
  const f = await setup(), store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store,tables,now: () => at(10)});
  wallet.credit('fixture',100000,'fixture');
  const solo = createSoloTransportJobs4({...f.options,store,wallet,now: () => at(10),rng: () => 42 / 2 ** 32});
  for (const [position,hour,active] of [[k2,9,true],[k2,10,true],[k2,11,false],[k2,8.99,false],
    [k5,31,true],[k1,10,false],[{x: 1e8,z: 0},10,false]]) {
    for (const jobId of ['taxi','xe_om','giao_hang','xe_tai']) {
      const input = {account: f.account,jobId,rank: 'hoc_viec',at: at(hour) + .75,ctx: {...f.ctx,position}};
      const a = await db.tx(q => f.bundle.policies[jobId].offerContext(q,input));
      const b = solo.policies[jobId].offerContext(store,input);
      assert.deepEqual(a,b,JSON.stringify({position,hour,jobId}));
      assert.equal(Object.hasOwn(a,'congestion'),active && jobId === 'taxi');
    }
  }
});

test('SEVa HTTP accepted congestion is persisted and stays fixed after moving and schedule expiry', async () => {
  const f = await setup(), response = await f.call('/v1/jobs4'), o = response.jobs.find(o => o.jobId === 'taxi');
  assert.equal(o.task.congestion?.typeId,'ket_xe');
  await f.call('/v1/jobs4/accept',{taskId: o.taskId,reqId: 1});
  f.ctx.position = k1; f.setNow(at(11));
  const again = (await f.call('/v1/jobs4')).jobs.find(o => o.jobId === 'taxi');
  assert.equal(again.taskId,o.taskId); assert.deepEqual(again.task.congestion,o.task.congestion);
  const row = await db.one('SELECT task,status FROM v2_jobs4_task WHERE task_id=$1',[o.taskId]);
  assert.equal(row.status,'accepted'); assert.deepEqual(row.task.congestion,o.task.congestion);
  assert.equal((await db.one("SELECT count(*)::int n FROM wallet_ledger WHERE account_id=$1 AND source='job4_rental'",[f.account])).n,1);
});

test('SEVa persisted server task matches solo for the server seed; quiet zones and xe om stay clear', async () => {
  for (const position of [k2,k1]) {
    const f = await setup(position);
    for (const jobId of ['taxi','xe_om']) {
      const store = createLocalSoloStore({storage: null}), wallet = createSoloWallet({store,tables,now: () => at(10)});
      wallet.credit('fixture',100000,'fixture');
      const o = await f.offer(jobId);
      const solo = createSoloTransportJobs4({...f.options,store,wallet,now: () => at(10),rng: () => o.seed / 2 ** 32});
      const s = solo.offers('solo',f.ctx).find(o => o.jobId === jobId);
      assert.deepEqual(s.task,o.task);
      assert.equal(Object.hasOwn(o.task,'congestion'),position === k2 && jobId === 'taxi');
    }
  }
});

test('SEVa v2 disabled transport registration is inert', async () => {
  const app = new Proxy({}, {get(_target,key) { throw Error('disabled access ' + String(key)); }});
  assert.equal(await registerTransport(app,{enabled: false}),undefined);
});
