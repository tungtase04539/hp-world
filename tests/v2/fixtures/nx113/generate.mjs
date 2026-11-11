// Deterministic synthetic receipts, never live measurements or owner price proposals.
import {createHash, createHmac} from 'node:crypto';
import fs from 'node:fs/promises';
import {parseV2BotLine, V2_BOT_LOG_SCHEMA} from '../../../../server/bots/v2_scenarios.mjs';

const hash = value => createHash('sha256').update(value).digest('hex');
const sums = () => ({walletRows:0, walletNet:0, walletGross:0, walletCost:0, passiveRows:0, passiveCredits:0});
const vn = ms => new Date(ms + 7 * 3600000).toISOString().replace('Z', '+07:00');

export function captureRows(options = {}) {
  const {runId = 'nx113_synthetic', seed = 113, passive = 30000, living = 20000,
    profiles = ['it', 'vua', 'cham', 'u18'], active = 100000, extras = false,
    source = 'job4_wage', passiveSource = 'shop4_passive', tickReport = false,
    livingSource = 'life_drink', opening = extras ? 40000000 : 0} = options;
  const key = hash('nx113_public_synthetic_key:' + runId);
  const hashes = Object.fromEntries(['serverSrc','shared','clientRules','content','legacyBots','dependencyLock','bootstrap']
    .map(name => [name,hash('synthetic_component:'+name)]));
  const pseudonym = (prefix, value) => prefix + createHmac('sha256', key).update(value).digest('hex').slice(0, prefix === 'a_' ? 24 : 32);
  const rows = [], totals = sums();
  const identity = {runId, seed, baseHash:hash('synthetic_base').slice(0,40), sourceHash:hash(JSON.stringify(hashes)),
    configHash:hash('synthetic_config'), harnessHash:hash('synthetic_harness')};
  const emit = (kind, values = {}) => {
    const sequence = rows.length, timeVn = vn(1794000000000 + sequence * 1000);
    const row = {...Object.fromEntries(V2_BOT_LOG_SCHEMA.fields.map(k => [k,null])),
      version:1, kind, ...identity, sequence, monotonicMs:sequence * 1000, timeVn, costs:[], ...values};
    // Every positive fixture row goes through the real public parser before use.
    rows.push(parseV2BotLine(JSON.stringify(row)));
    return row;
  };
  emit('run', {detail:{mode:'synthetic', actors:profiles.length, seconds:120, warmupSeconds:0,
    v2:1, scenarioSeed:seed, solver:'nx113_synthetic', serverSeedsControlled:true, warmupExcluded:true,
    captureEnabled:true, tickReport, node:'v24.21.0',legacyScenario:'smoke',hashes}});
  for (const [index, cohort] of profiles.entries()) {
    const actor = pseudonym('a_', 'actor:' + index), u18 = cohort === 'u18';
    const metadata = {actor, cohort, u18};
    const a = sums();
    let balance = opening, serial = 0;
    const openingBalance = balance;
    const wallet = (ledgerSource, net, extra = {}) => {
      const balanceBefore = balance; balance += net;
      emit('wallet', {...metadata, source:ledgerSource, net, gross:Math.max(0,net), passiveCredit:0,
        balanceBefore, balanceAfter:balance, costs:net < 0 ? [{source:ledgerSource,amount:-net}] : [],
        receipt:pseudonym('r_', index + ':wallet:' + serial++),
        committedAtVn:vn(1794000000000 + rows.length * 1000), ...extra});
      a.walletRows++; a.walletNet += net; a.walletGross += Math.max(0,net); a.walletCost += Math.max(0,-net);
    };
    wallet('start_money',150000);
    wallet(source,active,{job:'tra_da',rank:'tho',quality:1,group:'service',groupSize:1,activeS:600,durationS:600,
      capApplied:{requested:null,applied:active,limit:3500000,reduced:null}});
    emit('action',{...metadata,action:'finish',replay:true,refusal:'already_done',detail:{status:200,expectedRefusal:true}});
    wallet(livingSource,-living);
    if (extras) {wallet('front_buy',-30000000);wallet('front_refund',30000000);}
    const credited = cohort === 'cham' ? passive : 10000;
    emit('passive',{...metadata,source:passiveSource,bucket:'shop',gross:0,net:0,passiveCredit:credited,
      receipt:pseudonym('r_', index + ':passive'), committedAtVn:vn(1794000000000 + rows.length * 1000),
      capApplied:{requested:credited * 2,applied:credited,limit:null,reduced:credited > 0}});
    a.passiveRows++;a.passiveCredits+=credited;
    if(credited)wallet('v2_till',credited);
    emit('passive',{...metadata,source:'v2_till',bucket:'shop',gross:0,net:0,passiveCredit:0,
      receipt:pseudonym('r_', index + ':till_audit'),committedAtVn:vn(1794000000000 + rows.length * 1000)});
    a.passiveRows++;
    emit('reconciliation',{...metadata,detail:{...a,openingBalance,walletBalance:balance,ok:true}});
    for (const name of Object.keys(totals)) totals[name] += a[name];
  }
  if(tickReport)emit('tick',{detail:{tick:{count:2,p50:1,p99:2,max:2,samples:[1,2]},ccu:profiles.length}});
  const bytes = Buffer.byteLength(serialize(rows));
  emit('stop',{detail:{...totals,lines:rows.length,bytes,aborted:false,reconciliationOk:true,
    actorsConnected:profiles.length,serverErrors:0,botErrors:0,decodeErrors:0,connectFailures:0}});
  return rows;
}

export function serialize(rows) {
  return rows.map(row => JSON.stringify(parseV2BotLine(JSON.stringify(row)))).join('\n') + '\n';
}

// Negative cases mutate a parser-validated capture, keeping invalid bytes out of Git.
export async function writeCapture(file, options = {}, mutate = rows => rows) {
  const rows = mutate(captureRows(options));
  const text = typeof rows === 'string' ? rows : serialize(rows);
  await fs.writeFile(file,text,{flag:'wx'});
  return {file,rows,text};
}
