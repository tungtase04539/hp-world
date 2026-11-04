// Deterministic integration probe through createTraffic/update, with real geometry.
import {Scene} from 'three';
import {createTraffic} from '../../../js/traffic.js';
import {ROADS_DT} from '../../../js/mapdata.js';
import {setTrafficClock} from '../../../js/traffic_rules.js';
import {lanePoint} from '../../../js/traffic_path.js';
import {crossingFixture} from './cd12a_fixture.mjs';
import {writeGzip} from '../traffic_cd8_stream.mjs';

const rows=[];
for(const mouth of [false,true]){
  const f=crossingFixture([-211,116],mouth?37859174:1414670492,mouth?[1,0]:[-1,0]);
  const net={junctions:[...f.jc.state.keys()],trafficContext:{roads:ROADS_DT,radius:1588,graph:f.graph,junctionControl:f.jc}};
  const t=createTraffic(new Scene(),{groundHeight:()=>2,footSurfaceY:()=>2,roadNet:net,trafficRoads:()=>ROADS_DT});
  const a=t.agents.find(a=>a.type==='walk');if(!a)throw Error('No walker');
  const state={...f.a,side:mouth?1:-1,latCur:mouth?7.45:-7.45,s:mouth?f.e.L-10.9:f.c.stop+2.6,
    lim:1.1,vmax:1.1,v:1.1,pk:0,avoid:0,avT:0,stopAt:Infinity,curveStopAt:Infinity,leader:null,
    progressAt:0,replanAt:0,stationary:0,kill:false,crossDone:mouth};
  Object.assign(a,state);const p={};lanePoint(f.e,a.dir,a.s,a.latCur,p);a.x=p.x;a.z=p.z;
  f.jc.ownersTowards=()=>true;
  let now=0;setTrafficClock(()=>now*1000);const player={x:-211,z:116,y:100};
  const row={mouth,firstMotion:null,maxWait:0,events:[],start:[a.x,a.z]};rows.push(row);
  let at=null,oldRoute=a.next.e;
  for(let frame=0;frame<1500;frame++){
    now=47.1+frame*.05;
    for(const other of t.agents)if(other!==a)other.kill=true;
    t.agents.splice(0,t.agents.length,a);t.update(.05,now,player);
    if(a.v<=.05&&!a.crossing&&!a.mouthCross){at??=now;row.maxWait=Math.max(row.maxWait,now-at);}
    else{if(at!==null)row.firstMotion??=now;at=null;}
    if(a.next?.e!==oldRoute){row.events.push({now,e:a.e,dir:a.dir,s:a.s,next:a.next,stationary:a.stationary,replanAt:a.replanAt});oldRoute=a.next?.e;}
  }
  row.end={x:a.x,z:a.z,v:a.v,e:a.e,dir:a.dir,crossing:!!a.crossing,mouthCross:!!a.mouthCross};
  f.dispose();
}
await writeGzip(process.argv[2],rows);console.log(JSON.stringify(rows));
