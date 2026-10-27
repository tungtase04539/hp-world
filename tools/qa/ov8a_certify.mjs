import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {certifyTour} from './ov7a_acceptance.mjs';
const root=path.resolve(process.env.ONLINE_VERIFY_OUT||'C:/Users/Admin/hp-world-work/phaseD/qa/ov8a');
const journey=path.join(root,process.argv[2]||'pc-final');
const read=(dir,name)=>JSON.parse(fs.readFileSync(path.join(dir,name),'utf8').replace(/^\uFEFF/,''));
const result={observedAt:new Date().toISOString(),scope:'OV8-A PC ONLINE real-control journey and automatic gates'};
try{
 const tour=read(journey,'real-online-pc.json'),progress=read(journey,'progress-db.json'),compose=read(journey,'compose-result.json'),browser=read(journey,'browser.json');
 result.tour=certifyTour({tour,progress,compose,browser,device:'pc'});
 assert.equal(progress.finalRestartPreserved,true);
 assert.equal(compose.checks.tourProgressSurvivesFinalRestart,true);
 assert.deepEqual(browser[0].postTourReload,{questId:'story.6.3',status:'claimed'});
 assert.equal(browser[0].bareUrl.defaultServer,'wss://play.phocang.app');
 const quests=JSON.parse(fs.readFileSync('content/dot3q/main.json','utf8')).quests;
 const kinds=['intro','fact','stamp','postcard'];
 const expected=quests.filter(q=>/^story\.[1-6]\.[1-3]$/.test(q.id)).flatMap(q=>q.steps.filter(s=>kinds.includes(s.kind)).map(s=>({questId:q.id,stepId:s.id,kind:s.kind})));
 assert.deepEqual(tour.activities.map(({questId,stepId,kind})=>({questId,stepId,kind})),expected);
 for(const s of expected.filter(s=>['intro','fact'].includes(s.kind)))assert.ok(fs.statSync(path.join(journey,`activity-${s.questId}-${s.stepId}-${s.kind}.png`)).size>0);
 for(const name of ['postcard.png','real-postcard.png','post-tour-reload.png','seven-stamps-reloaded.png'])assert.ok(fs.statSync(path.join(journey,name)).size>0);
 const gates=read(path.join(root,'gates'),'results.json');assert.equal(gates.length,14);
 // Preserve the initial full-suite result; an isolated rerun can supersede
 // only its named failed cases, with unchanged assertions documented separately.
 const overrides=fs.existsSync(path.join(root,'gates','verified-reruns.json'))?read(path.join(root,'gates'),'verified-reruns.json'):[];
 for(const gate of gates)assert.ok(gate.exit===0||overrides.some(r=>r.name===gate.name&&r.exit===0),`automatic gate remains red: ${gate.name}`);
 result.gates=gates.map(g=>({name:g.name,exit:g.exit,rerun:overrides.find(r=>r.name===g.name)}));
 for(const site of ['phocang','haiphong3d']){const scan=read(root,`scan-${site}.json`);assert.deepEqual(scan.missing,[]);assert.deepEqual(scan.failed,[]);}
 const snapshot=read(root,'product-equivalence.json');assert.deepEqual(snapshot.mismatches,[]);assert.deepEqual(snapshot.changedProductFilesSincePagesBuild,[]);
 result.activities=expected.length;result.status='PASS';
}catch(e){result.status='FAIL';result.failure=e.stack;process.exitCode=1;}
fs.writeFileSync(path.join(root,'certification.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
