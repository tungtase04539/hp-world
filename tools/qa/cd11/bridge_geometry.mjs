// Reproduce buildWorld's road-only dependencies without loading assets/workers.
import fs from 'node:fs';
import zlib from 'node:zlib';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {Scene,Raycaster,Vector3} from 'three';
import {displayHashes,objectHash} from '../cd10/geometry_hash.mjs';
const [root,out,seconds='0',previousGeometry]=process.argv.slice(2),url=pathToFileURL(root+'/js/').href;
const [m,t,marks,sidewalks,{buildRoadNet},{buildBridges,makeDeckIndex},{trimRoadEnds,deckRoads},xs]=await Promise.all(
  ['mapdata','terrain','roadmarks','sidewalks','roadnet','bridges','roadgraph','xsection'].map(name=>import(url+name+'.js')));
const decks=makeDeckIndex(m.BRIDGE_WAYS),deckRI=new Set(m.BRIDGE_WAYS.filter(b=>b.kind==='deck').flatMap(b=>b.ri));
const lowDeck=(x,z)=>{const y=decks.topAt(x,z,.6),g=t.groundHeight(x,z);return y>g+.5&&y-g<5.5;};
const roads=trimRoadEnds(m.ROADS_DT,lowDeck,ri=>t.ELEVATED_RI.has(ri)).roads;
function deckGapAt(ri,x,z){
  for(const b of m.BRIDGE_WAYS){
    if(b.kind!=='deck'||!b.ri.includes(ri))continue;
    for(let i=b.i0??0;i<(b.i1??b.pts.length-1);i++){
      const a=b.pts[i],c=b.pts[i+1],dx=c[0]-a[0],dz=c[1]-a[1],L=dx*dx+dz*dz;if(!L)continue;
      const f=((x-a[0])*dx+(z-a[1])*dz)/L;
      if(f>=0&&f<=1&&Math.hypot(x-a[0]-dx*f,z-a[1]-dz*f)<4)return true;
    }
  }return false;
}
const deps={groundHeightNoDeck:t.groundHeightNoDeck,groundHeight:t.groundHeight,isWater:t.isWater,LAND_H:2,R:1600,T:450,
  MEDIANS:m.MEDIANS,bridges:t.BRIDGES.slice(1),trafficRoads:deckRoads(roads,m.BRIDGE_WAYS,{roadTop:.11}),deckGapAt,
  skipWay:ri=>t.ELEVATED_RI.has(ri)&&!deckRI.has(ri),swTypeOf:ri=>sidewalks.SIDEWALK_BY_ROAD[ri]||sidewalks.SIDEWALK_DEFAULT,
  MARKS:marks.ROAD_MARK_EVIDENCE,LABELS:marks.ROAD_MARK_LABELS,OSM_SIGNALS:marks.OSM_SIGNALS,OSM_CROSSINGS:marks.OSM_CROSSINGS,
  PAVE:marks.ROAD_PAVE_EVIDENCE,MARK_DEFAULT:marks.ROAD_MARK_DEFAULT,PARKS:t.PARKS};
const before=buildRoadNet(roads,deps),after=buildRoadNet(roads,{...deps,bridgeWays:m.BRIDGE_WAYS});
const bh=displayHashes(before),ah=displayHashes(after),changed=[];
const scene=new Scene();buildBridges(scene,{ways:m.BRIDGE_WAYS.filter(b=>b.kind==='deck'),groundHeightNoDeck:t.groundHeightNoDeck,isWater:t.isWater,hw:xs.roadHW,sw:xs.sidewalkW});
scene.updateMatrixWorld(true);const pavement=scene.getObjectByName('bridge_group_walk');
const ray=new Raycaster(new Vector3(),new Vector3(0,-1,0));
for(const pole of after.signals){
  const old=before.signals.find(s=>s.entry===pole.entry);if(objectHash(old)===objectHash(pole))continue;
  const line=after.signalLines.find(l=>l.ref===pole.entry),samples=[];
  for(let i=-1;i<72;i++){
    const x=pole.x+(i<0?0:.55*Math.cos(i*Math.PI/36)),z=pole.z+(i<0?0:.55*Math.sin(i*Math.PI/36));
    ray.ray.origin.set(x,20,z);const hit=ray.intersectObject(pavement,false)[0];
    samples.push({x,z,y:hit?.point.y??null});
  }
  changed.push({ref:pole.entry,ri:pole.ri,line:[line.x,line.z],before:{x:old.x,z:old.z,y:old.y,distance:Math.hypot(old.x-line.x,old.z-line.z)},
    after:{x:pole.x,z:pole.z,y:pole.y,distance:Math.hypot(pole.x-line.x,pole.z-line.z)},samples});
}
const data={root,scope:'Actual world road inputs; assets/workers are not imported',changed,beforeHashes:bh,afterHashes:ah,
  controlsEqual:objectHash([...before.trafficContext.junctionControl.controls])===objectHash([...after.trafficContext.junctionControl.controls]),
  signalCounts:[before.signals.length,after.signals.length],worldWired:/bridgeWays:\s*BRIDGE_WAYS/.test(fs.readFileSync(root+'/js/world.js','utf8'))};
if(+seconds>0){
  const [{createTraffic},{setTrafficClock,vehicleHalfLength}]=await Promise.all([import(url+'traffic.js'),import(url+'traffic_rules.js')]);
  const prior=previousGeometry?JSON.parse(zlib.gunzipSync(fs.readFileSync(previousGeometry))):null;
  const probes=changed.flatMap(r=>[
    {name:'final',ref:r.ref,...r.after},
    ...(prior?[{name:'first-supported-proposal',ref:r.ref,...prior.changed.find(p=>p.ref===r.ref).after}]:[])
  ]).map(p=>({...p,samples:0,overlaps:0,minimumClearance:null,vehicles:new Set(),events:[]}));
  const traffic=createTraffic(new Scene(),{roadNet:after,trafficRoads:()=>deps.trafficRoads,
    groundHeight:t.groundHeight,footSurfaceY:(x,z,y)=>Math.max(t.groundHeight(x,z),decks.yAt(x,z,y))});
  let now=0;setTrafficClock(()=>now*1000);
  const player={x:-487,z:-481,y:100};
  for(let frame=0;frame<+seconds*20;frame++){
    now=frame*.05;traffic.update(.05,now,player);
    for(const a of traffic.agents){
      if(a.type==='walk'||Math.abs((a.y??2)-2.25)>1)continue;
      for(const p of probes){
        const dx=p.x-a.x,dz=p.z-a.z;if(Math.hypot(dx,dz)>8)continue;
        const longitudinal=dx*Math.sin(a.h)+dz*Math.cos(a.h),lateral=dx*Math.cos(a.h)-dz*Math.sin(a.h);
        const clearance=Math.hypot(Math.max(0,Math.abs(longitudinal)-vehicleHalfLength(a)),Math.max(0,Math.abs(lateral)-(a._bodyW??(a.type==='car'?1:.48))))-.18;
        p.samples++;p.vehicles.add(a.audioId);p.minimumClearance=Math.min(p.minimumClearance??Infinity,clearance);
        if(clearance<0){p.overlaps++;if(p.events.length<32)p.events.push({time:now,id:a.audioId,type:a.type,e:a.e,x:a.x,z:a.z,h:a.h,clearance});}
      }
    }
  }
  data.motion={seconds:+seconds,dt:.05,seed:+process.env.CD8_HARNESS_SEED,tier:+process.env.HP_TIER,
    scope:'Observed vehicle OBB versus the ordinary 18 cm pole base; no GPU or FPS claim',
    probes:probes.map(({vehicles,...p})=>({...p,vehicles:vehicles.size}))};
}
fs.writeFileSync(out,zlib.gzipSync(JSON.stringify(data)));
assert.equal(bh.roadBatches,ah.roadBatches);assert.equal(bh.signalLines,ah.signalLines);assert.ok(data.controlsEqual);
assert.equal(before.signals.length,after.signals.length);assert.ok(changed.length>0);assert.ok(data.worldWired);
for(const row of changed){assert.ok(row.after.distance<row.before.distance);assert.ok(row.samples.every(p=>p.y!==null&&Math.abs(p.y-row.after.y)<.15));}
if(data.motion)for(const p of data.motion.probes.filter(p=>p.name==='final'))assert.equal(p.overlaps,0,'final pole intersects an observed vehicle body');
console.log(JSON.stringify({changed:changed.map(({samples,...r})=>r),controlsEqual:data.controlsEqual,signalCounts:data.signalCounts}));
