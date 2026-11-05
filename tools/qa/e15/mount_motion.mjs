// node --import tests/net/register.mjs --import tools/qa/traffic_cd8_seed_register.mjs tools/qa/e15/mount_motion.mjs <root> <out> [seconds]
import fs from 'node:fs';import zlib from 'node:zlib';import {pathToFileURL} from 'node:url';import {Scene} from 'three';
import {realNetwork} from './network.mjs';import {candidates,roadTriangles,roadAt} from './mount_candidates.mjs';
const [root,out,seconds='600']=process.argv.slice(2),{net,m,t,decks,deps}=await realNetwork(root),url=pathToFileURL(root+'/js/').href;
const [{createTraffic},{setTrafficClock,vehicleHalfLength}]=await Promise.all([import(url+'traffic.js'),import(url+'traffic_rules.js')]);
const tris=roadTriangles(net),rows=candidates(net,m.BRIDGE_WAYS).map(p=>({...p,roadAtClamp:roadAt(tris,p.x,p.z),samples:0,overlaps:0,pointOverlaps:0,minimumClearance:null,minimumPointClearance:null,vehicles:new Set(),events:[]}));
const traffic=createTraffic(new Scene(),{roadNet:net,trafficRoads:()=>deps.trafficRoads,groundHeight:t.groundHeight,footSurfaceY:(x,z,y)=>Math.max(t.groundHeight(x,z),decks.yAt(x,z,y))});
let now=0;setTrafficClock(()=>now*1000);const player={x:-487,z:-481,y:100};
const pointDistance=(p,a)=>{const dx=p.x-a.x,dz=p.z-a.z,along=dx*Math.sin(a.h)+dz*Math.cos(a.h),across=dx*Math.cos(a.h)-dz*Math.sin(a.h);return Math.hypot(Math.max(0,Math.abs(along)-vehicleHalfLength(a)),Math.max(0,Math.abs(across)-(a._bodyW??(a.type==='car'?1:.48))))-.18;};
for(let frame=0;frame<+seconds*20;frame++){
 now=frame*.05;traffic.update(.05,now,player);
 for(const a of traffic.agents){if(a.type==='walk'||Math.abs((a.y??2)-2.25)>1||Math.hypot(a.x+487,a.z+481)>24)continue;
  for(const p of rows){if(Math.hypot(p.x-a.x,p.z-a.z)>8)continue;
   const point=pointDistance(p,a);let clear=Infinity;
   // Test corners, edge midpoints and centre; record the clamp centre separately to prove
   // impossibility without relying on a conservative enclosing circle.
   for(const part of p.parts)for(let ia=-1;ia<=1;ia++)for(let ib=-1;ib<=1;ib++)clear=Math.min(clear,pointDistance({x:part.x+p.tx*ia*part.halfAlong+p.nx*ib*part.halfAcross,z:part.z+p.tz*ia*part.halfAlong+p.nz*ib*part.halfAcross},a));
   p.samples++;p.vehicles.add(a.audioId);p.minimumClearance=Math.min(p.minimumClearance??Infinity,clear);p.minimumPointClearance=Math.min(p.minimumPointClearance??Infinity,point);
   if(point<0)p.pointOverlaps++;
   if(clear<0){p.overlaps++;if(p.events.length<4)p.events.push({time:now,id:a.audioId,type:a.type,kind:a.kind,e:a.e,x:a.x,z:a.z,h:a.h,halfLength:vehicleHalfLength(a),halfWidth:a._bodyW??(a.type==='car'?1:.48),clearance:clear,pointClearance:point});}
  }
 }
}
const result={root,seed:+process.env.CD8_HARNESS_SEED,tier:+process.env.HP_TIER,seconds:+seconds,dt:.05,player,rule:'CD11 vehicle OBB plus 0.18m; actual lower-part points and clamp centre; no simulation edits',candidateCount:rows.length,rows:rows.map(({vehicles,...p})=>({...p,vehicles:vehicles.size}))};
fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(result)));
console.log(JSON.stringify({seed:result.seed,tier:result.tier,candidates:rows.length,roadFace:rows.filter(p=>p.roadAtClamp).length,safe:rows.filter(p=>p.samples&&p.overlaps===0).length,pointSafe:rows.filter(p=>p.samples&&p.pointOverlaps===0).length,minimum:Math.min(...rows.map(p=>p.minimumClearance??Infinity))}));
