// Deterministic replay of the real camera hook. CPU render cadence is not model time.
// node --import ./tests/net/register.mjs tools/qa/act1f_kite_settle.mjs [--base HEAD] [--out ...]
import {execFileSync} from 'node:child_process';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import path from 'node:path';
import {fixture} from '../../tests/helpers/act1_kite.mjs';
import {kiteWind} from '../../js/shared/kite.js';
import {launchKite,stepKite,kitePosition} from '../../js/hobby/kite_sim.js';
const arg=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
const base=arg('base','33d717d'),out=arg('out','/work/evidence/act1f/kite-initial.json');
const old=execFileSync('git',['show',base+':js/hobby/kite_world.js'],{encoding:'utf8'}).match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
const current=readFileSync(new URL('../../js/hobby/kite_world.js',import.meta.url),'utf8').match(/\/\/ @frame\r?\n  (function cameraFrame[\s\S]+?)\r?\n  \/\/ @endframe/)[1];
const runs=[];
for(const spot of ['square','cong_vien_pho_cau_binh_1'])for(const hour of [10,21])for(let run=0;run<3;run++){
 const fixtureName=`act1_kite_dt_${spot}_${hour}.json`,dt=JSON.parse(readFileSync(new URL('../../tests/fixtures/'+fixtureName,import.meta.url),'utf8')).dt;
 const pair={spot,hour,run,seed:1793481600000+run*100000,fixture:fixtureName};
 for(const [revision,body] of [['base',old],['final',current]]){
  const f=fixture(.6,{sourceTransform:()=>body}),s=f.session.state,w=f.session.wind;launchKite(s);let elapsed=0;const rows=[];
  // Advance to 6.5s with the identical recorded model dt on both sides.
  // The historical 1896/1896 count belongs to the RTX run, not this replay.
  for(let i=0;elapsed<6.5||i<158;i++){
   const step=dt[i%dt.length];elapsed+=step;kiteWind(pair.seed+elapsed*1000,{wind:.1},hour,0,w);
   stepKite(s,step,w.ms,0,0);kitePosition(s,w,{x:0,y:3.55,z:.42});
   const r=f.tick(step);rows.push({frame:i,ms:elapsed*1000,mode:s.mode,...r,q:f.view.quaternion.toArray(),avatarHeight:r.head[1]-r.foot[1]});
  }
  const q=rows.at(-1).q,angle=a=>2*Math.acos(Math.min(1,Math.abs(a.reduce((v,x,i)=>v+x*q[i],0))))*180/Math.PI;
  const settle=rows.find((r,i)=>rows.slice(i).every(x=>angle(x.q)<=1));
  const launch=rows.filter(r=>r.mode==='launch'),flight=rows.filter(r=>r.mode!=='launch');
  pair[revision]={settleMs:settle.ms,launchMax:Math.max(...launch.map(r=>r.angle)),flightMax:Math.max(...flight.map(r=>r.angle)),safe:launch.filter(r=>r.safe).length,total:launch.length,avatarMinRatio:Math.min(...rows.slice(0,30).map(r=>r.avatarHeight/rows[90].avatarHeight)),rows};
 }
 pair.deltaMs=pair.final.settleMs-pair.base.settleMs;runs.push(pair);
}
const summary={base,method:'Fixed wind epoch at launch; matched model-dt replay of ACT1 RTX traces. Real camera hook and kite model; empty obstacle fixture and hand anchor, not a live city rAF measurement.',runs,pass:runs.every(r=>r.deltaMs<=300&&r.final.launchMax<=8.000001&&r.final.flightMax<=6.000001&&r.final.safe===r.final.total)};
mkdirSync(path.dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(summary));
console.log(JSON.stringify({pass:summary.pass,runs:runs.map(({base,final,...r})=>({...r,base:base.settleMs,final:final.settleMs,safe:final.safe,launch:final.launchMax,flight:final.flightMax}))},null,2));
if(!summary.pass)process.exitCode=1;
