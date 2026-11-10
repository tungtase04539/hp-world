import assert from 'node:assert/strict';
import fs from 'node:fs';
import {gzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {createSoloServiceRecorder} from '../../../../js/v2/solo/service.js';
import {createLocalSoloStore} from '../../../../js/v2/solo/store.js';
import {rollCatches} from '../../../../js/shared/v2/jobs/service/fish_catch.js';
import {fixture,standalone,realSo,catchKey,soKey} from './helpers.mjs';

const output=process.argv[2];if(!output)throw Error('nx02_evidence_output_required');
fs.mkdirSync(output,{recursive:true});
const sha=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const summary=[];
for(const mode of ['shared','standalone']){
 const f=fixture(),p=f.finish(f.offer()),separate=standalone(),soStore=mode==='shared'?f.store:separate.store;
 const so=realSo(soStore,f.now);let confirmed=0,crash=true;
 const r=createSoloServiceRecorder({jobs:f.jobs,store:f.store,now:f.now,so:{...so,async confirm(...args){
  const value=await so.confirm(...args);if(value.ok)confirmed++;if(crash){crash=false;throw Error('crash_after_confirm_before_ack');}return value;
 }}});
 const before={task:f.store.get('v2.jobs4.account.solo'),wallet:f.store.get('v2.jobs4.pendingWallet'),events:structuredClone(f.events)};
 const interrupted=await r.syncSo();assert.equal(interrupted.ok,false);assert.equal(confirmed,1);
 const afterCrash={records:f.store.get(catchKey),so:await so.state()};r.dispose();
 const reload=createLocalSoloStore({storage:f.storage}),next=fixture({store:reload,storage:f.storage});next.setAt(f.now());
 const target=mode==='shared'?reload:standalone(separate.storage).store,backend=realSo(target,next.now);let replayCalls=0;
 const rr=createSoloServiceRecorder({jobs:next.jobs,store:reload,now:next.now,so:{...backend,async confirm(...args){replayCalls++;return backend.confirm(...args);}}});
 const recovered=await rr.syncSo(),noop=await rr.syncSo();assert.equal(recovered.ok,true);assert.equal(noop.confirmed,0);
 const receipts=reload.get(catchKey).accounts.solo,catches=Object.values(receipts.tasks).flat();
 const expected=rollCatches({task:p.offer.task,quality:p.result.quality});
 assert.equal(catches.length,expected.length);assert.equal(replayCalls,catches.length);
 assert.deepEqual(reload.get('v2.jobs4.account.solo'),before.task);assert.equal(reload.get('v2.jobs4.pendingWallet'),before.wallet);
 assert.equal(next.events.length,0);const soState=await backend.state();assert.equal(soState.ok,true);
 const artifact={mode,before,afterCrash,interrupted,recovered,noop,catches,receipts,soState,soPersisted:target.get(soKey)};
 fs.writeFileSync(output+'/'+mode+'-replay.json.gz',gzipSync(Buffer.from(JSON.stringify(artifact)),{mtime:0}));
 summary.push({mode,taskId:p.offer.taskId,money:p.result.money,xp:p.result.jobXp,quality:p.result.quality,
  shiftEvents:f.events.length,reloadEvents:next.events.length,pendingWallet:reload.get('v2.jobs4.pendingWallet'),
  catches:catches.length,rareCatches:catches.filter(c=>c.rare).length,replayCalls,
  ackCount:Object.values(receipts.soAcks).reduce((n,v)=>n+Object.keys(v).length,0),
  fishMaxG:soState.data.evidence.fishMaxG,soStateSha256:sha(soState),recordsSha256:sha(receipts),interrupted,recovered,noop});
}
assert.equal(summary[0].soStateSha256,summary[1].soStateSha256);assert.equal(summary[0].recordsSha256,summary[1].recordsSha256);
fs.writeFileSync(output+'/recovery-summary.json',JSON.stringify(summary,null,2)+'\n');
console.log(JSON.stringify(summary));
