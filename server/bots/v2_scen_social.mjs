// Explicit local QA runner. Importing this module opens no file, timer or server.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {execFile, execFileSync} from 'node:child_process';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const sha = bytes => createHash('sha256').update(bytes).digest('hex');
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const check = (ok, code) => { if (!ok) throw Error('nx111_' + code); };
const canonical = value => JSON.stringify(sort(value));
function sort(value) {
  return Array.isArray(value) ? value.map(sort) : value && typeof value === 'object'
    ? Object.fromEntries(Object.keys(value).sort().map(key => [key, sort(value[key])])) : value;
}
const git = (...args) => execFileSync('git', ['-C', ROOT, ...args], {timeout: 60000, maxBuffer: 24000000});

async function sourceDigest() {
  const hash = createHash('sha256');
  const files = git('ls-files', '-z', '--', 'server/src', 'js/shared', 'content').toString().split('\0').filter(Boolean).sort();
  // Use tracked blob bytes, including Git's canonical line endings.
  for (const file of files) {
    const bytes = git('show', 'HEAD:' + file);
    hash.update(file + '\0' + bytes.length + '\0').update(bytes);
  }
  return hash.digest('hex');
}
function configDigest(publicView) {
  const clean = (value, key = '') => {
    if (/secret|token|password|credential|private|(?:^|_)port$/i.test(key)) return undefined;
    if (Array.isArray(value)) return value.map(item => clean(item));
    if (value && typeof value === 'object') return Object.fromEntries(Object.keys(value).sort()
      .map(k => [k, clean(value[k], k)]).filter(([, v]) => v !== undefined));
    if (/dir|path|url/i.test(key) && typeof value === 'string' && value && value !== 'memory') return '[ephemeral]';
    return value;
  };
  return sha(canonical(clean(publicView)));
}
function optionsOf(input) {
  check(input && Number.isSafeInteger(input.seed) && input.seed >= 0 && input.seed <= 0xffffffff, 'seed');
  check(typeof input.runId === 'string' && /^[A-Za-z0-9][A-Za-z0-9_.-]{0,63}$/.test(input.runId), 'run_id');
  check(typeof input.out === 'string' && input.out.length > 0, 'out');
  return {...input, out: path.resolve(input.out)};
}
export function parseSocialArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    check(['--seed', '--run-id', '--out'].includes(key) && !Object.hasOwn(args, key), 'argument');
    check(argv[i + 1] && !argv[i + 1].startsWith('--'), 'argument_value');
    args[key] = argv[++i];
  }
  check(/^\d+$/.test(args['--seed'] ?? ''), 'seed');
  return optionsOf({seed: Number(args['--seed']), runId: args['--run-id'], out: args['--out']});
}

async function dependencies() {
  const [client, core, main, integration, capture, config, econ, clock, port, ship, settlement, crane, truck, rank, store] = await Promise.all([
    import('../test/helpers/client.mjs'), import('../test/core_util.mjs'), import('../src/main.js'),
    import('../src/game/v2/integration/server.js'), import('./v2_scenarios.mjs'), import('../src/config.js'),
    import('../../js/shared/v2/econ.js'), import('../../js/shared/v2/clock.js'),
    import('../../js/shared/v2/jobs/port/common.js'), import('../../js/shared/v2/jobs/port/ship_shift.js'),
    import('../../js/shared/v2/jobs/port/ship_settle.js'), import('../../js/shared/v2/jobs/port/crane_physics.js'),
    import('../../js/shared/v2/jobs/port/truck_physics.js'), import('../../js/shared/v2/jobs/rank.js'),
    import('../src/game/quest3_store.js'),
  ]);
  const protocol = await import('../../js/shared/protocol.js');
  const codec = await import('../../js/shared/codec.js');
  return {...client, ...core, ...main, ...integration, ...capture, ...config, ...econ, ...clock,
    ...port, ...ship, ...settlement, ...crane, ...truck, ...rank, ...store, ...protocol, ...codec};
}

async function makeHost(d, options, identity, label, clock = null) {
  let capture, retainedFailure, closed, errors = 0;
  const actors = [], clients = new Set(), timers = new Set(), heartbeats = new Set(), key = randomBytes(32);
  const pseudonym = value => 'a_' + createHmac('sha256', key).update(String(value)).digest('hex').slice(0, 24);
  const log = {isLevel: () => false, child() { return this; }, info() {}, debug() {}, warn() {},
    error() { errors++; }, fatal() { errors++; }};
  const lifetime = {register(app) {
    if (clock) app.nowMs = () => clock.at;
    app.onStop(async () => {
      if (!capture) return;
      try { closed = await capture.close({serverErrors: errors, aborted: !!retainedFailure}); }
      catch (error) { retainedFailure ??= error; throw error; }
    });
  }};
  const config = {...d.testConfig({INVITE_REQUIRED: 'false', TRANSPORT: 'ws'}), v2: {enabled: true}};
  const server = await d.bootTestServer({}, {config, log, features: [['nx111_capture_lifetime', lifetime], ...d.FEATURES]});
  const app = server.app, db = app.db;
  await d.whenI1Ready(app);
  for (const feature of d.I1_FEATURES) for (const name of feature.provides) check(app.has(name), 'provide_' + name);
  const run = {...identity, runId: label==='main'?options.runId:options.runId.slice(0,51)+'.'+sha(options.runId+label).slice(0,12), seed: options.seed,
    configHash: configDigest(d.publicConfig(config))};
  const capturePath = label === 'main' ? options.out : options.out + '.' + label + '.jsonl';
  let request = 0;
  const money = async ids => {
    const wallet = (await db.query(`SELECT account_id, count(*)::int n, COALESCE(sum(amount),0)::bigint amount,
      COALESCE(sum(GREATEST(amount,0)),0)::bigint gross, COALESCE(sum(GREATEST(-amount,0)),0)::bigint cost
      FROM wallet_ledger WHERE account_id=ANY($1::uuid[]) GROUP BY account_id ORDER BY account_id`, [ids])).rows;
    const passive = (await db.query(`SELECT account_id,bucket,count(*)::int n,COALESCE(sum(applied),0)::bigint amount
      FROM v2_passive_credit WHERE account_id=ANY($1::uuid[]) GROUP BY account_id,bucket ORDER BY account_id,bucket`, [ids])).rows;
    return canonical({wallet, passive}); // Internal equality only; raw identifiers never leave RAM.
  };
  async function refresh(actor) {
    const response=await fetch(server.game+'/v1/auth/refresh',{method:'POST',signal:AbortSignal.timeout(10000),
      headers:{'content-type':'application/json'},body:JSON.stringify({refreshToken:actor.auth.refreshToken})});
    const value=await response.json();
    if(capture)await capture.recordAction(actor.id,{action:'auth_refresh',status:response.status,
      refusal:response.ok?null:value.error,expectedRefusal:false});
    check(response.ok&&typeof value.accessToken==='string'&&typeof value.refreshToken==='string','auth_refresh');
    actor.auth={...actor.auth,accessToken:value.accessToken,refreshToken:value.refreshToken};
    actor.authAt=performance.now();
  }
  async function http(actor, route, body, expected = null) {
    if(performance.now()-actor.authAt>=10*60000)await refresh(actor);
    const response = await fetch(server.game + route, {method: body === undefined ? 'GET' : 'POST',
      signal: AbortSignal.timeout(10000), headers: {authorization: 'Bearer ' + actor.auth.accessToken,
        ...(body === undefined ? {} : {'content-type': 'application/json'})},
      ...(body === undefined ? {} : {body: JSON.stringify(body)})});
    const value = await response.json();
    if (capture) await capture.recordAction(actor.id, {action: (typeof body?.action==='string'?body.action:null) ?? body?.kind ?? route.split('/').at(-1).split('?')[0],
      service: body?.kind === 'fleet_rental' || body?.kind === 'eat' || body?.kind === 'ride' ? body.kind : undefined,
      status: response.status, refusal: response.ok ? null : value.error,
      expectedRefusal: expected !== null, replay: value.replay, valid: value.valid});
    check(expected ? response.status >= 400 && value.error === expected : response.ok,
      'http_' + (body?.action ?? body?.kind ?? 'get') + '_' + (value.error ?? response.status));
    return value;
  }
  const reqId = () => 'nx111_' + (++request).toString().padStart(8, '0');
  async function account(cohort, {sharedDevice = null, position = null, funds = 1000000} = {}) {
    const deviceId = sharedDevice ?? 'nx111_' + randomBytes(12).toString('hex');
    const auth = await d.guest(server, 'Khach', {deviceId});
    const actor = {id: auth.account.id, auth, authAt:performance.now(), cohort, deviceId, player: null, wire: null, lastState: -Infinity};
    actors.push(actor);
    await db.query('UPDATE accounts SET created_at=$2 WHERE id=$1', [actor.id, new Date(Date.now() - 7 * 86400000)]);
    if (position) await db.query('UPDATE characters SET pos_x=$2,pos_z=$3 WHERE account_id=$1', [actor.id, position.x, position.z]);
    await db.tx(q => d.ledger(q, actor.id, 'nx111_seed:' + actor.id, 'fixture', funds));
    return actor;
  }
  async function connect(actor) {
    if (actor.player) return;
    actor.player = await d.connectPlayer(server, 'Khach', {auth: actor.auth});
    clients.add(actor.player.c);
    actor.corrections=0;actor.decodeErrors=0;
    actor.player.c.ws.on('message',bytes=>{
      const message=d.decodeS2C(bytes);
      if(message.op===d.S2C.CORRECT)actor.corrections++;
      if(message.err)actor.decodeErrors++;
    });
    actor.wire = {...actor.player.welcome.spawn, state: 0};
    await action(actor, d.ACTION.CAPS, 0, d.CAPS.SOCIAL1 | d.CAPS.RIDE | d.CAPS.V2);
    await state(actor);
  }
  async function action(actor, type, target = 0, arg = 0) {
    const id = ++request;
    actor.player.c.action(id, type, target, arg);
    const result = await actor.player.c.wait(m => m.op === d.S2C.EVENT && m.type === d.EVENT.ACTION_RESULT && m.args[0] === id, 5000);
    check(result.args[1] === d.ACTION_RESULT.OK, 'ws_action_' + type + '_' + result.args[1]);
    return result;
  }
  async function state(actor, next = {}) {
    const previous=actor.stateTail??Promise.resolve();
    actor.stateTail=previous.then(async()=>{
      await sleep(Math.max(0, 50 - (performance.now() - actor.lastState)));
      actor.wire = {...actor.wire, ...next};
      actor.lastState = performance.now();
      actor.player.c.state({...actor.wire, clientMs: d.clk() & 0xffff});
    });
    return actor.stateTail;
  }
  function heartbeat(list) {
    let busy = false, count = 0;
    const timer = setInterval(async () => {
      if (busy) return; busy = true;
      let drained;const pending=new Promise(resolve=>{drained=resolve;});heartbeats.add(pending);
      try {
        count++;
        for (const actor of list) if (actor.player && !actor.player.c.closed) {
          await state(actor);
          if (count % 20 === 0) await action(actor,d.ACTION.CAPS,0,d.CAPS.SOCIAL1|d.CAPS.RIDE|d.CAPS.V2);
          actor.player.c.all.length=0;
          actor.player.c.q=actor.player.c.q.filter(m=>m.op===d.S2C.EVENT&&[d.EVENT.ACTION_RESULT,d.EVENT.RIDE].includes(m.type));
        }
      }
      catch (error) { retainedFailure ??= error; }
      finally { busy = false;heartbeats.delete(pending);drained(); }
    }, 1000);
    timers.add(timer);
    return () => { clearInterval(timer); timers.delete(timer); };
  }
  async function begin() {
    check(!capture, 'capture_duplicate');
    capture = await d.createV2BotCapture({enabled: true, db, out: capturePath, run,
      actors: actors.map(a => ({accountId: a.id, cohort: a.cohort, u18: false})),
      detail: {actors: actors.length, captureEnabled: true, scenarioSeed: options.seed, serverSeedsControlled: false}});
    for (const feature of d.I1_FEATURES) await capture.recordFeature(feature.name, [...feature.provides]);
    heartbeat(actors);
  }
  async function stop() {
    for (const timer of timers) clearInterval(timer); timers.clear();
    await Promise.all([...heartbeats]);
    await Promise.all([...clients].map(c => c.close()));
    await app.stop('nx111');
    if (retainedFailure) throw retainedFailure;
    check(app.timers.count===0,'shutdown_timers');
    if(!capture){key.fill(0);return {lines:0,parsedRows:0,reconciliationOk:false,unexpectedErrors:errors,actors:actors.length};}
    check(closed?.reconciliation.ok, 'shutdown_reconciliation');
    const bytes = await fs.readFile(capturePath, 'utf8'), lines = bytes.trim().split('\n');
    const parsed = lines.map(d.parseV2BotLine);
    check(parsed.length === closed.lines && parsed.at(-1).kind === 'stop', 'capture_complete');
    check(parsed.every((row, index) => row.version === d.V2_BOT_LOG_SCHEMA.version && row.sequence === index), 'capture_sequence');
    const wallet = parsed.filter(r => r.kind === 'wallet'), passive = parsed.filter(r => r.kind === 'passive');
    check(wallet.length === closed.walletRows && wallet.reduce((n,r) => n+r.net,0) === closed.walletNet, 'independent_wallet');
    check(passive.length === closed.passiveRows && passive.reduce((n,r) => n+r.passiveCredit,0) === closed.passiveCredits, 'independent_passive');
    check(parsed.filter(r => r.kind === 'reconciliation').length === actors.length && parsed.filter(r => r.kind === 'reconciliation').every(r => r.detail.ok), 'all_actor_reconciliation');
    const reconciled=parsed.filter(r=>r.kind==='reconciliation');
    for(const field of ['walletRows','walletNet','walletGross','walletCost','passiveRows','passiveCredits']){
      check(reconciled.reduce((sum,row)=>sum+Number(row.detail[field]),0)===closed[field],'committed_sum_'+field);
    }
    // Only the bounded pseudonyms, hashes and sums survive shutdown.
    for (const actor of actors) { actor.auth = null; actor.player = null; }
    key.fill(0);
    return {lines: closed.lines, parsedRows: parsed.length, reconciliationOk: true, unexpectedErrors: errors,
      walletRows: closed.walletRows, walletNet: closed.walletNet, walletGross: closed.walletGross, walletCost: closed.walletCost,
      passiveRows: closed.passiveRows, passiveCredits: closed.passiveCredits,
      tillTransfers:wallet.filter(r=>r.source==='v2_till').reduce((n,r)=>n+r.net,0),
      passiveIncome:passive.filter(r=>r.source!=='v2_till').reduce((n,r)=>n+r.passiveCredit,0),
      sha256: sha(bytes), actors: actors.length};
  }
  return {app, db, run, actors, account, connect, http, action, state, heartbeat, reqId, money, pseudonym, begin, stop,
    scan: () => capture.scan(), fail: error => { retainedFailure ??= error; },
    record: (actor, fields) => capture.recordAction(actor.id, fields)};
}

// The food controller follows this offer's authored operations. No fixture log,
// paid shift, provider override or successful order row is installed.
export function planFoodWork(task) {
  const events = [];
  const add = (cue, kind, atMs, value) => events.push({atMs, reactionMs: atMs - cue.visibleAtMs, kind,
    payload: {cueId: cue.id, orderId: cue.orderId, stationId: cue.stationId, ...(value === undefined ? {} : {value})}});
  check(Array.isArray(task.params?.plan), 'food_plan_unavailable');
  for (const step of task.params.plan) {
    const cue = task.cues.find(c => c.id === step.cueId);
    if (['pour', 'brew'].includes(step.op)) { add(cue, 'hold', step.startAtMs); add(cue, 'release', step.targetAtMs); }
    else if (step.op === 'ice') {
      for (let i = 0; i < step.count; i++) add(cue, 'ice', step.targetAtMs - (step.count - i) * task.params.leadMs / 2);
      add(cue, 'ice_done', step.targetAtMs);
    } else add(cue, step.op, step.targetAtMs, step.value);
  }
  events.sort((a,b) => a.atMs-b.atMs);
  for (let i = 0; i < events.length; i++) {
    if (i && events[i].atMs <= events[i-1].atMs) events[i].atMs = events[i-1].atMs + 1;
    events[i].reactionMs = events[i].atMs - task.cues.find(c => c.id === events[i].payload.cueId).visibleAtMs;
  }
  return events;
}

async function service(host, actor, action, fields = {}, expected = null) {
  return host.http(actor, '/v1/services', {action, ...fields,
    ...(['start','complete','collect'].includes(action) ? {requestId: host.reqId()} : {})}, expected);
}
async function unchanged(host, actors, work) {
  const ids = actors.map(a => a.id), before = await host.money(ids), result = await work();
  check(await host.money(ids) === before, 'refusal_replay_money');
  return result;
}
async function complete(host, actor, order, participants) {
  const receipt = await service(host, actor, 'complete', {orderId: order.id});
  const replay = await unchanged(host, participants, () => service(host, actor, 'complete', {orderId: order.id}));
  check(replay.replay === true && replay.sellerGets === receipt.sellerGets, 'service_replay');
  const committed = await host.db.one('SELECT counted,buyer_paid,seller_got,into_till FROM v2_service_log WHERE order_id=$1', [order.id]);
  check(committed && committed.counted === receipt.counted && committed.buyer_paid === receipt.buyerPays &&
    committed.seller_got === receipt.sellerGets && committed.into_till === receipt.intoTill, 'service_commit');
  await host.scan(); return receipt;
}

async function rental(host, people, summary) {
  const [buyer,seller,other] = people, target = {vehicle_id: 'vehicle.1'};
  const first = await service(host,buyer,'start',{kind:'fleet_rental',sellerId:seller.id,target});
  const paid = await complete(host,buyer,first,[buyer,seller]);
  check(paid.counted && paid.sellerGets === 15000 && paid.intoTill === paid.sellerGets, 'rental_payment');
  const available = await host.db.one('SELECT slot,driver_until FROM v2_fleet_vehicles WHERE account_id=$1 AND vehicle_id=$2',[seller.id,'vehicle.2']);
  check(available && available.slot === null && available.driver_until === null,'second_vehicle_available');
  await unchanged(host,[buyer,seller],()=>service(host,buyer,'start',{kind:'fleet_rental',sellerId:seller.id,target:{vehicle_id:'vehicle.2'}},'pair_cap'));
  await unchanged(host,[buyer,other],()=>service(host,buyer,'start',{kind:'fleet_rental',sellerId:other.id,target},'rental_active'));
  const reverse = await service(host,seller,'start',{kind:'fleet_rental',sellerId:buyer.id,target});
  check((await complete(host,seller,reverse,[buyer,seller])).counted,'directed_pair');
  const logs = (await host.db.query(`SELECT buyer_id,seller_id,counted,extract(epoch FROM lease_until-lease_from)::int seconds
    FROM v2_service_log WHERE kind='fleet_rental' AND buyer_id=ANY($1::uuid[])`,[[buyer.id,seller.id]])).rows;
  check(logs.length===2 && logs.every(r=>r.counted&&r.seconds===86400),'rental_24_hours');
  summary.rental={status:'PASS',completed:1,capRefusal:'pair_cap',activeRefusal:'rental_active',reverseCompleted:1,
    leaseSeconds:86400,availableSecondVehicle:true,committedRows:logs.length};
  summary.controls.directedPairs='PASS'; summary.controls.replayMoney='PASS';
}

async function eat(host, people, summary) {
  const [seller,buyer,legacyBuyer] = people;
  const command=(kind,args={})=>host.http(seller,'/v1/shop4/command',{kind,requestId:host.reqId(),...args});
  const bought=await command('buy_cart');
  const lot={id:bought.lotId};check(lot.id,'cart_identity');
  const tables=host.app.get('shop4WorldTables');
  const type=tables.shops.types?.find?.(row=>row.id==='tra_da');
  const {basePrice}=await import('../../js/shared/v2/shop_sim.js');
  await command('menu',{lotId:lot.id,shopType:'tra_da',price:type?.basePrice??basePrice(tables,'tra_da')});
  await host.state(seller);await sleep(80);
  await command('place_cart',{lotId:lot.id});await command('open',{lotId:lot.id});
  const shift=await command('counter_start',{lotId:lot.id}), started=Number((await host.db.one('SELECT started_at FROM v2_shop4_shifts WHERE shift_id=$1',[shift.shiftId])).started_at);
  check(shift.task.orders.length>=2,'food_two_orders');
  const target=(order,seam=true)=>({food_id:order.foodId,lot_id:lot.id,order_id:order.id,shift_id:shift.shiftId,...(seam?{seam:'g8u1'}:{})});
  const unpaid=await service(host,buyer,'start',{kind:'eat',sellerId:seller.id,target:target(shift.task.orders[0])});
  const legacy=await service(host,legacyBuyer,'start',{kind:'eat',sellerId:seller.id,target:target(shift.task.orders[1],false)});
  const events=planFoodWork(shift.task), end=started+shift.task.durationS*1000;
  while(Date.now()<end+100){
    await sleep(Math.min(10000,Math.max(1,end+100-Date.now())));
    await host.state(seller); await sleep(60);
    await command('counter_heartbeat',{shiftId:shift.shiftId});
  }
  const result=await command('counter_submit',{shiftId:shift.shiftId,events});
  check(result.ok && result.pay>0,'counter_submit');
  const {readUnpaidCustomerOrder}=await import('../src/game/shop4.js');
  const proof=await host.db.tx(q=>readUnpaidCustomerOrder(q,{sellerId:seller.id,buyerId:buyer.id,lotId:lot.id,
    shiftId:shift.shiftId,orderId:shift.task.orders[0].id,foodId:shift.task.orders[0].foodId,serviceOrderId:unpaid.id}));
  check(proof.realOrder?.serviceOrderId===unpaid.id && proof.row.finished,'committed_unpaid_reader');
  const receipt=await complete(host,buyer,unpaid,[buyer,seller]);
  check(receipt.counted && receipt.sellerGets>0 && receipt.intoTill===receipt.sellerGets,'unpaid_delivery');
  const needs=await host.db.one('SELECT count(*)::int n FROM v2_needs_receipts WHERE account_id=$1 AND key=$2',[buyer.id,'i1:eat:'+unpaid.id]);
  check(needs.n===1,'eat_effect_once');
  await unchanged(host,[seller,legacyBuyer],()=>service(host,legacyBuyer,'complete',{orderId:legacy.id},'food_shift_already_paid'));
  await service(host,legacyBuyer,'cancel',{orderId:legacy.id});
  await command('close',{lotId:lot.id});
  summary.eat={unpaidSuccess:'PASS',paidLegacyRefusal:'food_shift_already_paid',cap:'UNMEASURED',completed:1,
    committedReader:true,quality:receipt.seconds>0?proof.realOrder.quality:null,seconds:receipt.seconds,
    counterPay:result.pay,intoTill:receipt.intoTill,effectRows:needs.n,findTaste:'EXCLUDED'};
}

async function seedFleet(host,d,actor,count) {
  await host.db.query("INSERT INTO job_levels(account_id,job_id,level,xp) VALUES($1,'taxi',10,0)",[actor.id]);
  const command=(action,fields={})=>host.http(actor,'/v1/fleet',{action,requestId:host.reqId(),...fields});
  await host.connect(actor);
  await command('licence');
  for(let i=0;i<count;i++)await command('buy',{kind:'motorbike'});
  if(count>=3){
    await command('assign',{vehicleId:'vehicle.3',slot:1});
    await command('driver_hire',{vehicleId:'vehicle.3'});
  }
}

/** Full normal-FEATURES server; seeds are explicit opening fixtures, never wages.
 * Every capture file is new and immutable. All application tokens stay in RAM.
 */
export async function runSocialScenario(input) {
  const options=optionsOf(input),d=await dependencies();
  await fs.mkdir(path.dirname(options.out),{recursive:true});
  // Refuse all previous output before opening a server or taking a fixture grant.
  for(const file of [options.out,options.out+'.summary.json',options.out+'.day_clock.jsonl']){
    try{await fs.access(file);throw Error('nx111_output_exists');}catch(error){if(error.code!=='ENOENT')throw error;}
  }
  const identity={baseHash:git('rev-parse','HEAD').toString().trim(),sourceHash:await sourceDigest()};
  check(/^[a-f0-9]{40}$/.test(identity.baseHash),'base_hash');
  const summary={schema:'nx111-social/1',status:'NO-GO',identity:{...identity,sourceScheme:'nxz_source_v1',configScheme:'nxz_config_v1',
    controllerHash:sha(await fs.readFile(fileURLToPath(import.meta.url)))},runId:options.runId,seed:options.seed,
    order:[],groups:[],rental:{status:'UNMEASURED'},eat:{unpaidSuccess:'UNMEASURED',paidLegacyRefusal:'UNMEASURED',cap:'UNMEASURED'},
    ride:{status:'UNMEASURED'},controls:{directedPairs:'UNMEASURED',independence:'UNMEASURED',sameDevice:'UNMEASURED',dayReset:'UNMEASURED',replayMoney:'UNMEASURED'},
    capture:{reconciliationOk:false},shutdown:'UNMEASURED',failures:[],clock:{main:'real_monotonic_epoch',capture:'wall_date_now'}};
  let host;
  const attempt=async(label,work)=>{try{await work();}catch(error){summary.failures.push({cell:label,code:safeError(error)});}};
  try{
    host=await makeHost(d,options,identity,'main'); summary.identity.configHash=host.run.configHash;
    const setup=await prepareGroups(host,d);
    const route=await chooseRideRoute();
    const rentalPeople=[];
    for(let i=0;i<3;i++){
      const actor=await host.account('rental',{funds:1500000,position:route.a.access});
      await host.db.tx(q=>d.ledger(q,actor.id,'nx111_seed2:'+actor.id,'fixture',1000000));
      await seedFleet(host,d,actor,i===0||i===1?3:1); rentalPeople.push(actor);
    }
    const door=await chooseCartPosition(host,route.a.access);
    const foodPeople=[];
    for(let i=0;i<2;i++)foodPeople.push(await host.account('eat',{position:door}));
    foodPeople.push(rentalPeople[2]);
    // Learning is a declared pre-capture fixture; no find/taste route is exercised.
    const food=host.app.get('shop4Learning'),dish=food.catalog.byFood.tra_da;
    for(const [kind,stamp]of [['find','tim'],['taste','nem'],['cook','hoc']])await host.app.get('so').confirm(foodPeople[0].id,dish.soId,{kind,stamp});
    for(const actor of foodPeople)await host.connect(actor);
    const rideSetup=await prepareRide(host,d,rentalPeople,route);
    await host.begin();
    summary.order.push('group'); await attempt('group',()=>runGroups(host,d,setup,summary));
    summary.order.push('rental'); await attempt('rental',()=>rental(host,rentalPeople,summary));
    summary.order.push('eat'); await attempt('eat',async()=>{
      await host.connect(foodPeople[0]);const off=host.heartbeat([foodPeople[0]]);
      try{await eat(host,foodPeople,summary);}finally{off();}
    });
    await attempt('day_clock',()=>dayWorker(options,identity,summary));
    summary.order.push('ride'); await attempt('ride',()=>runRide(host,d,rideSetup,summary));
  }catch(error){summary.failures.push({cell:'setup',code:safeError(error)});}
  finally{
    if(host)try{summary.capture=await host.stop();summary.shutdown='PASS';}catch(error){summary.failures.push({cell:'shutdown',code:safeError(error)});}
  }
  if(summary.capture.unexpectedErrors||summary.dayClockCapture?.unexpectedErrors)summary.failures.push({cell:'server',code:'unexpected_errors'});
  const required=summary.order.length===4&&summary.shutdown==='PASS'&&summary.capture.reconciliationOk&&
    [2,3,4].every(size=>summary.groups.some(cell=>cell.size===size&&cell.control==='distinct'&&cell.status==='PASS'))&&
    ['same_device','dropout','insufficient','daily_cap'].every(control=>summary.groups.some(cell=>cell.control===control&&cell.status==='PASS'))&&
    summary.rental.status==='PASS'&&summary.ride.status==='PASS'&&summary.eat.unpaidSuccess==='PASS'&&
    summary.eat.paidLegacyRefusal==='food_shift_already_paid'&&Object.values(summary.controls).every(value=>value==='PASS');
  summary.status=required&&!summary.failures.length?'GO':'NO-GO';
  await fs.writeFile(options.out+'.summary.json',JSON.stringify(summary,null,2)+'\n',{flag:'wx',mode:0o600});
  return summary;
}
function safeError(error) {
  const text=String(error?.message??'unknown');
  return /^[a-zA-Z0-9_.:-]{1,150}$/.test(text)?text:'scenario_failure';
}

// Group and ride controllers below consume only public offer.task and wire data.
const PORT_ROLES=['chang_buoc','ra_hieu','xe_tai','lai_cau'];
const ROLE_JOB={chang_buoc:'boc_xep',ra_hieu:'boc_xep',xe_tai:'xe_tai',lai_cau:'lai_cau'};
const ROLE_XP={chang_buoc:800,ra_hieu:800,xe_tai:3500,lai_cau:800};

export async function planSocialPortWork(task,context={}) {
  const modules=await Promise.all([import('../../js/shared/v2/jobs/port/common.js'),
    import('../../js/shared/v2/jobs/port/ship_shift.js'),import('../../js/shared/v2/jobs/port/crane_physics.js'),
    import('../../js/shared/v2/jobs/port/truck_physics.js')]);
  const d=Object.assign({},...modules);
  if(task?.role==='chang_buoc')return pinPlan(d,task);
  if(task?.role==='ra_hieu')return signalPlan(d,task,context.track??npcMotion(task));
  if(task?.role==='xe_tai')return truckPlan(d,task,context.placedTimes);
  if(task?.role==='lai_cau')return cranePlan(d,task);
  throw Error('nx111_port_role');
}

async function prepareGroups(host,d) {
  const cells=[];
  const definitions=[...[2,3,4].map(size=>({size,control:'distinct',roles:PORT_ROLES.slice(0,size)})),
    ...PORT_ROLES.map(role=>({size:1,control:'solo_'+role,roles:[role,role==='chang_buoc'?'ra_hieu':'chang_buoc'],withdraw:1})),
    {size:2,control:'same_device',roles:PORT_ROLES.slice(0,2)},
    {size:2,control:'dropout',roles:PORT_ROLES.slice(0,2),withdraw:1},
    {size:2,control:'daily_cap',roles:PORT_ROLES.slice(0,2)},
    {size:1,control:'insufficient',roles:PORT_ROLES.slice(0,2),insufficient:true}];
  for(const definition of definitions){
    const actors=[],shared=definition.control==='same_device'?'nx111_'+randomBytes(10).toString('hex'):null;
    for(const role of definition.roles){
      const actor=await host.account('port',{sharedDevice:shared,position:{x:0,z:0}});actor.role=role;
      await host.db.query('INSERT INTO v2_job_xp(account_id,job_id,xp,level) VALUES($1,$2,$3,$4)',
        [actor.id,ROLE_JOB[role],ROLE_XP[role],role==='xe_tai'?7:4]);
      await host.connect(actor);
      actors.push(actor);
    }
    for(let i=1;i<actors.length;i++){
      await host.db.query("INSERT INTO friends(account_id,friend_id,fno,via) VALUES($1,$2,$3,'code'),($2,$1,1,'code')",
        [actors[0].id,actors[i].id,i]);
      const invite=await host.http(actors[0],'/v1/platform/party/invite',{to:actors[i].id});
      await host.http(actors[i],'/v1/platform/party/accept',{inviteId:invite.id});
    }
    // No HTTP/WS success is synthesized; only spawn/rank/opening budgets are fixtures.
    cells.push({...definition,actors,status:'UNMEASURED'});
  }
  return cells;
}
function npcMotion(task) {
  const track=[];
  for(const id of task.containerIds){
    const from=task.craneTrack.milestones.find(m=>m.containerId===id&&m.kind==='pickup').atMs;
    const to=task.craneTrack.milestones.find(m=>m.containerId===id&&m.kind==='placed').atMs;
    const points=task.craneTrack.track;
    track.push(points.find(p=>p.atMs===from),points.find(p=>p.atMs>from),points.find(p=>p.atMs===to));
  }
  return track;
}
function pinPlan(d,task) {
  const recorder=d.createRecorder({task}),actions=[];
  for(const [i,corner]of task.corners.entries()){
    const atMs=20000+Math.floor(i/4)*180000+(i%4)*1000;
    check(atMs>=corner.cueAtMs,'pin_cue');
    const event=recorder.record({atMs,kind:'tap',payload:{c:'corner',id:corner.id}});
    check(event.ok,'pin_record');
    actions.push({kind:'corner',role:task.role,containerId:corner.containerId,atMs,corner:corner.index});
  }
  return {events:recorder.snapshot().events,actions};
}
function signalPlan(d,task,track) {
  const recorder=d.createRecorder({task}),actions=[];
  for(const [index,signal]of task.signals.entries()){
    const atMs=Math.floor(index/3)*180000+[50000,60000,65000][index%3];
    const grade=d.gradeShipSignal(track,{atMs,signal:signal.kind});
    check(grade.ok!==false,'signal_track');
    const event=recorder.record({atMs,kind:'tap',payload:{c:grade.expected,id:signal.id}});
    check(event.ok,'signal_record');
    actions.push({kind:'signal',role:task.role,containerId:signal.containerId,atMs,signal:grade.expected,signalId:signal.id});
  }
  return {events:recorder.snapshot().events,actions};
}

// Forward-only straight bays: input is integrated by the shared G5 solver.
// Depart only after the actual crane plan places that container.
function truckPlan(d,task,placedTimes) {
  const recorder=d.createRecorder({task}),driver=d.createPortTruckReplay(task);
  let at=0;const sampled=new Map();
  const advance=target=>{check(target>=at,'truck_time');at=target;let s=driver.drainTo(target);while(!s.caughtUp)s=driver.advance(0);return s.state;};
  const emit=(kind,payload)=>{
    if(kind==='ax'&&payload.v)advance(Math.max(at,(sampled.get(payload.c)??-1000)+160));
    const result=recorder.record({atMs:Math.ceil(at)+1,kind,payload});check(result.ok,'truck_record_'+result.code);
    if(kind==='ax')sampled.set(payload.c,result.event.atMs);
    driver.enqueue([result.event]);return advance(result.event.atMs+20);
  };
  const moveTo=z=>{
    emit('ax',{c:'drive',v:.25});
    let state=driver.snapshot().state;
    while(state.trailer.z<z-.04){state=advance(at+25);check(at<task.durationMs-1000,'truck_deadline');}
    emit('ax',{c:'drive',v:0});
  };
  advance(1000);
  for(const [i,slot]of task.containerSlots.entries()){
    moveTo(slot.bay.z);
    advance(Math.max(at,10000+i*180000));emit('tap',{c:'park',id:slot.id});
    advance(Math.max(at,placedTimes[i]+1000));emit('tap',{c:'depart',id:slot.id});
    moveTo(slot.exitZ+.08);emit('tap',{c:'left',id:slot.id});
  }
  advance(Math.max(at,320000,task.minimumS*1000+100));emit('tap',{c:'finish',id:task.id});
  const events=recorder.snapshot().events,replay=d.replayPortTruck(events,task);
  check(replay.valid,'truck_replay_'+replay.flags.join('_'));
  return {events,actions:replay.milestones.map(({kind,containerId,atMs})=>({kind,role:task.role,containerId,atMs}))};
}

// A bounded feedback player uses the public deterministic crane simulator to
// choose quantized axis inputs. The server independently replays those inputs.
function cranePlan(d,task) {
  const recorder=d.createRecorder({task,cueProvider:d.createCraneCueProvider(task)}),driver=d.createCraneReplay(task);
  let at=0;const axes={trolley:0,gantry:0,hoist:0};
  const advance=target=>{at=target;let snap=driver.drainTo(target);while(!snap.caughtUp)snap=driver.advance(0);return snap.state;};
  const emit=(kind,payload)=>{
    if(kind==='tap'&&payload.c==='lock')advance(at+160);
    const result=recorder.record({atMs:Math.ceil(at)+1,kind,payload});check(result.ok,'crane_record_'+result.code);
    driver.enqueue([result.event]);return advance(result.event.atMs+20);
  };
  const axis=(c,v)=>{advance(at+160);v=Math.max(-1,Math.min(1,Math.round(v*4)/4));if(v!==axes[c]){emit('ax',{c,v});axes[c]=v;}};
  const waitUntil=(predicate,control,limit=60000)=>{
    const start=at;let state=driver.snapshot().state;
    while(!predicate(state)){
      check(at-start<limit&&at<task.durationMs-500,'crane_player_deadline');
      control(state);state=advance(at+250);
      check(!state.flags.includes('collision'),'crane_collision');
    }
    return state;
  };
  const stop=()=>{for(const c of Object.keys(axes))axis(c,0);};
  function position(x,z) {
    const residual={trolley:0,gantry:0};
    const drive=(c,v)=>{
      residual[c]+=Math.max(-1,Math.min(1,v));
      const q=Math.max(-1,Math.min(1,Math.round(residual[c]*4)/4));residual[c]-=q;axis(c,q);
    };
    waitUntil(s=>Math.hypot(s.x-x,s.z-z)<.04&&Math.hypot(s.vx,s.vz)<.06,
      s=>{
        // Fine speed reduces swing; load velocity damps the remaining motion.
        const ux=.15*(x-s.trolleyX)+5*s.thetaX,uz=.15*(z-s.gantryZ)+5*s.thetaZ;
        drive('trolley',ux/2.5/.35);drive('gantry',uz/.75/.35);
      },160000);stop();
  }
  advance(200);emit('kd',{c:'fine'});
  for(const [i,order]of task.orders.entries()){
    const base=i*180000;
    if(i){axis('hoist',-1);waitUntil(s=>s.y>=8,()=>{},20000);axis('hoist',0);position(order.from[0],order.from[2]);}
    advance(Math.max(at,base+1000));emit('tap',{c:'command',id:order.id});
    axis('hoist',.25);waitUntil(s=>d.craneCastingOffsets(s,task).offsetCm<4,()=>{},60000);axis('hoist',0);
    advance(Math.max(at,base+45000));emit('tap',{c:'lock',id:order.id});
    axis('hoist',-1);waitUntil(s=>s.lifted&&s.y-task.rules.iso[order.size].H>=order.clearanceY+.5,()=>{},15000);axis('hoist',0);
    position(order.to[0],order.to[2]);
    axis('hoist',.25);waitUntil(s=>s.landed,()=>{},30000);axis('hoist',0);
    emit('tap',{c:'lock',id:order.id});axis('hoist',-1);waitUntil(s=>s.phase==='complete'||s.phase==='command',()=>{},15000);axis('hoist',0);
  }
  stop();emit('ku',{c:'fine'});
  advance(Math.max(at,330000,task.minimumDurationS*1000+100));emit('tap',{c:'finish',id:'shift'});
  const events=recorder.snapshot().events,replay=d.replayCraneTrack(events,task);
  check(replay.valid,'crane_replay_'+replay.flags.join('_'));
  return {events,track:replay.track,actions:replay.milestones.filter(m=>['crane_locked','crane_lifted','crane_placed'].includes(m.kind))
    .map(({kind,containerId,atMs})=>({kind,role:task.role,containerId,atMs}))};
}

async function runGroups(host,d,cells,summary) {
  const active=[],fail=(cell,error)=>{cell.status='FAIL';cell.error=safeError(error);};
  const off=host.heartbeat(cells.flatMap(c=>c.actors));
  async function call(cell,op,index=0,fields={},expected=null){
    const body={shiftId:cell.state.shiftId,...(op==='state'?{}:{revision:cell.state.revision,reqId:host.reqId()}),...fields};
    const route='/v1/jobs4/port/'+op;
    const result=op==='state'?await host.http(cell.actors[index],route+'?shiftId='+cell.state.shiftId):await host.http(cell.actors[index],route,body,expected);
    if(!expected)cell.state=result.state;
    return {result,body};
  }
  try{
    for(const cell of cells)try{
      for(const actor of cell.actors)await host.connect(actor);
      const created=await host.http(cell.actors[0],'/v1/jobs4/port/create',{role:cell.actors[0].role,reqId:host.reqId()});cell.state=created.state;
      if(!cell.insufficient)for(let i=1;i<cell.actors.length;i++)await call(cell,'join',i,{role:cell.actors[i].role});
      if(cell.insufficient){
        await unchanged(host,cell.actors,()=>call(cell,'start',0,{},'not_eligible'));
        cell.status='PASS';await call(cell,'cancel');continue;
      }
      await call(cell,'start');cell.start=cell.state.deadlines.roundStartedAtMs;
      cell.context={hour:cell.state.gameHour};cell.tasks=[];
      for(let i=0;i<cell.actors.length;i++){await call(cell,'state',i);cell.tasks.push(cell.state.task);}
      if(cell.withdraw!==undefined)await call(cell,'leave',cell.withdraw);
      cell.plans=[];
      let crane=null;
      const ci=cell.actors.findIndex(a=>a.role==='lai_cau');
      if(ci>=0&&ci!==cell.withdraw){crane=cranePlan(d,cell.tasks[ci]);cell.plans[ci]=crane;}
      for(const [i,actor]of cell.actors.entries()){
        if(i===cell.withdraw||actor.role==='lai_cau')continue;
        const task=cell.tasks[i];
        if(actor.role==='chang_buoc')cell.plans[i]=pinPlan(d,task);
        else if(actor.role==='ra_hieu')cell.plans[i]=signalPlan(d,task,crane?.track??npcMotion(task));
        else{
          const reference=cell.tasks.find(t=>t.craneTrack)?.craneTrack;
          const times=crane?crane.actions.filter(a=>a.kind==='crane_placed').map(a=>a.atMs):reference.milestones.filter(m=>m.kind==='placed').map(m=>m.atMs);
          cell.plans[i]=truckPlan(d,task,times);
        }
        check(d.validatePortEvents(cell.plans[i].events,task).valid,'port_log');
      }
      active.push(cell);
    }catch(error){fail(cell,error);if(cell.state)try{await call(cell,'cancel');}catch{}}
    const timeline=active.flatMap(cell=>cell.plans.flatMap((plan,index)=>plan?.actions.map(action=>({cell,index,action,at:cell.start+action.atMs}))??[])).sort((a,b)=>a.at-b.at);
    let nextPoll=Date.now()+20000;
    for(const entry of timeline){
      if(entry.cell.status==='FAIL')continue;
      while(Date.now()<entry.at+25){
        await sleep(Math.min(1000,entry.at+25-Date.now()));
        if(Date.now()>=nextPoll){
          for(const cell of active.filter(c=>c.status!=='FAIL'))for(let i=0;i<cell.actors.length;i++)if(i!==cell.withdraw)try{await call(cell,'state',i);}catch(error){fail(cell,error);}
          nextPoll=Date.now()+20000;
        }
      }
      try{await call(entry.cell,'action',entry.index,{round:1,action:entry.action});}catch(error){fail(entry.cell,error);}
    }
    const end=Math.max(Date.now(),...active.map(c=>c.start+360000+250));
    while(Date.now()<end){
      await sleep(Math.min(10000,end-Date.now()));
      for(const cell of active.filter(c=>c.status!=='FAIL'))for(let i=0;i<cell.actors.length;i++)if(i!==cell.withdraw)try{await call(cell,'state',i);}catch(error){fail(cell,error);}
    }
    for(const cell of active.filter(c=>c.status!=='FAIL'))try{
      cell.submits=[];
      for(let i=0;i<cell.actors.length;i++)if(i!==cell.withdraw){
        const plan=cell.plans[i];
        check(d.validatePortEvents(plan.events,cell.tasks[i],cell.actors[i].role==='lai_cau'?{cueProvider:d.createCraneCueProvider(cell.tasks[i])}:{}).valid,'final_port_log');
        const submitted=await call(cell,'submit',i,{round:1,events:plan.events});cell.submits.push({index:i,body:submitted.body});
      }
      const saved=await host.db.one('SELECT * FROM v2_jobs4_mixed_shift WHERE id=$1',[cell.state.shiftId]);
      const members=(await host.db.query('SELECT * FROM v2_jobs4_mixed_member WHERE shift_id=$1 ORDER BY account_id',[cell.state.shiftId])).rows;
      const party=await host.db.one('SELECT leader_id FROM game.party WHERE id=$1',[saved.party_id]);
      const partyMembers=(await host.db.query('SELECT account_id FROM game.party_member WHERE party_id=$1',[saved.party_id])).rows;
      check(party.leader_id===cell.actors[0].id&&partyMembers.length===cell.actors.length,'committed_party');
      check(members.length===cell.actors.length&&saved.kind==='ca_tau'&&saved.state.port.rounds.length===1,'mixed_member_proof');
      cell.saved=saved;cell.members=members;cell.partyMembers=partyMembers;
      const real=saved.state.port.rounds[0].results.filter(r=>r.valid);
      check(real.length===cell.actors.length-(cell.withdraw===undefined?0:1),'eligible_members');
      cell.status='PASS';
      for(const submit of cell.submits)await unchanged(host,cell.actors,()=>host.http(cell.actors[submit.index],'/v1/jobs4/port/submit',submit.body));
      // Automatic future rounds are stopped through the leader's real cancel route.
      await call(cell,'state');if(['open','running'].includes(cell.state.status))await call(cell,'cancel');
    }catch(error){fail(cell,error);}
    const baselines=new Map();
    for(const cell of cells.filter(c=>c.control.startsWith('solo_')&&c.status==='PASS')){
      const role=cell.actors[0].role,result=cell.saved.state.port.rounds[0].results.find(r=>r.accountId===cell.actors[0].id);
      baselines.set(role,{result,cell});
    }
    const tables={...host.app.get('shop4WorldTables'),ranks:JSON.parse(await fs.readFile(new URL('../../content/v2/ranks.json',import.meta.url),'utf8'))};
    for(const cell of cells){
      const view={size:cell.size,control:cell.control,status:cell.status,members:[],...(cell.error?{error:cell.error}:{})};
      if(cell.saved){
        view.party={leader:host.pseudonym(cell.saved.leader),members:cell.partyMembers.map(r=>host.pseudonym(r.account_id))};
        view.shift={kind:cell.saved.kind,rounds:cell.saved.state.port.rounds.length,memberRows:cell.members.length,
          npcSlots:4-cell.actors.length,withdrawn:cell.withdraw===undefined?0:1,
          committedDeviceKeys:new Set(cell.members.map(m=>m.device_key).filter(Boolean)).size,
          liveDeviceFields:cell.actors.filter(a=>typeof host.app.get('sessions').byAccount.get(a.id)?.deviceId==='string').length};
        const authDevices=await host.db.one('SELECT count(DISTINCT device_id)::int n FROM refresh_tokens WHERE account_id=ANY($1::uuid[])',[cell.actors.map(a=>a.id)]);
        view.shift.authenticatedDistinctDevices=authDevices.n;
        const firstTask=JSON.parse(cell.saved.state.port.taskJson).rounds[0];
        view.scenario={hour:firstTask.basis.gameHour,weather:firstTask.basis.weather,origin:null,priorEarned:0,priorWorkedMinutes:0};
        cell.firstContext=view.scenario;
        const receipt=cell.saved.state.port.rounds[0],activeMembers=cell.saved.state.port.active.members;
        const reservations=(await host.db.query('SELECT task_id,modifiers,rank FROM v2_jobs4_task WHERE task_id=ANY($1::text[])',
          [receipt.results.map(r=>r.taskId)])).rows;
        const inputs=activeMembers.map(m=>{
          const result=receipt.results.find(r=>r.accountId===m.accountId),actor=cell.saved.state.members.find(r=>r.accountId===m.accountId);
          return {accountId:m.accountId,role:m.role,npc:actor.takenOver,withdrawn:actor.withdrawn,verified:true,
            evaluation:{valid:result.valid,quality:receipt.evaluation.roles[m.role].quality,verifiedMinutes:result.verifiedMinutes},
            xp:ROLE_XP[m.role],hasVenue:m.hasVenue,deviceId:m.deviceKey,afkMs:result.afkMs,earnedToday:0,
            minutesWorkedToday:0,accountAgeMs:7*86400000,playedMinutesToday:m.playedMinutesStart,isMinor:false,
            modifiers:reservations.find(t=>t.task_id===result.taskId).modifiers};
        });
        const ship=d.planShipSettlement({tables,members:inputs}),mixed=d.planMixedSettlement({tables,members:inputs,roleJobs:ROLE_JOB});
        for(const result of receipt.results){
          const actor=cell.actors.find(a=>a.id===result.accountId),input=inputs.find(m=>m.accountId===result.accountId);
          const reward=ship.members.find(m=>m.accountId===result.accountId),same=mixed.members.find(m=>m.accountId===result.accountId);
          const ledger=(await host.db.query('SELECT amount FROM wallet_ledger WHERE account_id=$1 AND idempotency_key=$2',[actor.id,'job4:'+result.taskId])).rows;
          const rank=d.jobRankState(tables,{jobId:ROLE_JOB[actor.role],xp:ROLE_XP[actor.role]}).rank;
          const oracle=result.valid?d.shiftPay(tables.economy,{rank,seconds:result.verifiedMinutes*60,quality:result.quality,modifiers:input.modifiers,
            groupRealPlayers:result.groupRealPlayers,earnedToday:input.earnedToday,dailyCap:3500000,afkMs:result.afkMs}):0;
          const baseline=baselines.get(actor.role)?.result;
          const ratio=baseline?.money?result.money/baseline.money:null;
          const baseCell=baselines.get(actor.role)?.cell;
          const baseTask=baseCell&&JSON.parse(baseCell.saved.state.port.taskJson).rounds[0];
          const baseReservation=baseline&&await host.db.one('SELECT modifiers FROM v2_jobs4_task WHERE task_id=$1',[baseline.taskId]);
          const contextEqual=!!baseline&&Math.abs(baseline.quality-result.quality)<1e-9&&baseline.verifiedMinutes===result.verifiedMinutes&&
            canonical(baseReservation.modifiers)===canonical(input.modifiers)&&
            Math.floor(baseTask.basis.gameHour)===Math.floor(firstTask.basis.gameHour)&&
            (baseTask.basis.weather.kind??baseTask.basis.weather.state)===(firstTask.basis.weather.kind??firstTask.basis.weather.state);
          view.members.push({actor:host.pseudonym(actor.id),role:actor.role,valid:result.valid,quality:result.quality,seconds:result.verifiedMinutes*60,
            groupRealPlayers:result.groupRealPlayers,bonus:result.groupBonus,money:result.money,oracle,shipOracle:reward.money,mixedOracle:same.money,
            ledgerRows:ledger.length,ledgerSum:ledger.reduce((n,r)=>n+r.amount,0),ratio,baselineMoney:baseline?.money??null,contextEqual,
            modifiers:input.modifiers,talentXpMul:result.talentXpMul,jobXp:result.jobXp});
          if(result.money!==oracle||result.money!==reward.money||result.money!==same.money||ledger.reduce((n,r)=>n+r.amount,0)!==result.money)view.status='FAIL';
          if(cell.control==='distinct'&&(!contextEqual||Math.abs(ratio-[0,0,1.10,1.15,1.20][cell.size])>.01))view.status='FAIL';
          if(['same_device','dropout'].includes(cell.control)&&result.valid&&result.groupRealPlayers!==1)view.status='FAIL';
          if(cell.control==='daily_cap'&&result.valid){
            // Pure public G0 boundary audit, not a fabricated earned-history row.
            const payment=d.shiftPay(tables.economy,{rank,seconds:result.verifiedMinutes*60,quality:result.quality,modifiers:input.modifiers,
              groupRealPlayers:2,earnedToday:3499990,dailyCap:3500000,afkMs:0});
            view.capBoundary={label:'pure_g0_context',earnedBefore:3499990,remaining:10,payment,
              syntheticIncomeRows:0,realNearCapCell:'UNMEASURED',withinRoom:payment<=10};
            if(payment>10){view.status='FAIL';view.error='g0_daily_room_not_clamped';}
          }
        }
      }
      summary.groups.push(view);
      if(view.status!=='PASS')summary.failures.push({cell:'port_'+cell.control+'_'+cell.size,code:view.error??'group_comparison'});
    }
    await host.scan();
  }finally{off();}
}

async function dayControls(d,options,identity,summary) {
  const midnight=Date.parse(d.vnDay(Date.now())+'T00:00:00+07:00')+86400000;
  const clock={at:midnight-10000},host=await makeHost(d,options,identity,'day_clock',clock);
  let begun=false;
  try{
    const people=[];
    for(let i=0;i<3;i++){
      const actor=await host.account('day_clock',{funds:1500000});
      await host.db.tx(q=>d.ledger(q,actor.id,'nx111_seed2:'+actor.id,'fixture',1000000));
      await seedFleet(host,d,actor,i===1?3:2);people.push(actor);
    }
    const device='nx111_'+randomBytes(10).toString('hex'),same=[];
    for(let i=0;i<2;i++){
      const actor=await host.account('same_device',{funds:1500000,sharedDevice:device});
      if(i===1){await host.db.tx(q=>d.ledger(q,actor.id,'nx111_seed2:'+actor.id,'fixture',1000000));await seedFleet(host,d,actor,1);}
      else await host.connect(actor);
      same.push(actor);
    }
    await host.begin();begun=true;
    const [buyer,seller,other]=people,target={vehicle_id:'vehicle.1'};
    const first=await service(host,buyer,'start',{kind:'fleet_rental',sellerId:seller.id,target});
    await complete(host,buyer,first,[buyer,seller]);
    const before=await service(host,buyer,'quote',{kind:'fleet_rental',sellerId:seller.id,target:{vehicle_id:'vehicle.2'}});
    check(before.blocked==='pair_cap'&&before.pairLeft===0,'day_before_cap');
    clock.at+=20000;
    const after=await service(host,buyer,'quote',{kind:'fleet_rental',sellerId:seller.id,target:{vehicle_id:'vehicle.2'}});
    check(after.blocked===null&&after.pairLeft===1,'vn_reset_per_call');
    await unchanged(host,[buyer,seller],()=>service(host,buyer,'start',{kind:'fleet_rental',sellerId:seller.id,target:{vehicle_id:'vehicle.2'}},'rental_active'));
    await unchanged(host,[buyer,other],()=>service(host,buyer,'start',{kind:'fleet_rental',sellerId:other.id,target},'rental_active'));
    const lease=await host.db.one('SELECT lease_from,lease_until FROM v2_service_log WHERE order_id=$1',[first.id]);
    check(new Date(lease.lease_until)-new Date(lease.lease_from)===86400000&&clock.at<new Date(lease.lease_until).getTime(),'lease_not_day_reset');
    const nextDay=d.vnDay(clock.at),remainingSeconds=(new Date(lease.lease_until).getTime()-clock.at)/1000;
    clock.at=new Date(lease.lease_until).getTime()+1;
    const renewed=await service(host,buyer,'start',{kind:'fleet_rental',sellerId:seller.id,target:{vehicle_id:'vehicle.2'}});
    check((await complete(host,buyer,renewed,[buyer,seller])).counted,'lease_after_expiry');
    const shared=await service(host,same[0],'start',{kind:'fleet_rental',sellerId:same[1].id,target});
    const excluded=await complete(host,same[0],shared,same);
    check(excluded.counted===false&&excluded.sellerGets===0&&excluded.intoTill===0,'same_device_exclusion');
    const counted=await host.db.one('SELECT count(*)::int n FROM v2_service_log WHERE buyer_id=$1 AND seller_id=$2 AND counted',[same[0].id,same[1].id]);
    check(counted.n===0,'same_device_count');
    summary.controls.dayReset='PASS';summary.controls.sameDevice='PASS';
    summary.dayClock={label:'app_now_ms_test_clock',performanceClaim:false,captureClock:'wall_date_now',
      beforeVnDay:d.vnDay(midnight-10000),afterVnDay:nextDay,elapsedAcrossMidnightMs:20000,
      pairLeftBefore:before.pairLeft,pairLeftAfter:after.pairLeft,leaseRemainingSeconds:remainingSeconds,
      leaseSeconds:86400,sameDeviceCounted:false,sameDeviceSellerGets:0};
  }finally{
    if(begun)summary.dayClockCapture=await host.stop();
    else await host.app.stop('nx111_setup_failed');
  }
}

// Separate process because the normal v2 registry has a single-app bus lease.
// The worker receives only public run identity and returns sanitized evidence.
export async function runSocialDayControls(input,identity) {
  const options=optionsOf(input);
  check(/^[a-f0-9]{40}$/.test(identity?.baseHash)&&/^[a-f0-9]{64}$/.test(identity?.sourceHash),'worker_identity');
  const result={controls:{}};await dayControls(await dependencies(),options,identity,result);return result;
}
async function dayWorker(options,identity,summary) {
  const url=import.meta.url;
  const script=`import {runSocialDayControls} from ${JSON.stringify(url)};
    try{console.log(JSON.stringify(await runSocialDayControls(${JSON.stringify(options)},${JSON.stringify(identity)})));}
    catch(error){console.error(/^[a-zA-Z0-9_.:-]{1,150}$/.test(error.message)?error.message:'nx111_day_worker_failure');process.exitCode=1;}`;
  const stdout=await new Promise((resolve,reject)=>{
    execFile(process.execPath,['--input-type=module','-e',script],{cwd:ROOT,timeout:180000,maxBuffer:32768},(error,out,err)=>{
      if(error)reject(Error(/^[a-zA-Z0-9_.:-]{1,150}$/.test(err.trim())?err.trim():'nx111_day_worker_failed'));
      else resolve(out);
    });
  });
  const result=JSON.parse(stdout);
  Object.assign(summary.controls,result.controls);summary.dayClock=result.dayClock;summary.dayClockCapture=result.dayClockCapture;
}
async function chooseCartPosition(host,origin) {
  const geometry=host.app.get('shop4Geometry'),{cartPlacementOk}=await import('../../js/shared/v2/own.js');
  const doors=geometry.frontDoors(),hotspots=geometry.hotspots();
  for(let radius=4;radius<=60;radius+=2)for(let i=0;i<32;i++){
    const angle=i*Math.PI/16,x=origin.x+radius*Math.cos(angle),z=origin.z+radius*Math.sin(angle);
    const point={x,z,sidewalk:geometry.sidewalk(x,z)};
    if(cartPlacementOk([],point,doors,hotspots)===true)return point;
  }
  throw Error('nx111_cart_position_unavailable');
}

async function chooseRideRoute() {
  const table=JSON.parse(await fs.readFile(new URL('../../content/v2/jobs_transport.json',import.meta.url),'utf8'));
  const {planRoute}=await import('../../js/shared/v2/jobs/transport/route.js');
  const anchors=[...table.anchors.stops,...table.anchors.fronts,...table.anchors.pickups].filter(a=>a.selectable&&a.access);
  for(const a of anchors)for(const b of anchors){
    const distance=Math.hypot(a.access.x-b.access.x,a.access.z-b.access.z);
    if(distance<180||distance>350)continue;
    const forward=planRoute(table,a.access,b.access,{vehicleKind:'motorbike'});
    const reverse=planRoute(table,b.access,a.access,{vehicleKind:'motorbike'});
    if(forward.ok&&reverse.ok&&distance>=.65*Math.max(forward.distanceM,reverse.distanceM))return {a,b,forward,reverse};
  }
  throw Error('nx111_ride_route_unavailable');
}
async function prepareRide(host,d,people,route) {
  const [buyer,seller]=people;
  for(const actor of [buyer,seller])await host.connect(actor);
  return {buyer,seller,...route};
}
async function runRide(host,d,setup,summary) {
  const {buyer,seller,a,b,forward,reverse}=setup;
  const started=performance.now(),cells=[];
  const sync=async actor=>{
    const t=d.clk()>>>0;actor.player.c.ping(t);
    await actor.player.c.wait(m=>m.op===d.S2C.PONG&&m.clientTime===t,5000);
    check(actor.corrections===0&&actor.decodeErrors===0,'ride_wire_observations');
  };
  // Personal motorcycle is the shipped vehicleRef=0 path; it needs no claim.
  await host.state(seller,{state:4});await host.state(buyer,{state:0});await sync(seller);await sync(buyer);
  await host.action(buyer,d.ACTION.RIDE_ASK,seller.player.welcome.netId);
  const ask=await seller.player.c.wait(m=>m.op===d.S2C.EVENT&&m.type===d.EVENT.RIDE&&m.args[0]===d.RIDE_KIND.ASK,5000);
  await host.action(seller,d.ACTION.RIDE_ANSWER,ask.args[2],1);
  await buyer.player.c.wait(m=>m.op===d.S2C.EVENT&&m.type===d.EVENT.RIDE&&m.args[0]===d.RIDE_KIND.SEATED,5000);
  await host.state(buyer,{state:7});await sync(buyer);
  for(let i=0;i<3;i++){
    check(performance.now()-started<90*60000,'ride_budget');
    const destination=i%2===0?b:a,plan=i%2===0?forward:reverse;
    await host.state(seller);await host.state(buyer);await sync(seller);await sync(buyer);
    const order=await service(host,buyer,'start',{kind:'ride',sellerId:seller.id,target:{anchor_id:destination.id}});
    const stored=await host.db.one('SELECT quote_details,created_at FROM v2_service_order WHERE id=$1',[order.id]);
    const from=stored.quote_details.start;
    let observations=0,minSpacing=Infinity,last=performance.now(),x=seller.wire.x,z=seller.wire.z;
    for(const [px,pz]of plan.points.slice(1)){
      while(Math.hypot(px-x,pz-z)>.02){
        await sleep(100);
        const now=performance.now(),dt=(now-last)/1000,distance=Math.hypot(px-x,pz-z),step=Math.min(distance,8*dt);
        minSpacing=Math.min(minSpacing,now-last);last=now;
        x+=(px-x)*step/distance;z+=(pz-z)*step/distance;
        const yaw=Math.atan2(px-x,pz-z);
        await host.state(seller,{x,z,state:4,yaw,vx:0,vz:0});
        await host.state(buyer,{x,z,state:7,yaw,vx:0,vz:0});observations++;
      }
    }
    await sync(seller);await sync(buyer);
    // Read-only proof of the actual server-owned seat and accepted positions.
    const driver=host.app.get('sessions').byAccount.get(seller.id),passenger=host.app.get('sessions').byAccount.get(buyer.id);
    const seated=host.app.get('ride').cars.get(driver)?.seats.includes(passenger)===true;
    const travelled=Math.hypot(passenger.entity.x-from.x,passenger.entity.z-from.z);
    const destinationError=Math.hypot(passenger.entity.x-stored.quote_details.destination.x,passenger.entity.z-stored.quote_details.destination.z);
    check(seated&&travelled>=Math.max(150,.6*stored.quote_details.plannedDistanceM)&&destinationError<=40,'ride_geometry');
    const receipt=await complete(host,buyer,order,[buyer,seller]);check(receipt.counted&&receipt.sellerGets>0,'ride_payment');
    cells.push({counted:receipt.counted,seated,travelledM:travelled,plannedM:stored.quote_details.plannedDistanceM,
      destinationErrorM:destinationError,observations,minStateSpacingMs:minSpacing,seconds:receipt.seconds,sellerGets:receipt.sellerGets,
      buyerPays:receipt.buyerPays,freshDriverMs:host.app.nowMs()-driver.lastAcceptT,freshPassengerMs:host.app.nowMs()-passenger.lastAcceptT});
  }
  await host.state(seller);await host.state(buyer);await sync(seller);await sync(buyer);
  const quote=await service(host,buyer,'quote',{kind:'ride',sellerId:seller.id,target:{anchor_id:a.id}});
  check(quote.blocked==='pair_cap'&&quote.pairLeft===0,'ride_quote_cap');
  await unchanged(host,[buyer,seller],()=>service(host,buyer,'start',{kind:'ride',sellerId:seller.id,target:{anchor_id:a.id}},'pair_cap'));
  const counts=(await host.db.query(`SELECT kind,count(*)::int n FROM v2_service_log WHERE buyer_id=$1 AND seller_id=$2 AND counted GROUP BY kind`,[buyer.id,seller.id])).rows;
  check(counts.find(r=>r.kind==='ride')?.n===3&&counts.find(r=>r.kind==='fleet_rental')?.n===1,'service_independence');
  summary.controls.independence='PASS';
  summary.ride={status:'PASS',completed:3,capRefusal:'pair_cap',cells,wireCorrections:buyer.corrections+seller.corrections,
    decodeErrors:buyer.decodeErrors+seller.decodeErrors,elapsedMs:performance.now()-started};
}

const isMain=!!process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url);
if(isMain){
  try{
    const summary=await runSocialScenario(parseSocialArgs(process.argv.slice(2)));
    process.stdout.write(JSON.stringify({schema:summary.schema,status:summary.status,failures:summary.failures,
      capture:summary.capture,summary:path.resolve(process.argv[process.argv.indexOf('--out')+1])+'.summary.json'})+'\n');
    if(summary.status!=='GO')process.exitCode=1;
  }catch(error){process.stderr.write(safeError(error)+'\n');process.exitCode=1;}
}
