import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {certifyTour} from './ov7a_acceptance.mjs';
const out=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov8a2');
const read=file=>JSON.parse(fs.readFileSync(path.join(out,file),'utf8'));
const results=[];
const check=(name,fn)=>{try{results.push({name,status:'PASS',details:fn()});}catch(e){results.push({name,status:'FAIL',error:e.message});}};
check('both site builds, complete assets and production-image source match',()=>{
 const builds=read('build/build-ov8a2.json');assert.deepEqual(builds.map(b=>b.project),['phocang','haiphong3d']);
 assert.equal(builds[0].sha,builds[1].sha);
 for(const site of ['phocang','haiphong3d']){const scan=read('scan-'+site+'.json');assert.equal(scan.sha,builds[0].sha);assert.deepEqual(scan.missing,[]);assert.deepEqual(scan.failed,[]);assert.equal(scan.deferred.length,0);}
 const source=read('product-equivalence.json');assert.deepEqual(source.mismatches,[]);assert.deepEqual(source.changedProductFilesSincePagesBuild,[]);
 return {sha:builds[0].sha,image:source.imageId,files:Object.keys(source.sourceFiles).length};
});
check('phone full TOUR, queue101, reconnect, restart and durable stamps',()=>{
 const compose=read('phone/compose-result.json');
 assert.equal(compose.checks.finalTourProgressSurvivesRestart,true);
 assert.ok(read('phone/browser.json').some(c=>c.bareUrl?.online&&c.bareUrl.defaultServer==='wss://play.phocang.app'));
 return certifyTour({device:'phone',tour:read('phone/real-online-phone.json'),progress:read('phone/progress-after-restart.json'),compose,browser:read('phone/browser.json')});
});
check('talent immediate choose/learn/respec with real touch',()=>{
 const e=read('talents/talents.json');assert.equal(e.status,'PASS');assert.equal(e.clients.length,4);
 for(const c of e.clients){assert.equal(c.immediatePreview,true);assert.equal(c.previewRemoved,true);assert.equal(c.charges,1);}
 assert.equal(e.clients.filter(c=>c.mobile&&c.input==='touch').length,2);
 return e.clients;
});
check('four money uses and wheel on touch',()=>{
 const e=read('places/world-wallet.json');assert.equal(e.status,'PASS');assert.equal(e.mobile,true);assert.equal(e.input,'touch');
 for(const action of ['buy','equip','rent','upgrade','spin'])assert.ok(e.transactions.some(t=>t.request.action===action));
 assert.equal(e.peerReceivedOutfit32,true);assert.equal(e.replayedExactlyOnce,true);return {transactions:e.transactions.length,client:e.client};
});
check('63 live optional quests and restart',()=>{
 const e=read('content/optional-ui.json');assert.equal(e.status,'PASS');assert.equal(e.restartPreservesAll63,true);
 assert.equal(e.clients.reduce((n,c)=>n+c.quests.length,0),63);assert.equal(e.clients.filter(c=>c.mobile).length,2);
 return e.clients.map(c=>({family:c.family,quests:c.quests.length,mobile:c.mobile,language:c.language}));
});
check('20 phone apps per client and offline PWA',()=>{
 const e=read('places/phone-apps.json');assert.equal(e.status,'PASS');assert.equal(e.clients.length,4);
 for(const c of e.clients){assert.equal(c.status,'PASS');assert.ok(c.apps.length>=20);}
 assert.equal(e.pwa.offlineHeavyAsset,true);return {clients:4,apps:e.clients.map(c=>c.apps.length),pwa:e.pwa};
});
check('five experiences and shared interior',()=>{
 const e=read('places/browser.json');assert.equal(e.status,'PASS');assert.deepEqual(e.errors,[]);
 assert.equal(new Set(e.flows.map(f=>f.kind)).size,5);assert.equal(new Set(e.clients.map(c=>c.roomId)).size,1);
 return {experiences:e.flows.map(f=>f.kind),clients:e.clients.length};
});
for(const mode of ['phone','talents','places','content'])check(mode+' Compose cleanup',()=>{
 const e=read(mode+'/compose-result.json');assert.equal(e.status,'PASS');assert.equal(e.cleaned,true);return {capacity:e.capacity,cleaned:e.cleaned};
});
check('all automated gates',()=>{
 const e=read('gates/results.json');assert.equal(e.length,14);for(const r of e)assert.equal(r.exit,0,r.name);return e.map(r=>({name:r.name,exit:r.exit}));
});
check('owned local resources cleaned',()=>{
 const e=read('cleanup-final.json');assert.deepEqual(e.listeners,[]);assert.deepEqual(e.containers,[]);assert.deepEqual(e.remainingOwnedProcesses,[]);assert.equal(e.verified,true);return e;
});
const result={at:new Date().toISOString(),scope:'OV8-A2 local phone/content certification; other assigned sections have separate verdicts',results,status:results.every(r=>r.status==='PASS')?'GO-ONLINE':'NO-GO-ONLINE'};
fs.writeFileSync(path.join(out,'certification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='GO-ONLINE'?0:1;
