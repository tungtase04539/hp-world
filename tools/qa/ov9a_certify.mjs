import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {certifyTour} from './ov7a_acceptance.mjs';
const root=path.resolve(process.env.OV9A_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov9a');
const journey=path.join(root,process.argv[2]||'pc-final');
const read=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8'));
const result={observedAt:new Date().toISOString(),scope:'OV9-A: three PC online requirements only',journey,checks:[]};
const check=(name,fn)=>{try{result.checks.push({name,status:'PASS',details:fn()});}catch(e){result.checks.push({name,status:'FAIL',error:e.stack});}};
check('single continuous real-control TOUR, exact 18 scenes / 7 stamps / postcard / <=33 minutes',()=>{
 const tour=read(journey,'real-online-pc.json'),progress=read(journey,'progress-db.json'),compose=read(journey,'compose-result.json'),browser=read(journey,'browser.json');
 const details=certifyTour({tour,progress,compose,browser,device:'pc'});
 assert.equal(progress.finalRestartPreserved,true);assert.equal(compose.checks.finalTourProgressSurvivesRestart,true);
 assert.deepEqual(browser[0].postTourReload,{questId:'story.6.3',status:'claimed'});
 const quests=JSON.parse(fs.readFileSync('content/dot3q/main.json','utf8')).quests;
 const expected=quests.filter(q=>/^story\.[1-6]\.[1-3]$/.test(q.id)).flatMap(q=>q.steps.filter(s=>['intro','fact','stamp','postcard'].includes(s.kind)).map(s=>({questId:q.id,stepId:s.id,kind:s.kind})));
 assert.deepEqual(tour.activities.map(({questId,stepId,kind})=>({questId,stepId,kind})),expected);
 for(const s of expected.filter(s=>['intro','fact'].includes(s.kind)))assert.ok(fs.statSync(path.join(journey,`activity-${s.questId}-${s.stepId}-${s.kind}.png`)).size>0);
 for(const file of ['postcard.png','real-postcard.png','post-tour-reload.png','seven-stamps-reloaded.png'])assert.ok(fs.statSync(path.join(journey,file)).size>0);
 return {...details,activities:expected.length};
});
check('mid-tour restart/reload retains progress, selected notebook and exact stamp set',()=>{
 const b=read(journey,'browser.json')[0];assert.equal(b.midTourNotebookAndStampsPreserved,true);
 assert.deepEqual(b.midTourAfter,b.midTourBefore);assert.ok(b.midTourAfter.progress.length>=6);assert.ok(b.midTourAfter.stamps.length>=3);
 for(const file of ['mid-tour-stamps-reloaded.png','mid-tour-restart.png'])assert.ok(fs.statSync(path.join(journey,file)).size>0);
 return b.midTourAfter;
});
check('fresh online account completes chapter 1 and opens its first Experience card',()=>{
 const b=read(journey,'browser.json')[0];assert.equal(b.connected,true);assert.equal(b.bareUrl.defaultServer,'wss://play.phocang.app');
 assert.equal(b.coldEntryWithoutPreTourReload,true);
 assert.equal(b.newcomer.online,true);assert.equal(b.newcomer.chapter1Claimed,true);assert.ok(b.newcomer.details.includes('Chỉ đường'));
 assert.deepEqual(b.newcomer.activity,{point:'opera-tea',status:200,ok:true,tried:'cafe-opera'});
 assert.ok(fs.statSync(path.join(journey,'newcomer-first-activity.png')).size>0);
 assert.ok(fs.statSync(path.join(journey,'newcomer-first-experience.png')).size>0);return b.newcomer;
});
check('Pages and production image match the final product source',()=>{
 const snapshot=read(root,'product-equivalence.json');assert.deepEqual(snapshot.mismatches,[]);assert.deepEqual(snapshot.changedProductFilesSincePagesBuild,[]);
 assert.equal(snapshot.build[0].sha,snapshot.build[1].sha);return {buildSha:snapshot.build[0].sha,image:snapshot.imageId};
});
check('artifact HTTP remains owned for the whole run and closes cleanly',()=>{
 const host=read(journey,'http-result.json');assert.equal(host.closed,true);assert.equal(host.port,13720);assert.equal(host.bind,'127.0.0.1');assert.ok(host.requests.length>100);
 assert.deepEqual(host.requests.filter(r=>r.status!==200),[]);return {requests:host.requests.length,started:host.started,finished:host.finished,closed:true};
});
result.status=result.checks.every(c=>c.status==='PASS')?'GO-ONLINE':'NO-GO-ONLINE';
fs.writeFileSync(path.join(root,'certification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result,null,2));
if(result.status!=='GO-ONLINE')process.exitCode=1;
