// E15FU: measure the proposed lower head-lens levels; no runtime byte edits.
import fs from 'node:fs';
import path from 'node:path';
import {session,arg} from './browser.mjs';
const out=arg('out','/work/evidence/e15fu/tuning');
const coreSweep=process.argv.includes('--core-sweep');
const production=fs.readFileSync(path.join(path.resolve(arg('root',process.cwd())),'js/models_kit.js'),'utf8');
const fixture=path.join(out,'current_kit.js');
if(coreSweep) {
  fs.mkdirSync(out,{recursive:true});fs.writeFileSync(fixture,production);
  process.argv.push('--kit',fixture);
}
const s=await session(path.resolve(arg('root',process.cwd())),out,'/tools/qa/e15/bench.html');
try {
  await s.page.waitForFunction(()=>window.benchReady,null,{timeout:120000});
  const rows=[];
  const trials=coreSweep?[1,.9,.8,.7,.6,.5].map(coreScale=>({level:.15,coreScale})):[.30,.20,.18,.15,.10,.05,.025,.015,0].map(level=>({level,coreScale:1}));
  for(const {level,coreScale} of trials) {
    if(coreSweep) {
      const old='const optic = (points) => face(points.map(([u,v])=>[x+u*w,y+v*hL,z+facing*0.041]),core,head?0x7d848a:color,0.16);';
      if(!production.includes(old))throw Error('optic fixture anchor changed');
      const replacement=`const optic = (points) => {const scale=head?${coreScale}:1,cx=points.reduce((s,p)=>s+p[0],0)/points.length,cy=points.reduce((s,p)=>s+p[1],0)/points.length;face(points.map(([u,v])=>[x+(cx+(u-cx)*scale)*w,y+(cy+(v-cy)*scale)*hL,z+facing*0.041]),core,head?0x7d848a:color,0.16);};`;
      fs.writeFileSync(fixture,production.replace(old,replacement));
      await s.page.evaluate(()=>window.reloadProduction());
    }
    await s.page.evaluate(h=>window.setLampIntensities([[3.4,3.2,2.8],[h,h*28/30,h*24/30],[2.2,.08,.04],[.30,.010,.005]]),level);
    for(const type of ['sedan','truck','scooter'])for(const tier of [1,3]) {
      const row=await s.page.evaluate(o=>window.renderCase(o),{type,tier,night:1,parked:false,facing:1});
      const name=`h${level}_s${coreScale}_t${tier}_${type}`;
      fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(row.png.split(',')[1],'base64'));
      delete row.png; rows.push({...row,name,level,coreScale});
      fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(rows));
    }
  }
  s.log.cases=rows.length;
} finally { await s.close(); }
