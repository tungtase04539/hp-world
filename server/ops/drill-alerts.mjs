// Offline fault injection through the application's actual alert dispatcher. No network delivery.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createAlerts} from '../src/alerts.js';
import {checkOperationalHealth} from './health-alerts.mjs';

const dir = path.resolve(process.argv[2] || 'phaseD/rel/ops-evidence');
fs.mkdirSync(dir, {recursive:true});
const file = path.join(dir, 'alerts.jsonl');
fs.writeFileSync(file, '');
let time = Date.now(), recovery = false;
const sink = async (_url, options) => {
  fs.appendFileSync(recovery ? path.join(dir,'alerts-recovery.jsonl') : file, JSON.stringify(JSON.parse(options.body))+'\n');
  return {ok:true};
};
const alerts = createAlerts({config:{env:'test',secrets:{telegramBotToken:'offline-fixture',telegramChatId:'offline-fixture'}},fetch:sink,now:()=>time});
const cases = {crash:'Server process unavailable',db:'Database query / deletion outbox unhealthy',storage:'Storage quota >=80%',disk:'Disk free <20%',tunnel:'Tunnel readiness failed',backup:'Encrypted backup integrity failed'};
const healthy={server:async()=>true,database:async()=>({ok:true,outboxOldestSeconds:0,outboxPending:0}),quota:async()=>({bytes:0,maxBytes:1000,objects:0,maxObjects:100}),disk:async()=>({freeBytes:20*1024**3,totalBytes:50*1024**3}),tunnel:async()=>true,backup:async()=>true};
assert.deepEqual(await checkOperationalHealth({probes:healthy,alerts}),[]);
const failures={crash:{server:async()=>false},db:{database:async()=>({ok:true,outboxOldestSeconds:301,outboxPending:1})},storage:{quota:async()=>({bytes:800,maxBytes:1000,objects:0,maxObjects:100})},disk:{disk:async()=>({freeBytes:6*1024**3,totalBytes:50*1024**3})},tunnel:{tunnel:async()=>false},backup:{backup:async()=>{throw new Error('GCM authentication failed');}}};
const result = [];
for (const [kind,text] of Object.entries(cases)) {
  const before = fs.readFileSync(file,'utf8').split('\n').filter(Boolean).length;
  for(let i=0;i<5;i++) await checkOperationalHealth({probes:{...healthy,...failures[kind]},alerts});
  const delivered = fs.readFileSync(file,'utf8').split('\n').filter(Boolean).length-before;
  result.push({kind,attempts:5,delivered,suppressed:5-delivered});
}
fs.writeFileSync(path.join(dir,'alerts-result.json'),JSON.stringify({scope:'Injected probe results through checkOperationalHealth + real createAlerts dispatcher; no live collector/scheduler or external delivery claim',result},null,2));
for(const r of result) assert.equal(r.delivered,1,`${r.kind} spam prevention`);
time += 60001;
recovery=true;
fs.writeFileSync(path.join(dir,'alerts-recovery.jsonl'),'');
assert.equal(await alerts.send('backup','Retry after cooldown'),true);
// After cooldown, a DB connectivity failure uses the same DB/outbox category.
assert.deepEqual(await checkOperationalHealth({probes:{...healthy,database:async()=>{throw new Error('DB unavailable');}},alerts}),[{kind:'db',sent:true}]);
console.log(JSON.stringify(result));
