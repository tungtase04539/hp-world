import fs from 'node:fs';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {Scene,PerspectiveCamera} from 'three';
import {canonical,sha} from './canonical.mjs';
import {stateDigest} from './state_digest.mjs';
const [root,out,stepsRaw,dtRaw]=process.argv.slice(2),steps=+stepsRaw,dt=+dtRaw;
const at=file=>pathToFileURL(path.join(root,file)).href;
const {roadDeps}=await import(at('tools/gen_cityx.mjs'));
const {buildRoadNet}=await import(at('js/roadnet.js'));
const {deckRoads}=await import(at('js/roadgraph.js'));
const {BRIDGE_WAYS}=await import(at('js/mapdata.js'));
const {groundHeight,groundHeightNoDeck}=await import(at('js/terrain.js'));
const {makeDeckIndex}=await import(at('js/bridges.js'));
const {createTraffic}=await import(at('js/traffic.js'));
const {setTrafficClock}=await import(at('js/traffic_rules.js'));
const {TIER}=await import(at('js/device.js'));
const {roads,deps}=roadDeps(),tr=deckRoads(roads,BRIDGE_WAYS,{roadTop:.11});
const cloned=Object.fromEntries(Object.entries(deps).map(([k,v])=>[k,Array.isArray(v)?structuredClone(v):v]));
const net=buildRoadNet(roads,{...cloned,trafficRoads:tr}),decks=makeDeckIndex(BRIDGE_WAYS);
const world={groundHeight,trafficRoads:()=>tr,roadNet:net,footSurfaceY:(x,z,y)=>Math.max(groundHeight(x,z),decks.yAt(x,z,y),groundHeightNoDeck(x,z)+net.surfaceAt(x,z)),props:{parkedCars:[],stalls:[]}};
let now=0;setTrafficClock(()=>now*1000);
const traffic=createTraffic(new Scene(),world),camera=new PerspectiveCamera(55,16/9,.1,2000),player={x:-5,z:72,y:100};
camera.position.set(-5,8.5,84);camera.lookAt(-5,4,72);camera.updateMatrixWorld();
const metadata={root,tier:TIER,seed:process.env.E5_SEED,steps,dt,sourceHash:sha(fs.readFileSync(path.join(root,'js/traffic.js'))),nodes:traffic.graph.nodes.length,edges:traffic.graph.edges.length,prefill:traffic.agents.length,
  roadnetHash:sha(canonical({junctions:net.junctions,signals:net.signals,signalLines:net.signalLines,tiles:net.tiles},{cost:true})),graphHash:sha(canonical(traffic.graph,{cost:true}))};
const references=new Map(),jc=traffic.junctionControl;
function reference(v,key){if(v&&typeof v==='object'&&!references.has(v))references.set(v,key);}
for(const [ref,c] of jc.controls){reference(c,`control:${ref}`);reference(c.j,`junction:${ref}`);reference(c.a,`arm:${ref}`);reference(c.plan,`plan:${ref}`);}
for(const [ref,c] of jc.walkControls){reference(c,`walkControl:${ref}`);reference(c.j,`walkJunction:${ref}`);reference(c.a,`walkArm:${ref}`);reference(c.plan,`walkPlan:${ref}`);}
for(const [ref,arm] of jc.exitArm)reference(arm,`exitArm:${ref}`);
for(const [j] of jc.state)reference(j,`stateJunction:${j.x},${j.z}`);
const controlStatic=()=>sha(canonical({controls:jc.controls,walkControls:jc.walkControls,closedRoundabouts:jc.closedRoundabouts,walkTurnbackBoxes:jc.walkTurnbackBoxes,exitArm:jc.exitArm,conflictTable:jc.conflictTable},{cost:true}));
metadata.controlStaticHash=controlStatic();
// Every static object is named once; dynamic references retain identity without
// expanding the entire junction/graph through each agent on every tick.
const staticSeen=new Set();
function registerStatic(value,label){
  if(!value||typeof value!=='object'||staticSeen.has(value))return;
  staticSeen.add(value);if(!references.has(value))references.set(value,label);
  if(ArrayBuffer.isView(value))return;
  if(value instanceof Map){let i=0;for(const [k,v] of value){registerStatic(k,`${label}:k${i}`);registerStatic(v,`${label}:v${i++}`);}return;}
  if(value instanceof Set){let i=0;for(const v of value)registerStatic(v,`${label}:${i++}`);return;}
  for(const k of Object.keys(value))registerStatic(value[k],`${label}:${k}`);
}
for(const key of ['controls','walkControls','closedRoundabouts','walkTurnbackBoxes','exitArm','conflictTable'])registerStatic(jc[key],key);
registerStatic(traffic.graph,'graph');
const hashes=[],rng=[];
function physicsState(){
  const o=traffic.__e5Observe(),ci=jc.__e5Observe();
  return {now,seed:o.seed,frameNo:o.frameNo,logicMs:o.logicMs,lastHash:o.lastHash,lastFill:o.lastFill,bubAt:o.bubAt,bubX:o.bubX,bubZ:o.bubZ,bubEdges:o.bubEdges,want:o.want,nextAgentId:o.nextAgentId,
    walkCap:o.walkCap,walkDensity:o.walkDensity,enabled:o.enabled,recovered:o.recovered,honk:o.honk,levelStats:o.levelStats,parkStats:o.parkStats,
    agents:traffic.agents,hmap:o.hmap,wmap:o.wmap,control:{state:jc.state,loads:jc.loads,queues:jc.queues,tails:jc.tails,pending:jc.pending,reserved:jc.reserved,pendingByLane:jc.pendingByLane,waitGraph:jc.waitGraph,ringChecks:jc.ringChecks,...ci}};
}
for(let i=0;i<=steps;i++){
  if(i){now=(i-1)*dt;traffic.update(dt,now,player,camera.position,camera);}
  const state=physicsState();hashes.push(stateDigest(state,{agents:traffic.agents,cost:true,references}));rng.push(state.seed);
}
fs.writeFileSync(out,JSON.stringify({...metadata,hashes,rng,controlFinalHash:controlStatic(),final:traffic.check()}));
