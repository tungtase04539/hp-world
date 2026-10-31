import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {buildRoadNet} from '../../js/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {OSM_SIGNALS,OSM_CROSSINGS,ROAD_MARK_EVIDENCE} from '../../js/roadmarks.js';
import {corridorPass} from '../../js/signal_corridors.js';
const net=buildRoadNet(ROADS_DT,{groundHeightNoDeck:()=>2,isWater:()=>false,R:1600,OSM_SIGNALS,OSM_CROSSINGS,MARKS:ROAD_MARK_EVIDENCE});
const {compoundBoxes}=await import('../../js/traffic_boxes.js');
const js=compoundBoxes(net.junctions).filter(j=>j.signal),arg=process.argv.indexOf('--baseline-root');
const legacy=arg>=0?await import(pathToFileURL(process.argv[arg+1].replaceAll('\\','/')+'/js/traffic_rules.js')):null;
const links=js.filter(j=>j.plan.coordination).map(j=>{
 const c=j.plan.coordination,p=js.find(x=>x.x===c.x&&x.z===c.z);
 const forward=corridorPass(p.plan,c.parentPhase,j.plan,c.phase,c.distance),backward=corridorPass(j.plan,c.phase,p.plan,c.parentPhase,c.distance);
 function baseline(a,aph,b,bph){
  const ad=a.plan.phases[aph].arms[0].d,bd=b.plan.phases[bph].arms[0].d,as={jx:a.x,jz:a.z,phase:Math.abs(ad[0])>=Math.abs(ad[1])?0:1},bs={jx:b.x,jz:b.z,phase:Math.abs(bd[0])>=Math.abs(bd[1])?0:1};
  let total=0,pass=0;for(let t=0;t<102;t+=.05)if(legacy.signalPhase(as,t).vehicle===2){total++;if(legacy.signalPhase(bs,t+c.distance/8).vehicle===2)pass++;}return pass/total;
 }
 return {from:[p.x,p.z],to:[j.x,j.z],distance:c.distance,forward,backward,baselineForward:legacy?baseline(p,c.parentPhase,j,c.phase):null,baselineBackward:legacy?baseline(j,c.phase,p,c.parentPhase):null};
});
const mean=links.reduce((s,l)=>s+l.forward+l.backward,0)/(2*links.length),baselineMean=legacy?links.reduce((s,l)=>s+l.baselineForward+l.baselineBackward,0)/(2*links.length):null;
const report={speed:8,links,mean,baselineMean,improvementPp:baselineMean===null?null:100*(mean-baselineMean),minimumDirection:Math.min(...links.flatMap(l=>[l.forward,l.backward]))};
console.log(JSON.stringify(report));
const out=process.argv.indexOf('--out');if(out>=0)fs.writeFileSync(process.argv[out+1],JSON.stringify(report,null,2));
if(links.some(l=>l.forward<.25||l.backward<.25)||baselineMean!==null&&mean<baselineMean+.15)process.exitCode=1;
