import fs from 'node:fs';import path from 'node:path';import {createHash} from 'node:crypto';import {session,sleep,arg} from './browser.mjs';
const root=path.resolve(arg('root',process.cwd())),out=arg('out','/work/evidence/e15/bench-after'),base=JSON.parse(fs.readFileSync(arg('base','/work/evidence/e15/bench-base/metrics.json'),'utf8'));
const key=o=>[o.type,o.tier,o.night,o.parked,o.facing].join('/'),bm=new Map(base.map(o=>[key(o),o]));
const s=await session(root,out,'/tools/qa/e15/bench.html');
try{
 await s.page.waitForFunction(()=>window.benchReady,null,{timeout:120000});
 const candidates=[[[3.4,3.2,2.8],[1.2,1.15,1],[2.2,.08,.04],[.75,.03,.02]],[[3.4,3.2,2.8],[.08,.075,.065],[2.2,.08,.04],[.05,.002,.001]],[[1.6,1.5,1.35],[.06,.055,.045],[2.2,.08,.04],[.035,.0014,.0009]],[[1.25,1.18,1.05],[.025,.023,.020],[1.8,.07,.04],[.020,.0008,.0005]],[[1,.95,.84],[.01,.009,.008],[1.8,.07,.04],[.01,.0004,.0003]],[[1.6,1.5,1.35],[.005,.0045,.004],[2.2,.08,.04],[.005,.0002,.00015]]];
 const trials=[];let chosen=null;
 for(const values of candidates){await s.page.evaluate(v=>window.setLampIntensities(v),values);const rows=[];
  for(const tier of [1,3])for(const type of ['sedan','hatch','suv','mpv','van','truck','scooter','underbone','bigscooter'])for(const facing of [1,-1]){
   const row=await s.page.evaluate(o=>window.renderCase(o),{type,tier,facing,night:1,parked:false});delete row.png;
   row.comparison=row.rois.map((r,i)=>({core:r.core.mean,base:bm.get(key(row)).rois[i].lens.mean,ratio:r.core.mean/r.surround.mean,pass:r.core.mean>=bm.get(key(row)).rois[i].lens.mean&&r.core.mean>=r.surround.mean*1.3}));rows.push(row);
  }
  const failed=rows.flatMap(r=>r.comparison.filter(c=>!c.pass).map(c=>({type:r.type,tier:r.tier,facing:r.facing,...c})));trials.push({values,failed,rows});fs.writeFileSync('/work/evidence/e15/lamp_tuning.json',JSON.stringify(trials));console.log(JSON.stringify({values,failed:failed.length,first:failed.slice(0,3)}));
  if(!failed.length){chosen=values;break;}
 }
 fs.writeFileSync('/work/evidence/e15/lamp_chosen.json',JSON.stringify({values:chosen,trials:trials.length}));
 // Parent applies the measured choice and refreshes literal pins before this final run.
 while(!fs.existsSync('/work/evidence/e15/bench-verify.ready'))await sleep(10000);
 let rows=[];
 while(true){
 await s.page.evaluate(()=>window.reloadProduction());rows=[];
 for(const tier of [1,3])for(const type of ['sedan','hatch','suv','mpv','van','truck','scooter','underbone','bigscooter'])for(const facing of [1,-1])for(const [night,parked] of [[0,false],[1,false],[1,true]]){
  const row=await s.page.evaluate(o=>window.renderCase(o),{type,tier,facing,night,parked});const name=`t${tier}_${type}_${facing>0?'front':'rear'}_${night?'night':'day'}${parked?'_parked':''}`;
  fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(row.png.split(',')[1],'base64'));delete row.png;row.name=name;rows.push(row);fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(rows));
 }
 fs.writeFileSync('/work/evidence/e15/bench-final-rendered','ready');
 while(!fs.existsSync('/work/evidence/e15/bench-finish.ready')&&!fs.existsSync('/work/evidence/e15/bench-rerender.ready'))await sleep(5000);
 if(fs.existsSync('/work/evidence/e15/bench-rerender.ready')){fs.unlinkSync('/work/evidence/e15/bench-rerender.ready');fs.unlinkSync('/work/evidence/e15/bench-final-rendered');continue;}break;
 }
 s.log.cases=rows.length;s.log.sourceSHA256=createHash('sha256').update(fs.readFileSync(root+'/js/models_kit.js')).digest('hex');s.log.calibrationTrials=trials.length;s.log.differences='Studio lighting: day hemi .75/key 2, night hemi .018/key 0; no sky/env/fog. Game kit material, T1 Lambert/direct, T3 Standard + SceneAOPass(AO off/MSAA off) + UnrealBloomPass(.6,.5,1.06/4) + FinalPass; exposure 1/4. One page load, final code re-imported after calibration.';
}finally{await s.close();fs.writeFileSync('/work/evidence/e15/bench-after.done','done');}
