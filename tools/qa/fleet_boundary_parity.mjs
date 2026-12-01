// NX162 measurement only. Authority modules are loaded only by the explicit runner.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {initialFleet, accrueFleet, applyFleet} from '../../js/shared/v2/fleet.js';
import {passiveCap} from '../../js/shared/v2/own.js';
import {vnDay} from '../../js/shared/v2/clock.js';

export const FLEET_BOUNDARY_PARITY_VERSION = 'fleet-boundary-parity/1';
const ROOT = path.resolve(fileURLToPath(new URL('../../', import.meta.url)));
const DAY = 86_400_000, HOUR = DAY / 24;
const VARIANTS = ['long', 'split'], AUTHORITIES = ['solo', 'online'];
const TABLE_FILES = ['economy', 'fleet', 'shops', 'jobs', 'ranks', 'fleet_running'];
const SOURCE_FILES = [
  'js/shared/v2/fleet.js', 'js/shared/v2/own.js', 'js/shared/v2/clock.js',
  'js/shared/v2/econ.js', 'js/shared/economy.js', 'js/shared/constants.js',
  'js/v2/solo/store.js', 'js/v2/solo/wallet.js', 'js/v2/solo/passive.js',
  'js/v2/solo/fleet.js', 'js/v2/integration/solo.js',
  'server/src/game/fleet.js', 'server/src/game/passive.js',
  'server/src/game/quest3_store.js', 'server/src/game/v2/integration/economy.js',
  'server/src/db/db.js', 'server/src/db/migrate.js',
];
const SCENARIO_IDS = [
  'fractional', 'midnight-before', 'midnight-exact', 'midnight-after',
  'expiry', 'coincident', 'multiple-expiries', 'till-full',
  'shared-shop-half', 'shared-shop-full', 'shared-shop-collect', 'shared-clamp-fraction',
  'collect-replay', 'reopen-gap', 'reopen-expiry', 'wallet-refusal',
];
const clone = value => structuredClone(value);
const canonical = value => JSON.stringify(sortData(value));
function sortData(value) {
  if (Array.isArray(value)) return value.map(sortData);
  if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort().map(k => [k, sortData(value[k])]));
  return value;
}
const sha = value => createHash('sha256').update(value).digest('hex');
const equal = (a, b) => canonical(a) === canonical(b);
const int = n => Number.isSafeInteger(n) && n >= 0;
const clock = at => ({utc: new Date(at).toISOString(), vnDay: vnDay(at), zone: 'UTC+07:00'});
const nextMidnight = at => Date.parse(vnDay(at) + 'T00:00:00+07:00') + DAY;
const json = value => JSON.parse(JSON.stringify(value));
const sum = rows => rows.reduce((n, row) => n + row, 0);
function requireThat(yes, message) { if (!yes) throw new Error(message); }

function tableBundle() {
  return TABLE_FILES.map(name => {
    const file = `content/v2/${name}.json`, text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    return {name, path: file, sha256: sha(text), bytes: Buffer.byteLength(text), text};
  });
}
function parseTables(bundle) {
  return Object.fromEntries(bundle.map(row => [row.name === 'fleet_running' ? 'running' : row.name, JSON.parse(row.text)]));
}
function sourceIdentities() {
  const migrations = fs.readdirSync(path.join(ROOT, 'server/src/db/migrations')).filter(f => f.endsWith('.sql')).sort();
  return [...SOURCE_FILES, ...migrations.map(f => `server/src/db/migrations/${f}`)].map(file => {
    const bytes = fs.readFileSync(path.join(ROOT, file));
    return {path: file, bytes: bytes.length, sha256: sha(bytes)};
  });
}
function toolIdentity() {
  const bytes = fs.readFileSync(fileURLToPath(import.meta.url));
  return {path: 'tools/qa/fleet_boundary_parity.mjs', bytes: bytes.length, sha256: sha(bytes)};
}
function rules(tables) {
  const rank = tables.ranks.rows.find(r => r.id === tables.fleet.licenceRank)?.minLevel;
  const job = tables.jobs.rows.find(r => r.group === tables.fleet.licenceGroup && r.legacyId)?.legacyId;
  requireThat(int(rank) && job, 'authored_licence_fixture_unavailable');
  // Derive the hire duration from the rule, rather than inventing a fixture TTL.
  let state = initialFleet(0);
  for (const [i, intent] of [
    {action: 'licence'}, {action: 'buy', kind: 'car'},
    {action: 'assign', vehicleId: 'vehicle.1', slot: 1}, {action: 'driver_hire', vehicleId: 'vehicle.1'},
  ].entries()) {
    const result = applyFleet(state, {...intent, requestId: `nx162_rule_${i}`}, {tables, now: 0, transportLevel: rank});
    requireThat(result.ok, 'rule_fixture_' + result.code); state = result.state;
  }
  return {rank, job, driverDuration: state.vehicles[0].driverUntil, openingWallet: tables.economy.walletCap};
}

function makeScenarios(tables) {
  const r = rules(tables), dayStart = Date.parse('2026-11-04T00:00:00+07:00');
  const start = dayStart + 10 * HOUR, midnight = dayStart + DAY;
  function make(id, at, length, options = {}) {
    let serial = 0;
    const command = (time, body, label) => ({id: label ?? `command-${serial}`, at: time, kind: 'command',
      body: {...body, requestId: body.requestId ?? `nx162_${id.replaceAll('-', '_')}_${serial++}`}});
    const events = [command(at, {action: 'licence'}, 'licence')];
    const kinds = options.kinds ?? ['car'];
    kinds.forEach((kind, i) => {
      events.push(command(at, {action: 'buy', kind}, `buy-${i + 1}`));
      events.push(command(at, {action: 'assign', vehicleId: `vehicle.${i + 1}`, slot: i + 1}, `assign-${i + 1}`));
      events.push(command(at + (options.hireOffsets?.[i] ?? 0), {action: 'driver_hire', vehicleId: `vehicle.${i + 1}`}, `hire-${i + 1}`));
    });
    events.push({id: 'opening', kind: 'observe', at});
    const add = event => events.push(event);
    const cmd = (time, body, label) => { const event = command(time, body, label); add(event); return event; };
    options.extra?.({add, cmd, at, end: at + length});
    add({id: 'final', kind: 'observe', at: at + length});
    add({id: 'final-repeat', kind: 'observe', at: at + length, guard: 'repeat-read'});
    // Stable sort preserves action order at a coincident boundary.
    events.sort((a, b) => a.at - b.at);
    const expiries = events.filter(e => e.kind === 'command' && e.body.action === 'driver_hire').map(e => ({at: e.at + r.driverDuration, id: e.body.vehicleId}));
    const boundaries = [];
    for (let t = nextMidnight(at); t <= at + length; t += DAY) boundaries.push({at: t, kind: 'vn-midnight'});
    for (const expiry of expiries) boundaries.push({...expiry, kind: 'driver-expiry', withinWindow: expiry.at <= at + length});
    for (const event of events) boundaries.push({at: event.at, kind: event.kind === 'command' ? 'action' : 'checkpoint', id: event.id});
    const splitTimes = new Set([at + 1, at + 1001, at + Math.floor(length / 3), at + length - 1]);
    for (const b of boundaries.filter(b => ['vn-midnight', 'driver-expiry'].includes(b.kind))) {
      for (const offset of [-1, 0, 1]) splitTimes.add(b.at + offset);
    }
    const commonTimes = new Set(events.map(e => e.at));
    const gap = options.gap ?? null;
    const observations = [...splitTimes].filter(t => t > at && t < at + length && !commonTimes.has(t) &&
      !(gap && t > gap[0] && t < gap[1])).sort((a, b) => a - b).map(t => ({id: `partition-${t}`, at: t, kind: 'observe', extra: true}));
    boundaries.push(...observations.map(e => ({at: e.at, id: e.id, kind: 'partition-checkpoint'})));
    return {id, label: id, start: at, end: at + length, clocks: {start: clock(at), end: clock(at + length)},
      rules: r, events, observations, gap, boundaries: boundaries.sort((a, b) => a.at - b.at || a.kind.localeCompare(b.kind) || (a.id ?? '').localeCompare(b.id ?? ''))};
  }
  const shop = (fraction, subtract = 0) => ({id: 'shop-credit', kind: 'shop-credit', fraction, subtract});
  const collect = (cmd, at, label = 'collect') => cmd(at, {action: 'collect'}, label);
  return [
    make('fractional', start, 1_234_567),
    make('midnight-before', midnight - HOUR, 2 * HOUR),
    make('midnight-exact', midnight - HOUR, HOUR),
    make('midnight-after', midnight - HOUR, HOUR + 1),
    make('expiry', start, r.driverDuration + 1_234_567),
    make('coincident', dayStart, r.driverDuration + HOUR),
    make('multiple-expiries', start, r.driverDuration + 2 * HOUR, {kinds: ['car', 'motorbike'], hireOffsets: [0, HOUR]}),
    make('till-full', start, r.driverDuration + 2 * HOUR, {kinds: ['car', 'motorbike'], hireOffsets: [0, HOUR],
      extra: ({add, cmd, at}) => {
        add({id: 'full-till-before-collect', kind: 'observe', at: at + r.driverDuration});
        collect(cmd, at + r.driverDuration, 'collect-at-cap-drop');
      }}),
    make('shared-shop-half', start, HOUR + 1, {extra: ({add, at}) => add({...shop(1 / 2), at})}),
    make('shared-shop-full', start, 2 * HOUR + 1, {extra: ({add, at}) => add({...shop(1), at})}),
    make('shared-shop-collect', start, 3 * HOUR + 1, {extra: ({add, at}) => {
      add({...shop(1), at}); add({id: 'before-shop-collect', kind: 'observe', at: at + HOUR});
      add({id: 'collect-shop', kind: 'shop-collect', at: at + HOUR});
    }}),
    make('shared-clamp-fraction', start, 1_234_567, {extra: ({add, at}) => add({...shop(1, 1), at})}),
    make('collect-replay', start, 3 * HOUR, {extra: ({cmd, add, at}) => {
      const first = collect(cmd, at + HOUR); add({...first, id: 'collect-retry', guard: 'replay'});
      add({...first, id: 'collect-late-replay', at: at + 2 * HOUR, guard: 'replay'});
    }}),
    make('reopen-gap', midnight - HOUR, 3 * HOUR, {gap: [midnight - HOUR / 2, midnight + HOUR], extra: ({add, cmd, at}) => {
      collect(cmd, at + HOUR / 4, 'before-close-collect');
      add({id: 'before-close', kind: 'observe', at: at + HOUR / 2});
      add({id: 'close', kind: 'close', at: at + HOUR / 2});
      add({id: 'reopen', kind: 'reopen', at: at + 2 * HOUR});
    }}),
    make('reopen-expiry', start, r.driverDuration + 2 * HOUR, {gap: [start + HOUR, start + r.driverDuration + HOUR], extra: ({add, cmd, at}) => {
      const first = collect(cmd, at + HOUR, 'before-close-collect');
      add({id: 'close', kind: 'close', at: at + HOUR});
      add({id: 'reopen', kind: 'reopen', at: at + r.driverDuration + HOUR});
      add({...first, id: 'reconnect-collect-replay', at: at + r.driverDuration + HOUR, guard: 'replay'});
    }}),
    make('wallet-refusal', start, 2 * HOUR, {extra: ({add, cmd, at}) => {
      add({id: 'wallet-fill', kind: 'wallet-fill', at});
      // Both branches have the same committed cursor before the refusing tx;
      // that tx must still roll back the last millisecond of attempted work.
      add({id: 'before-refusal', kind: 'observe', at: at + HOUR - 1});
      const request = collect(cmd, at + HOUR, 'full-wallet-refusal'); request.guard = 'rollback';
      add({...request, id: 'full-wallet-retry'});
      add({id: 'wallet-room', kind: 'wallet-room', at: at + HOUR});
      add({...request, id: 'collection-recovery', guard: undefined});
      add({...request, id: 'collection-recovery-replay', guard: 'replay'});
    }}),
  ];
}
function schedule(spec, variant) {
  return [...spec.events, ...(variant === 'split' ? spec.observations : [])].sort((a, b) => a.at - b.at);
}
function daysFor(spec) {
  const result = [];
  for (let t = Date.parse(vnDay(spec.start) + 'T00:00:00+07:00'); t <= spec.end; t += DAY) result.push(vnDay(t));
  return result;
}
const holdings = fleet => ({shopLevel: 1, shops: [], fleet: fleet.vehicles.map(v => ({kind: v.kind, active: v.slot !== null, npcDriver: v.driverUntil !== null}))});
function normalized(fleet, wallet, pendingCredit, till, earnedInput, at, tables, spec) {
  const earnedByDay = Object.fromEntries(daysFor(spec).map(day => [day, earnedInput[day] ?? 0]));
  const cap = passiveCap(tables, holdings(fleet), vnDay(at));
  return {wallet, pendingCredit, till: {...till, total: till.shop + till.fleet}, earnedByDay,
    earned: earnedByDay[vnDay(at)] ?? 0, earnedDay: vnDay(at), fleetDay: fleet.earnedDay,
    accruedAt: fleet.accruedAt, remainder: fleet.remainder, cap,
    room: Math.max(0, Math.min(cap - (earnedByDay[vnDay(at)] ?? 0), cap - till.shop - till.fleet)),
    licensedAt: fleet.licensedAt, level: fleet.level, nextVehicleId: fleet.nextVehicleId,
    revision: fleet.revision, freeRepairDay: fleet.freeRepairDay ?? null,
    vehicles: fleet.vehicles.map(v => ({...v, odometerM: v.odometerM ?? 0, wearCarry: v.wearCarry ?? 0, usedAt: v.usedAt ?? null}))};
}

// Independent G11 budget model. Rate arithmetic belongs exclusively to accrueFleet.
function oracleRun(spec, variant, tables) {
  let s = {fleet: clone(initialFleet(spec.start)), wallet: spec.rules.openingWallet,
    till: {shop: 0, fleet: 0}, earned: {}, receipts: {}, collections: {}, closed: false};
  const checkpoints = [], intervals = [];
  function advance(end) {
    while (s.fleet.accruedAt < end) {
      const from = s.fleet.accruedAt, day = vnDay(from);
      const expiries = s.fleet.vehicles.filter(v => v.driverUntil !== null && v.driverUntil > from).map(v => v.driverUntil);
      const until = Math.min(end, nextMidnight(from), ...expiries);
      const cap = passiveCap(tables, holdings(s.fleet), day);
      const next = accrueFleet({...s.fleet, till: 0, earnedPassive: 0, earnedDay: day}, tables, until);
      const requested = next.till, earned = s.earned[day] ?? 0;
      const room = Math.max(0, Math.min(cap - earned, cap - s.till.shop - s.till.fleet));
      const applied = Math.min(requested, room);
      s.till.fleet += applied; s.earned[day] = earned + applied;
      intervals.push({from, to: until, day, cap, room, requested, applied,
        remainderBefore: s.fleet.remainder, remainderAfter: next.remainder,
        driverUntil: s.fleet.vehicles.map(v => ({id: v.id, driverUntil: v.driverUntil}))});
      s.fleet = {...next, till: 0, earnedPassive: 0};
    }
    s.fleet = {...accrueFleet({...s.fleet, till: 0, earnedPassive: 0}, tables, end), till: 0, earnedPassive: 0};
  }
  for (const event of schedule(spec, variant)) {
    const before = clone(s); let outcome = {ok: true}, replay = false;
    if (event.kind === 'command' && s.receipts[event.body.requestId]) {
      outcome = clone(s.receipts[event.body.requestId]); replay = true;
    } else if (['observe', 'command', 'reopen'].includes(event.kind)) {
      advance(event.at);
      if (event.kind === 'reopen') s.closed = false;
      if (event.kind === 'command') {
        const transition = applyFleet(s.fleet, event.body, {tables, now: event.at, transportLevel: spec.rules.rank});
        requireThat(transition.ok, 'oracle_command_' + transition.code);
        const amount = event.body.action === 'collect' ? s.till.fleet : transition.amount;
        if (amount > 0 && s.wallet + amount > tables.economy.walletCap) {
          s = before; outcome = {ok: false, code: 'wallet_full', status: 409};
        } else {
          s.wallet += amount; s.fleet = clone(transition.state);
          if (event.body.action === 'collect') { s.till.fleet = 0; s.collections[event.body.requestId] = amount; }
          outcome = {ok: true, action: event.body.action, requestId: event.body.requestId, vehicleId: transition.vehicleId, amount};
          s.receipts[event.body.requestId] = clone(outcome);
        }
      }
    } else if (event.kind === 'shop-credit') {
      const day = vnDay(event.at), cap = passiveCap(tables, holdings(s.fleet), day);
      const requested = Math.max(0, Math.floor(cap * event.fraction) - event.subtract);
      const applied = Math.min(requested, Math.max(0, Math.min(cap - (s.earned[day] ?? 0), cap - s.till.shop - s.till.fleet)));
      s.till.shop += applied; s.earned[day] = (s.earned[day] ?? 0) + applied;
      outcome = {ok: true, requested, applied};
    } else if (event.kind === 'shop-collect') {
      const amount = s.till.shop; s.wallet += amount; s.till.shop = 0; outcome = {ok: true, amount};
    } else if (event.kind === 'wallet-fill') {
      outcome = {ok: true, amount: tables.economy.walletCap - s.wallet}; s.wallet = tables.economy.walletCap;
    } else if (event.kind === 'wallet-room') {
      const amount = Math.min(tables.economy.ledger.defaultDebit, tables.shops.passiveTotal);
      s.wallet -= amount; outcome = {ok: true, amount: -amount};
    } else if (event.kind === 'close') { s.closed = true; }
    checkpoints.push({id: event.id, at: event.at, extra: event.extra === true, clock: clock(event.at), replay,
      outcome, state: normalized(s.fleet, s.wallet, 0, s.till, s.earned, event.at, tables, spec)});
  }
  return {checkpoints, intervals};
}

function soloFromRaw(raw, at, tables, spec) {
  const data = JSON.parse(raw.serialized).data;
  const fleet = data['fleet.state'] ?? initialFleet(spec.start);
  const p = data['v2.passive'] ?? {till: {shop: 0, fleet: 0}, earned: {}, credits: {}, collections: {}};
  const wallet = data['v2.wallet'];
  const credits = Object.entries(p.credits).map(([key, row]) => creditIdentity({key, ...row}, 'solo')).sort((a, b) => a.key.localeCompare(b.key));
  const collections = Object.entries(p.collections).map(([key, row]) => ({key, ...row})).sort((a, b) => a.key.localeCompare(b.key));
  const ledger = Object.values(wallet.receipts);
  return {state: normalized(fleet, wallet.balance, wallet.pendingCredit, p.till, p.earned, at, tables, spec),
    credits, collections, ledger, sums: {applied: sum(credits.map(r => r.applied)),
      collected: sum(collections.map(r => r.amount)),
      walletDelta: sum(ledger.map(r => r.direction === 'debit' ? -r.amount : r.amount))}};
}
const millis = value => value == null ? null : new Date(value).getTime();
function creditIdentity(row, authority) {
  if (row.bucket !== 'fleet') return {...row, from: null, to: null, revision: null};
  const match = (authority === 'solo' ? /^fleet_passive:(\d+):(\d+)$/ : /^i1_fleet:([0-9a-f-]+):(\d+):(\d+):(\d+)$/).exec(row.key);
  return {...row, from: match ? Number(match[authority === 'solo' ? 1 : 2]) : null,
    to: match ? Number(match[authority === 'solo' ? 2 : 3]) : null,
    revision: match && authority === 'online' ? Number(match[4]) : null};
}
function onlineFromRaw(raw, at, tables, spec) {
  const main = raw.fleet[0], marker = raw.fleetReceipts.find(r => r.request_id === 'i1_accrual_cursor')?.result;
  const fleet = main ? {licensedAt: millis(main.licensed_at), level: main.level, nextVehicleId: main.next_vehicle_id,
    revision: Number(main.revision), freeRepairDay: main.free_repair_day,
    accruedAt: marker?.accruedAt ?? at, remainder: marker?.remainder ?? 0, earnedDay: marker?.earnedDay ?? vnDay(at),
    vehicles: raw.vehicles.map(v => ({id: v.vehicle_id, kind: v.kind, slot: v.slot, tier: v.tier,
      condition: v.condition, fuel: Number(v.fuel), driverUntil: millis(v.driver_until),
      odometerM: Number(v.odometer_m), wearCarry: Number(v.wear_carry), usedAt: millis(v.used_at)}))} : initialFleet(spec.start);
  const till = {shop: 0, fleet: 0}; for (const row of raw.till) till[row.bucket] = row.amount;
  const earned = Object.fromEntries(raw.days.map(r => [r.vn_day, r.earned]));
  const credits = raw.credits.filter(r => r.source !== 'v2_till').map(r => creditIdentity({key: r.key, accountId: r.account_id,
    vnDay: r.vn_day, bucket: r.bucket, source: r.source, requested: r.requested, applied: r.applied, accrual: r.accrual}, 'online')).sort((a, b) => a.key.localeCompare(b.key));
  const collections = raw.credits.filter(r => r.source === 'v2_till').map(r => ({key: r.key, ...r.accrual, vnDay: r.vn_day})).sort((a, b) => a.key.localeCompare(b.key));
  const wallet = raw.wallet.at(-1)?.balance ?? 0;
  return {state: normalized(fleet, wallet, 0, till, earned, at, tables, spec), credits, collections,
    ledger: raw.wallet, sums: raw.sums};
}

async function loadAuthorities() {
  const modules = await Promise.all([
    import('../../js/v2/solo/store.js'), import('../../js/v2/solo/wallet.js'),
    import('../../js/v2/solo/passive.js'), import('../../js/v2/solo/fleet.js'),
    import('../../server/src/db/db.js'), import('../../server/src/db/migrate.js'),
    import('../../server/src/game/fleet.js'), import('../../server/src/game/v2/integration/economy.js'),
    import('../../server/src/app.js'), import('../../server/src/game/quest3_store.js'),
  ]);
  return Object.assign({}, ...modules.map((m, i) => i === 8 ? {appServices: m.createServices} : m));
}
function soloFixture(api, tables, spec, now) {
  const storageData = new Map(); let writes = 0;
  const storage = {getItem: key => storageData.get(key) ?? null, setItem: (key, value) => { storageData.set(key, value); writes++; }};
  const store = api.createLocalSoloStore({storage});
  store.set('v2.wallet', {v: 1, balance: spec.rules.openingWallet, pendingCredit: 0, receipts: {}, order: []});
  const wallet = api.createSoloWallet({store, tables, now});
  let passive, fleet;
  function open() {
    // Exactly the checked I1 port. Fleet receives the G20 wallet itself.
    const checkedWallet = {balance: wallet.balance, credit(amount, key) {
      const result = wallet.credit(key, amount, 'till_collect');
      if (result?.then || result?.ok !== true) throw Error(result?.code ?? 'solo_credit_failed');
      return result;
    }};
    passive = api.createSoloPassive({store, tables, now, wallet: checkedWallet});
    fleet = api.createSoloFleet({store, wallet, tables, now, passive, transportLevel: () => spec.rules.rank});
  }
  open();
  return {store, wallet, get passive() { return passive; }, get fleet() { return fleet; }, open,
    capture: () => ({serialized: storage.getItem(store.status().key), writes}), close() { fleet = null; passive = null; }};
}
async function onlineFixture(api, tables, spec, now, dir) {
  let db, fleet, passive, account;
  async function open(first = false) {
    db = await api.createDb({driver: 'pglite', pgliteDir: dir});
    if (first) await api.migrate(db);
    const app = {...api.appServices(), db, nowMs: now};
    const ports = api.createI1EconomyPorts(app); await ports.link(); passive = ports.passive;
    if (first) {
      account = (await db.one("INSERT INTO accounts(age_band) VALUES('18+') RETURNING id")).id;
      await db.query(`INSERT INTO wallet_ledger(account_id,idempotency_key,source,amount,balance,balance_version,created_at)
        VALUES($1,$2,'nx162_fixture',$3,$3,1,$4)`, [account, `nx162:seed:${account}`, spec.rules.openingWallet, new Date(now())]);
      await db.query('INSERT INTO job_levels(account_id,job_id,xp,level) VALUES($1,$2,0,$3)', [account, spec.rules.job, spec.rules.rank]);
    }
    fleet = api.createFleet({db, tables, passive, now});
  }
  try { await open(true); } catch (error) { await db?.close(); throw error; }
  async function capture() {
    const rows = {};
    for (const [key, table, order] of [
      ['fleet', 'v2_fleet', 'account_id'], ['vehicles', 'v2_fleet_vehicles', 'length(vehicle_id),vehicle_id'],
      ['fleetReceipts', 'v2_fleet_receipts', 'request_id'], ['legacyTill', 'v2_fleet_till', 'account_id'],
      ['days', 'v2_passive_day', 'vn_day'], ['till', 'v2_till', 'bucket'],
      ['credits', 'v2_passive_credit', 'key'], ['wallet', 'wallet_ledger', 'id'],
    ]) rows[key] = (await db.query(`SELECT * FROM ${table} WHERE account_id=$1 ORDER BY ${order}`, [account])).rows;
    rows.sums = await db.one(`SELECT
      COALESCE((SELECT sum(applied) FROM v2_passive_credit WHERE account_id=$1 AND source<>'v2_till'),0)::int AS applied,
      COALESCE((SELECT sum((accrual->>'amount')::int) FROM v2_passive_credit WHERE account_id=$1 AND source='v2_till'),0)::int AS collected,
      COALESCE((SELECT sum(amount) FROM wallet_ledger WHERE account_id=$1 AND source<>'nx162_fixture'),0)::bigint AS "walletDelta"`, [account]);
    return json(rows);
  }
  return {get db() { return db; }, get fleet() { return fleet; }, get passive() { return passive; }, get account() { return account; },
    capture, open: () => open(false), close: async () => { if (db) { await db.close(); db = null; } }};
}
function outcomeOf(result) {
  if (result?.ok === false) return {ok: false, code: result.code, status: result.status ?? 409};
  return Object.fromEntries(['ok', 'action', 'requestId', 'vehicleId', 'amount'].filter(k => result?.[k] !== undefined).map(k => [k, result[k]]));
}
async function measuredRun(api, authority, variant, tables, spec, dir, deadline, retainCheckpoint) {
  let at = spec.start; const now = () => at;
  const f = authority === 'solo' ? soloFixture(api, tables, spec, now) : await onlineFixture(api, tables, spec, now, dir);
  const checkpoints = [], receiptIds = new Set(); let closedRaw = null, closed = false;
  const decode = raw => authority === 'solo' ? soloFromRaw(raw, at, tables, spec) : onlineFromRaw(raw, at, tables, spec);
  try {
    for (const event of schedule(spec, variant)) {
      requireThat(performance.now() < deadline, 'audit_deadline'); at = event.at;
      const before = closed ? closedRaw : await f.capture(); let outcome = {ok: true}, replay = false, guard = null;
      try {
        if (event.kind === 'command') {
          replay = receiptIds.has(event.body.requestId);
          const result = authority === 'solo' ? f.fleet.transact(event.body) : await f.fleet.transact(f.account, event.body);
          outcome = outcomeOf(result); if (outcome.ok) receiptIds.add(event.body.requestId);
        } else if (event.kind === 'observe') {
          const result = authority === 'solo' ? f.fleet.state() : await f.fleet.state(f.account);
          if (result?.ok === false) outcome = outcomeOf(result);
        } else if (event.kind === 'close') {
          closedRaw = before; await f.close(); closed = true;
        } else if (event.kind === 'reopen') {
          await f.open(); closed = false;
          const reopenedRaw = await f.capture();
          guard = {kind: 'reopen-storage', before: closedRaw, after: reopenedRaw,
            beforeSha256: sha(canonical(closedRaw)), afterSha256: sha(canonical(reopenedRaw))};
          authority === 'solo' ? f.fleet.state() : await f.fleet.state(f.account);
        } else if (event.kind === 'shop-credit') {
          // A controlled, real G11 shop bucket credit shares the fleet's actual
          // registered capacity. It is never a fabricated fleet receipt.
          const cap = decode(before).state.cap;
          const amount = Math.max(0, Math.floor(cap * event.fraction) - event.subtract);
          const args = {bucket: 'shop', source: 'nx162_shop_fixture', amount, key: `nx162:shop:${spec.id}`, vnDay: vnDay(at)};
          const result = authority === 'solo' ? f.passive.credit(args) : await f.db.tx(q => f.passive.credit(q, {...args, accountId: f.account}));
          outcome = {ok: true, requested: amount, applied: result.applied};
        } else if (event.kind === 'shop-collect') {
          const args = {bucket: 'shop', requestId: 'nx162_shop_collect'};
          const result = authority === 'solo' ? f.passive.collect(args) : await f.db.tx(q => f.passive.collect(q, {...args, accountId: f.account}));
          outcome = {ok: true, amount: result.amount};
        } else if (['wallet-fill', 'wallet-room'].includes(event.kind)) {
          const balance = decode(before).state.wallet;
          const delta = event.kind === 'wallet-fill' ? tables.economy.walletCap - balance : -Math.min(tables.economy.ledger.defaultDebit, tables.shops.passiveTotal);
          let remaining = Math.abs(delta), serial = 0;
          while (remaining) {
            const amount = Math.min(remaining, delta > 0 ? tables.economy.ledger.defaultCredit : tables.economy.ledger.defaultDebit);
            const key = `nx162:wallet:${event.id}:${serial++}`;
            if (authority === 'solo') {
              const result = delta > 0 ? f.wallet.credit(key, amount, 'nx162_wallet') : f.wallet.debit(key, amount, 'nx162_wallet');
              requireThat(result.ok, 'wallet_fixture_' + result.code);
            } else await f.db.tx(q => api.ledger(q, f.account, key, 'nx162_wallet', delta > 0 ? amount : -amount));
            remaining -= amount;
          }
          outcome = {ok: true, amount: delta};
        }
      } catch (error) {
        outcome = {ok: false, code: error.message, status: error.status ?? 409};
      }
      const raw = closed ? closedRaw : await f.capture();
      if (event.guard || outcome.ok === false || replay) guard = {kind: event.guard ?? (replay ? 'replay' : 'rollback'),
        before, beforeSha256: sha(canonical(before)), afterSha256: sha(canonical(raw))};
      const checkpoint = {id: event.id, at, clock: clock(at), extra: event.extra === true, replay,
        outcome, ...decode(raw), raw, ...(guard ? {guard} : {})};
      checkpoints.push(checkpoint); retainCheckpoint(checkpoint);
    }
    return {status: 'MEASURED', authority, variant, checkpoints};
  } finally { await f.close(); }
}

function differences(left, right, prefix = '') {
  if (equal(left, right)) return [];
  if (left && right && typeof left === 'object' && typeof right === 'object' && !Array.isArray(left) && !Array.isArray(right)) {
    return [...new Set([...Object.keys(left), ...Object.keys(right)])].sort().flatMap(key => differences(left[key], right[key], prefix ? `${prefix}.${key}` : key));
  }
  return [{path: prefix, left: left ?? null, right: right ?? null}];
}
function evaluate(trace, tables, specs) {
  const comparisons = [], mismatches = [];
  function compare(axis, scenario, checkpoint, leftName, rightName, left, right, code = 'state_mismatch') {
    const diffs = differences(left, right);
    comparisons.push({axis, scenario, checkpoint, left: leftName, right: rightName, match: diffs.length === 0, differences: diffs.length});
    for (const diff of diffs) mismatches.push({axis, scenario, checkpoint, code, left: leftName, right: rightName,
      path: diff.path, actual: diff.left, expected: diff.right});
  }
  for (const spec of specs) {
    const scenario = trace.scenarios.find(s => s.id === spec.id);
    if (scenario.status !== 'MEASURED') {
      mismatches.push({axis: 'C', scenario: spec.id, code: 'UNMEASURED', reason: scenario.error ?? 'authority_unavailable'}); continue;
    }
    for (const variant of VARIANTS) {
      const oracle = oracleRun(spec, variant, tables);
      compare('C', spec.id, 'boundary-coverage', 'recorded-oracle', 'recomputed-oracle', scenario.oracle[variant], oracle, 'oracle_evidence');
      for (const authority of AUTHORITIES) {
        const run = scenario.runs[authority][variant];
        for (const expected of oracle.checkpoints) {
          const cp = run.checkpoints.find(c => c.id === expected.id);
          if (!cp) { mismatches.push({axis: 'C', scenario: spec.id, checkpoint: expected.id, code: 'missing_checkpoint', authority, variant}); continue; }
          const where = `${authority}.${variant}`;
          compare('C', spec.id, cp.id, where, 'oracle', cp.state, expected.state);
          compare('C', spec.id, cp.id, where + '.outcome', 'oracle.outcome', cp.outcome, expected.outcome, 'action_mismatch');
          compare('C', spec.id, cp.id, where + '.replay', 'oracle.replay', cp.replay, expected.replay, 'replay_identity');
          const decoded = authority === 'solo' ? soloFromRaw(cp.raw, cp.at, tables, spec) : onlineFromRaw(cp.raw, cp.at, tables, spec);
          compare('C', spec.id, cp.id, where + '.state', where + '.serialized', cp.state, decoded.state, 'raw_state_mismatch');
          for (const field of ['credits', 'collections', 'ledger', 'sums']) compare('C', spec.id, cp.id,
            where + '.' + field, where + '.raw.' + field, cp[field], decoded[field], 'receipt_evidence');
          const previous = run.checkpoints[run.checkpoints.indexOf(cp) - 1];
          const oldKeys = new Set(previous?.credits.map(r => r.key) ?? []);
          for (const old of previous?.credits ?? []) compare('C', spec.id, cp.id,
            where + '.receipt.' + old.key, where + '.previous-receipt', decoded.credits.find(r => r.key === old.key) ?? null,
            old, 'receipt_immutability');
          const fresh = decoded.credits.filter(r => r.bucket === 'fleet' && !oldKeys.has(r.key)).sort((a, b) => a.from - b.from || a.to - b.to);
          const prior = previous?.state;
          let cursor = prior ? {licensedAt: prior.licensedAt, level: prior.level, nextVehicleId: prior.nextVehicleId,
            revision: prior.revision, freeRepairDay: prior.freeRepairDay, vehicles: prior.vehicles,
            accruedAt: prior.accruedAt, remainder: prior.remainder, earnedDay: prior.fleetDay, till: 0, earnedPassive: 0} : initialFleet(spec.start);
          for (const receipt of fresh) {
            if (!(int(receipt.from) && int(receipt.to) && receipt.from >= cursor.accruedAt && receipt.to > receipt.from)) {
              mismatches.push({axis: 'C', scenario: spec.id, checkpoint: cp.id, code: 'receipt_interval_overlap', authority, variant, key: receipt.key}); continue;
            }
            cursor = accrueFleet({...cursor, till: 0, earnedPassive: 0}, tables, receipt.from);
            const next = accrueFleet({...cursor, till: 0, earnedPassive: 0, earnedDay: vnDay(receipt.from)}, tables, receipt.to);
            compare('C', spec.id, cp.id, where + '.receipt.' + receipt.key, 'pure-request', receipt.requested, next.till, 'requested_credit_mismatch');
            if (authority === 'online') compare('C', spec.id, cp.id, where + '.receipt-revision.' + receipt.key, 'cursor-revision', receipt.revision, cursor.revision, 'receipt_revision');
            cursor = {...next, till: 0, earnedPassive: 0};
          }
          const commandReceipts = authority === 'solo' ? Object.entries(JSON.parse(cp.raw.serialized).data)
            .filter(([key]) => key.startsWith('fleet.receipt.')).map(([key, value]) => ({requestId: key.slice('fleet.receipt.'.length), intent: value.intent, result: outcomeOf(value.result)})) :
            cp.raw.fleetReceipts.filter(r => r.request_id !== 'i1_accrual_cursor').map(r => ({requestId: r.request_id, intent: r.intent, result: outcomeOf(r.result)}));
          const expectedReceipts = new Map();
          for (const point of oracle.checkpoints.slice(0, oracle.checkpoints.indexOf(expected) + 1)) {
            const event = schedule(spec, variant).find(e => e.id === point.id);
            if (event.kind === 'command' && point.outcome.ok) expectedReceipts.set(event.body.requestId,
              {requestId: event.body.requestId, intent: event.body, result: point.outcome});
          }
          compare('C', spec.id, cp.id, where + '.fleet-receipts', 'oracle-command-receipts',
            commandReceipts.sort((a, b) => a.requestId.localeCompare(b.requestId)),
            [...expectedReceipts.values()].sort((a, b) => a.requestId.localeCompare(b.requestId)), 'command_receipt_mismatch');
          // Independently sum committed receipts; never trust an adapter's view.
          const applied = sum(decoded.credits.map(r => r.applied));
          const collected = sum(decoded.collections.map(r => r.amount));
          compare('C', spec.id, cp.id, where + '.credited-minus-collected', where + '.till', applied - collected, cp.state.till.total, 'missing_money_checkpoint');
          const walletDelta = authority === 'solo' ? sum(decoded.ledger.map(r => r.direction === 'debit' ? -r.amount : r.amount)) :
            sum(decoded.ledger.filter(r => r.source !== 'nx162_fixture').map(r => r.amount));
          compare('C', spec.id, cp.id, where + '.wallet-ledger', where + '.wallet', spec.rules.openingWallet + walletDelta, cp.state.wallet, 'wallet_ledger_mismatch');
          for (const day of daysFor(spec)) compare('C', spec.id, cp.id, where + '.credit-day.' + day, where + '.earned-day.' + day,
            sum(decoded.credits.filter(r => r.vnDay === day).map(r => r.applied)), cp.state.earnedByDay[day], 'earned_ledger_mismatch');
          if (authority === 'online') {
            compare('C', spec.id, cp.id, where + '.sql-sums', where + '.rows-sums', cp.raw.sums,
              {applied, collected, walletDelta}, 'sql_sum_mismatch');
            compare('C', spec.id, cp.id, where + '.legacyTill', 'empty-legacy-till', cp.raw.legacyTill, [], 'legacy_till_write');
          }
          if (cp.guard) {
            const beforeHash = sha(canonical(cp.guard.before));
            compare('C', spec.id, cp.id, where + '.guard-before-hash', 'computed', cp.guard.beforeSha256, beforeHash, 'guard_evidence');
            // Reopen checks storage before the intentionally advancing read.
            compare('C', spec.id, cp.id, where + '.guard-after-hash', 'computed', cp.guard.afterSha256,
              sha(canonical(cp.guard.kind === 'reopen-storage' ? cp.guard.after : cp.raw)), 'guard_evidence');
            compare('C', spec.id, cp.id, where + '.before-bytes', where + '.after-bytes', cp.guard.beforeSha256, cp.guard.afterSha256, 'rollback_or_replay_changed');
            if (previous) compare('C', spec.id, cp.id, where + '.guard-before', where + '.previous-committed', cp.guard.before, previous.raw, 'guard_continuity');
          }
          for (const row of decoded.credits) {
            if (row.bucket !== 'fleet') continue;
            if (!(int(row.from) && int(row.to) && row.from < row.to && row.from >= spec.start && row.to <= cp.at && row.vnDay === vnDay(row.from))) mismatches.push({axis: 'C', scenario: spec.id, checkpoint: cp.id,
              code: 'receipt_interval_identity', authority, variant, key: row.key});
          }
        }
      }
      for (const event of schedule(spec, variant)) {
        const solo = scenario.runs.solo[variant].checkpoints.find(c => c.id === event.id);
        const online = scenario.runs.online[variant].checkpoints.find(c => c.id === event.id);
        if (solo && online) compare('B', spec.id, event.id, `solo.${variant}`, `online.${variant}`, {state: solo.state, outcome: solo.outcome}, {state: online.state, outcome: online.outcome});
      }
    }
    for (const authority of AUTHORITIES) for (const event of spec.events) {
      const long = scenario.runs[authority].long.checkpoints.find(c => c.id === event.id);
      const split = scenario.runs[authority].split.checkpoints.find(c => c.id === event.id);
      if (long && split) compare('A', spec.id, event.id, `${authority}.long`, `${authority}.split`, {state: long.state, outcome: long.outcome}, {state: split.state, outcome: split.outcome});
    }
  }
  return {comparisons, mismatches};
}

/** Offline validation: no DB, authority calls, wall-clock accrual or numeric tolerance. */
export function checkFleetBoundaryTrace(trace) {
  const errors = [];
  const bad = (yes, text) => { if (!yes) errors.push(text); };
  try {
    requireThat(trace && typeof trace === 'object' && !Array.isArray(trace), 'trace_object_required');
    bad(trace.version === FLEET_BOUNDARY_PARITY_VERSION, 'version');
    bad(Array.isArray(trace.comparisons) && Array.isArray(trace.mismatches) && Array.isArray(trace.errors) && trace.errors.every(e => typeof e === 'string'), 'verdict_fields');
    bad([0, 1, 2].includes(trace.exitCode), 'exit_code_field');
    requireThat(Array.isArray(trace.identities?.tables), 'tables_required');
    bad(equal(trace.identities.tables.map(r => r.name).sort(), [...TABLE_FILES].sort()), 'table_coverage');
    for (const row of trace.identities.tables) bad(typeof row.text === 'string' && sha(row.text) === row.sha256 && Buffer.byteLength(row.text) === row.bytes, 'table_hash:' + row.name);
    const tables = parseTables(trace.identities.tables), allSpecs = makeScenarios(tables);
    bad(['full', 'subset'].includes(trace.coverage?.mode), 'coverage_mode');
    const ids = trace.coverage?.scenarioIds;
    requireThat(Array.isArray(ids) && ids.length > 0 && ids.length <= 16, 'scenario_ids_required');
    bad(new Set(ids).size === ids.length && ids.every(id => SCENARIO_IDS.includes(id)), 'scenario_ids');
    if (trace.coverage.mode === 'full') bad(equal(ids, SCENARIO_IDS), 'required_full_scenario_coverage');
    requireThat(Array.isArray(trace.scenarios), 'scenarios_required');
    bad(equal(trace.scenarios.map(s => s.id), ids), 'scenario_coverage_or_duplicate');
    requireThat(Array.isArray(trace.identities.sources), 'source_identities_required');
    bad(trace.identities.sources.length >= SOURCE_FILES.length, 'source_identity_coverage');
    bad(new Set(trace.identities.sources.map(r => r.path)).size === trace.identities.sources.length, 'duplicate_source');
    for (const file of SOURCE_FILES) bad(trace.identities.sources.some(r => r.path === file), 'source_missing:' + file);
    for (const row of trace.identities.sources) bad(typeof row.path === 'string' && !path.isAbsolute(row.path) && !row.path.split('/').includes('..') &&
      /^[a-f0-9]{64}$/.test(row.sha256) && int(row.bytes), 'source_identity');
    bad(equal(trace.identities.sources, sourceIdentities()), 'production_source_drift');
    bad(equal(trace.identities.tables, tableBundle()), 'production_table_drift');
    bad(equal(trace.identities.tool, toolIdentity()), 'audit_tool_source_drift');
    const specs = ids.map(id => allSpecs.find(s => s.id === id));
    for (const spec of specs) {
      const scenario = trace.scenarios.find(s => s.id === spec.id);
      requireThat(scenario, 'missing_scenario:' + spec.id);
      bad(equal(scenario.spec, spec), 'scenario_definition:' + spec.id);
      bad(['MEASURED', 'UNMEASURED'].includes(scenario.status), 'scenario_status:' + spec.id);
      if (scenario.status !== 'MEASURED') continue;
      bad(equal(scenario.oracle?.boundaries, spec.boundaries), 'missing_or_wrong_boundary:' + spec.id);
      for (const authority of AUTHORITIES) for (const variant of VARIANTS) {
        const run = scenario.runs?.[authority]?.[variant];
        requireThat(run && Array.isArray(run.checkpoints), 'authority_required:' + spec.id + ':' + authority + ':' + variant);
        bad(run.status === 'MEASURED' && run.authority === authority && run.variant === variant, 'run_identity');
        const events = schedule(spec, variant), actualIds = run.checkpoints.map(c => c.id);
        bad(new Set(actualIds).size === actualIds.length, 'duplicate_checkpoint:' + spec.id);
        // Missing checkpoints are a measured failure; unexpected or reordered ones are invalid input.
        bad(actualIds.every(id => events.some(e => e.id === id)) && equal(actualIds, events.filter(e => actualIds.includes(e.id)).map(e => e.id)), 'checkpoint_order_or_unknown');
        for (const cp of run.checkpoints) {
          const event = events.find(e => e.id === cp.id);
          bad(cp.at === event.at && equal(cp.clock, clock(cp.at)) && cp.extra === (event.extra === true), 'checkpoint_clock:' + cp.id);
          requireThat(cp.state && typeof cp.state === 'object', 'checkpoint_state');
          for (const field of ['wallet', 'pendingCredit', 'earned', 'accruedAt', 'remainder', 'cap', 'room', 'level', 'revision', 'nextVehicleId']) bad(int(cp.state[field]), 'integer:' + cp.id + ':' + field);
          for (const field of ['shop', 'fleet', 'total']) bad(int(cp.state.till?.[field]), 'integer_till:' + cp.id);
          bad(Array.isArray(cp.state.vehicles) && cp.state.vehicles.every(v => (v.driverUntil === null || int(v.driverUntil)) && typeof v.id === 'string'), 'vehicle_fields');
          bad(new Set(cp.state.vehicles.map(v => v.id)).size === cp.state.vehicles.length, 'duplicate_vehicle');
          bad(cp.state.remainder < DAY, 'remainder_range');
          bad(equal(Object.keys(cp.state.earnedByDay ?? {}).sort(), daysFor(spec).sort()) && Object.values(cp.state.earnedByDay ?? {}).every(int), 'earned_fields');
          bad(typeof cp.replay === 'boolean' && typeof cp.outcome?.ok === 'boolean', 'outcome_fields');
          if (cp.outcome?.amount !== undefined) bad(Number.isSafeInteger(cp.outcome.amount), 'outcome_amount');
          const guardKind = event.guard ?? (cp.replay ? 'replay' : cp.outcome.ok === false ? 'rollback' : event.kind === 'reopen' ? 'reopen-storage' : null);
          bad(guardKind === null ? !cp.guard : cp.guard?.kind === guardKind, 'guard_coverage:' + cp.id);
          if (cp.guard) bad(cp.guard.before && /^[a-f0-9]{64}$/.test(cp.guard.beforeSha256) && /^[a-f0-9]{64}$/.test(cp.guard.afterSha256) &&
            (guardKind !== 'reopen-storage' || cp.guard.after), 'guard_fields:' + cp.id);
          for (const group of ['credits', 'collections', 'ledger']) requireThat(Array.isArray(cp[group]), 'receipt_array:' + group);
          for (const row of cp.credits) bad(typeof row.key === 'string' && int(row.requested) && int(row.applied) && row.applied <= row.requested &&
            /^[a-z0-9_.:-]{1,160}$/.test(row.key) && typeof row.source === 'string' && /^[a-z0-9_.]{1,64}$/.test(row.source) &&
            typeof row.accountId === 'string' && row.accountId.length > 0 &&
            ['shop', 'fleet'].includes(row.bucket) && /^\d{4}-\d{2}-\d{2}$/.test(row.vnDay), 'credit_fields');
          bad(new Set(cp.credits.map(r => r.key)).size === cp.credits.length, 'duplicate_receipt');
          for (const row of cp.collections) bad(typeof row.key === 'string' && /^[a-z0-9_.:-]{1,160}$/.test(row.key) &&
            int(row.amount) && int(row.balance) && ['shop', 'fleet', null].includes(row.bucket) && /^\d{4}-\d{2}-\d{2}$/.test(row.vnDay), 'collection_fields');
          bad(new Set(cp.collections.map(r => r.key)).size === cp.collections.length, 'duplicate_collection');
          for (const row of cp.ledger) bad(Number.isSafeInteger(row.amount) && int(row.balance) &&
            (authority === 'solo' ? typeof row.key === 'string' && typeof row.kind === 'string' &&
              ['debit', 'credit'].includes(row.direction) && int(row.at) : typeof row.idempotency_key === 'string' && typeof row.source === 'string'), 'wallet_receipt_fields');
          requireThat(cp.raw && typeof cp.raw === 'object', 'raw_required');
          if (authority === 'solo') {
            requireThat(typeof cp.raw.serialized === 'string' && int(cp.raw.writes), 'solo_raw');
            const data = JSON.parse(cp.raw.serialized);
            bad(data.v === 1 && data.data && int(data.data['v2.wallet']?.balance) && int(data.data['v2.wallet']?.pendingCredit), 'solo_serialized_wallet');
            const fleet = data.data['fleet.state'];
            if (fleet) bad(int(fleet.accruedAt) && int(fleet.remainder) && fleet.vehicles.every(v => v.driverUntil === null || int(v.driverUntil)), 'solo_serialized_cursor');
            const passive = data.data['v2.passive'];
            if (passive) {
              bad(int(passive.till.shop) && int(passive.till.fleet) && Object.values(passive.earned).every(int), 'solo_serialized_till');
              bad(Object.values(passive.credits).every(r => int(r.applied) && int(r.requested)), 'solo_serialized_credits');
            }
          } else {
            for (const group of ['fleet', 'vehicles', 'fleetReceipts', 'legacyTill', 'days', 'till', 'credits', 'wallet']) requireThat(Array.isArray(cp.raw[group]), 'sql_raw:' + group);
            const date = value => value === null || typeof value === 'string' && int(Date.parse(value));
            bad(cp.raw.vehicles.every(v => date(v.driver_until) && date(v.used_at)), 'sql_vehicle_dates');
            bad(cp.raw.wallet.every(r => Number.isSafeInteger(r.amount) && int(r.balance) && date(r.created_at)), 'sql_wallet_fields');
            bad(cp.raw.credits.every(r => int(r.applied) && int(r.requested) && date(r.created_at)), 'sql_credit_fields');
            bad(cp.raw.days.every(r => int(r.earned)) && cp.raw.till.every(r => int(r.amount)), 'sql_till_fields');
            for (const [group, field] of [['fleetReceipts', 'request_id'], ['credits', 'key'], ['wallet', 'idempotency_key'], ['vehicles', 'vehicle_id'], ['days', 'vn_day'], ['till', 'bucket']]) {
              bad(new Set(cp.raw[group].map(r => r[field])).size === cp.raw[group].length, 'duplicate_sql:' + group);
            }
          }
        }
      }
    }
    if (errors.length) return {valid: false, exitCode: 2, errors, comparisons: [], mismatches: []};
    const result = evaluate(trace, tables, specs);
    return {valid: true, exitCode: trace.errors.length || trace.scenarios.some(s => s.status !== 'MEASURED') ? 2 : result.mismatches.length ? 1 : 0, errors, ...result};
  } catch (error) {
    errors.push(error.message);
    return {valid: false, exitCode: 2, errors, comparisons: [], mismatches: []};
  }
}

function summaryOf(trace) {
  const axes = Object.fromEntries(['A', 'B', 'C'].map(axis => [axis, {verdict: trace.errors.length || trace.scenarios.some(s => s.status !== 'MEASURED') ? 'UNMEASURED' : trace.mismatches.some(m => m.axis === axis) ? 'FAIL' : 'PASS',
    comparisons: trace.comparisons.filter(c => c.axis === axis).length, mismatches: trace.mismatches.filter(m => m.axis === axis).length}]));
  return {version: trace.version, exitCode: trace.exitCode, axes, scenarios: trace.scenarios.map(s => ({id: s.id, status: s.status,
    mismatches: trace.mismatches.filter(m => m.scenario === s.id).length})), errors: trace.errors, injected: trace.injected ?? null};
}
function prepareOutput(out) {
  requireThat(typeof out === 'string' && out.length > 0, 'out_required');
  const resolved = path.resolve(out);
  requireThat(resolved !== path.parse(resolved).root && resolved !== ROOT && !resolved.startsWith(ROOT + path.sep), 'out_must_be_external_owned_directory');
  let existing = resolved;
  while (!fs.existsSync(existing)) existing = path.dirname(existing);
  const real = path.resolve(fs.realpathSync(existing), path.relative(existing, resolved));
  const realRoot = fs.realpathSync(ROOT);
  requireThat(real !== realRoot && !real.startsWith(realRoot + path.sep), 'out_symlink_enters_worktree');
  fs.mkdirSync(resolved, {recursive: true});
  requireThat(fs.readdirSync(resolved).length === 0, 'out_must_be_empty_owned_directory');
  fs.writeFileSync(path.join(resolved, '.fleet-boundary-owner.json'), JSON.stringify({version: FLEET_BOUNDARY_PARITY_VERSION}) + '\n', {flag: 'wx'});
  return resolved;
}
function writeEvidence(out, trace) {
  fs.writeFileSync(path.join(out, 'trace.json'), JSON.stringify(trace, null, 2) + '\n');
  fs.writeFileSync(path.join(out, 'summary.json'), JSON.stringify(summaryOf(trace), null, 2) + '\n');
  const raw = [], commands = [];
  for (const scenario of trace.scenarios) {
    commands.push({scenario: scenario.id, spec: scenario.spec});
    for (const authority of AUTHORITIES) for (const variant of VARIANTS) for (const cp of scenario.runs?.[authority]?.[variant]?.checkpoints ?? []) {
      raw.push(JSON.stringify({scenario: scenario.id, authority, variant, ...cp}));
    }
  }
  fs.writeFileSync(path.join(out, 'raw.jsonl'), raw.join('\n') + '\n');
  fs.writeFileSync(path.join(out, 'commands.json'), JSON.stringify(commands, null, 2) + '\n');
  const artifacts = ['trace.json', 'summary.json', 'raw.jsonl', 'commands.json', 'partial-raw.jsonl', 'progress.json'].filter(file => fs.existsSync(path.join(out, file))).map(file => {
    const bytes = fs.readFileSync(path.join(out, file)); return {file, bytes: bytes.length, sha256: sha(bytes)};
  });
  fs.writeFileSync(path.join(out, 'artifacts.json'), JSON.stringify(artifacts, null, 2) + '\n');
}
function injectDroppedInterval(trace) {
  for (const scenario of trace.scenarios) {
    const checkpoints = scenario.runs?.solo?.long?.checkpoints;
    if (!checkpoints) continue;
    for (let i = checkpoints.length - 1; i >= 0; i--) {
      const cp = checkpoints[i], credit = cp.credits.find(r => r.bucket === 'fleet' && r.applied > 0);
      if (!credit) continue;
      const document = JSON.parse(cp.raw.serialized); delete document.data['v2.passive'].credits[credit.key];
      cp.raw.serialized = JSON.stringify(document); cp.credits = cp.credits.filter(r => r.key !== credit.key);
      trace.injected = {kind: 'drop-credited-interval', scenario: scenario.id, authority: 'solo', variant: 'long', checkpoint: cp.id, key: credit.key, applied: credit.applied};
      return;
    }
  }
  throw Error('negative_control_needs_credited_interval');
}

/** Bounded, sequential audit. A real mismatch is data, never a retry trigger. */
export async function runFleetBoundaryAudit(options = {}) {
  const out = prepareOutput(options.out), duration = options.deadlineMs ?? 600_000;
  requireThat(int(duration) && duration > 0 && duration <= 600_000, 'deadline_range');
  const deadline = performance.now() + duration, bundle = tableBundle(), tables = parseTables(bundle), specs = makeScenarios(tables);
  const ids = options.scenarioIds ?? SCENARIO_IDS;
  requireThat(Array.isArray(ids) && ids.length > 0 && ids.length <= 16 && new Set(ids).size === ids.length && ids.every(id => SCENARIO_IDS.includes(id)), 'invalid_scenario_selection');
  const trace = {version: FLEET_BOUNDARY_PARITY_VERSION, identities: {sources: sourceIdentities(), tables: bundle, tool: toolIdentity()},
    coverage: {mode: options.scenarioIds ? 'subset' : 'full', scenarioIds: ids},
    policy: {clock: 'labelled UTC milliseconds; VN day UTC+07:00', offline: 'fleet policy; no needs freeze',
      normalization: ['synthetic account identity', 'solo raw request keys versus online SHA-256 ledger/collection keys'],
      shopFixture: 'real G11 shop bucket credit using real registered fleet capacity; no fabricated fleet receipts'},
    scenarios: [], comparisons: [], mismatches: [], errors: [], exitCode: 2};
  let api;
  try { api = await loadAuthorities(); } catch (error) { trace.errors.push('authority_load:' + error.message); }
  for (const id of ids) {
    const spec = specs.find(s => s.id === id), scenario = {id, spec, status: 'UNMEASURED',
      oracle: {boundaries: spec.boundaries, long: oracleRun(spec, 'long', tables), split: oracleRun(spec, 'split', tables)}, runs: {solo: {}, online: {}}};
    trace.scenarios.push(scenario);
    const dir = path.join(out, '.db-' + id);
    try {
      requireThat(api, 'authority_unavailable'); requireThat(performance.now() < deadline, 'audit_deadline');
      for (const authority of AUTHORITIES) for (const variant of VARIANTS) {
        scenario.runs[authority][variant] = await measuredRun(api, authority, variant, tables, spec, dir, deadline,
          checkpoint => fs.appendFileSync(path.join(out, 'partial-raw.jsonl'), JSON.stringify({scenario: id, authority, variant, ...checkpoint}) + '\n'));
        // Exactly one migrated PGlite at a time, and no DB is retained as evidence.
        if (authority === 'online') fs.rmSync(dir, {recursive: true, force: true});
      }
      scenario.status = 'MEASURED';
    } catch (error) { scenario.error = error.message; }
    finally { fs.rmSync(dir, {recursive: true, force: true}); }
    // Retain completed cases even if a later authority/deadline fails.
    fs.writeFileSync(path.join(out, 'progress.json'), JSON.stringify({completed: trace.scenarios.map(s => ({id: s.id, status: s.status, error: s.error ?? null}))}, null, 2) + '\n');
  }
  if (options.injectDropInterval) injectDroppedInterval(trace);
  const checked = checkFleetBoundaryTrace(trace);
  trace.comparisons = checked.comparisons; trace.mismatches = checked.mismatches;
  trace.errors.push(...checked.errors); trace.exitCode = trace.errors.length ? 2 : checked.exitCode;
  writeEvidence(out, trace);
  return {exitCode: trace.exitCode, trace, summary: summaryOf(trace), out};
}

async function main(argv) {
  let out, check, injectDropInterval = false;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--out') { out = argv[++i]; requireThat(out && !out.startsWith('--'), 'out_value_required'); }
    else if (argv[i] === '--check') { check = argv[++i]; requireThat(check && !check.startsWith('--'), 'check_value_required'); }
    else if (argv[i] === '--inject-drop-interval') injectDropInterval = true;
    else throw Error('unknown_argument:' + argv[i]);
  }
  requireThat(Boolean(out) !== Boolean(check) && !(check && injectDropInterval), 'usage: --out <owned-dir> [--inject-drop-interval] | --check <trace.json>');
  if (check) {
    const result = checkFleetBoundaryTrace(JSON.parse(fs.readFileSync(path.resolve(check), 'utf8')));
    console.log(JSON.stringify({version: FLEET_BOUNDARY_PARITY_VERSION, ...result})); return result.exitCode;
  }
  const watchdog = setTimeout(() => { console.error('fleet_boundary_cli_deadline'); process.exit(2); }, 600_000);
  try {
    const result = await runFleetBoundaryAudit({out, injectDropInterval, deadlineMs: 590_000});
    console.log(JSON.stringify(result.summary, null, 2)); return result.exitCode;
  } finally { clearTimeout(watchdog); }
}
if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  main(process.argv.slice(2)).then(code => { process.exitCode = code; }, error => { console.error(error.message); process.exitCode = 2; });
}
