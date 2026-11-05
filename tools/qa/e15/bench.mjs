import fs from 'node:fs';import path from 'node:path';import {session,arg} from './browser.mjs';
const root=path.resolve(arg('root',process.cwd())),out=arg('out','/work/evidence/e15/bench-after');const s=await session(root,out,'/tools/qa/e15/bench.html');
try{await s.page.waitForFunction(()=>window.benchReady,null,{timeout:120000});const rows=[];
 for(const tier of [1,3])for(const type of ['sedan','hatch','suv','mpv','van','truck','scooter','underbone','bigscooter'])for(const facing of [1,-1])for(const [night,parked] of [[0,false],[1,false],[1,true]]){
  const row=await s.page.evaluate(o=>window.renderCase(o),{type,tier,facing,night,parked});const name=`t${tier}_${type}_${facing>0?'front':'rear'}_${night?'night':'day'}${parked?'_parked':''}`;
  fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(row.png.split(',')[1],'base64'));delete row.png;row.name=name;rows.push(row);fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify(rows));
 }
 s.log.cases=rows.length;s.log.differences='Fixed studio hemi/sun, no sky/env/fog/road, AO and MSAA off. T1 Lambert/direct, T3 Standard + game SceneAOPass + UnrealBloomPass(strength .6,radius .5,threshold 1.06/4) + game FinalPass. Exposure day 1/night 4; uNight 0/1. All cases in one page load.';
 console.log(JSON.stringify({out,cases:rows.length,errors:s.log.pageerrors}));
}finally{await s.close();}
