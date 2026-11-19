await import('./net/register.mjs');
const {default:test}=await import('node:test');
const {default:assert}=await import('node:assert/strict');
const {production}=await import('../tools/qa/centralstrip/fixture.mjs');
const {BRIDGE_WAYS,ROADS_DT}=await production('js/mapdata.js');
const {makeDeckIndex,buildBridges}=await production('js/bridges.js');
const {deckRoads,buildRoadGraph,edgePoint}=await production('js/roadgraph.js');
const {playerVolumeIndex}=await production('js/footprints.js');
const T=await production('lib/three.module.js');
const decks=makeDeckIndex(BRIDGE_WAYS),roads=deckRoads(ROADS_DT,BRIDGE_WAYS);

function section(z){
 const at=id=>{const w=BRIDGE_WAYS.find(w=>w.id===id);for(let i=1;i<w.pts.length;i++){const a=w.pts[i-1],b=w.pts[i];if((z-a[1])*(z-b[1])<=0){const t=(z-a[1])/(b[1]-a[1]);return {x:a[0]+(b[0]-a[0])*t,y:a[2]+(b[2]-a[2])*t+.02};}}};
 const east=at(738297304),west=at(930885732);return {east,west,y:(east.y+west.y)/2};
}
test('HVT1: the far-end crossing and turn pocket continuously support both carriageways',()=>{
 let steps=0;
 for(const z of [-1540,-1556,-1568]){
  const s=section(z);
  for(const direction of [1,-1])for(let x=s.west.x-4.5;x<s.east.x+4.5;x+=.2){
   const nx=x+.2*direction;assert.ok(Math.abs(decks.yAt(nx,z,s.y)-s.y)<.08,'supported median gap '+[nx,z]);
   assert.equal(decks.crossesParapet(x,z,nx,z,s.y),false,'opening remains traversable');steps++;
  }
 }
 assert.ok(steps>600);
 const s=section(-1525);assert.equal(decks.crossesParapet(s.east.x,-1525,s.west.x,-1525,s.y),true,'median before opening remains solid');
});
test('HVT1: an explained boundary stops foot/vehicles and rescue returns to a supported inbound lane',()=>{
 const s=section(-1573),collision=playerVolumeIndex({decks});
 assert.equal(decks.crossesParapet(s.east.x,-1572.9,s.east.x,-1573.1,s.y),true);
 for(const radius of [.45,.8,1.25]){
  const p={x:s.east.x,y:s.y,z:-1572.9};collision.pushOut(p,radius);
  assert.ok(p.z>=-1573+.3+radius,'visible barrier body clearance');
 }
 const p={x:s.east.x,y:section(-1580).y,z:-1580};assert.equal(collision.rescue(p),true);
 assert.ok(p.z>-1560&&p.z<-1536&&p.x<-55);
 assert.ok(Math.abs(decks.yAt(p.x,p.z,p.y)-p.y)<.08,'rescue never targets water or the median void');
 const under={x:s.east.x,z:-1580,y:2};assert.equal(collision.rescue(under),false,'ground below the bridge is unchanged');
});
test('HVT1: real NPC graph has one directed return and no forward road through the boundary',()=>{
 const turn=roads.find(r=>r.id==='738297304:turnaround');assert.ok(turn,'authored NPC return edge');
 for(const r of roads.filter(r=>[738297304,930885732].includes(r.id)))assert.ok(r.pts.every(p=>p[1]>=-1556));
 const graph=buildRoadGraph(roads,{radius:1588,margin:60}),edge=graph.edges.find(e=>e.osmId==='738297304:turnaround');
 assert.equal(edge.oneway,1);assert.ok(edge.L>20&&edge.L<22);
 const incoming=graph.edges.find(e=>e.osmId==='738297304:pocket'&&e.b===edge.a),outgoing=graph.edges.find(e=>e.osmId==='930885732:pocket'&&e.a===edge.b);
 assert.ok(incoming&&outgoing,'legal northbound -> return -> southbound chain');
 assert.ok(incoming.L>28&&outgoing.L>28,'straight single-lane pockets precede the curve');
 const before=graph.edges.find(e=>e.osmId===738297304&&e.b===incoming.a),after=graph.edges.find(e=>e.osmId===930885732&&e.a===outgoing.b);
 assert.ok(before&&after);
 assert.deepEqual([before.xs.at(-1),before.zs.at(-1)],[incoming.xs[0],incoming.zs[0]],'no graph-quantisation gap at the merge');
 assert.deepEqual([outgoing.xs.at(-1),outgoing.zs.at(-1)],[after.xs[0],after.zs[0]],'no graph-quantisation gap at the exit');
 const p={};for(let d=0;d<=edge.L;d+=.2){edgePoint(edge,0,d,p);assert.ok(p.z>-1564&&p.z<=-1555.9);assert.ok(Number.isFinite(decks.yAt(p.x,p.z,11)));}
});
test('HVT1: finished bridge geometry includes a readable boundary sign, crossing and reflector batches',async()=>{
 const terrain=await production('js/terrain.js'),scene=new T.Scene();
 const result=buildBridges(scene,{ways:BRIDGE_WAYS,groundHeightNoDeck:terrain.groundHeightNoDeck,isWater:terrain.isWater,hw:()=>5.5,LAND_H:2});
 for(const name of ['hvt1_turnaround_road','hvt1_turnaround_paint','hvt1_turnaround_amber','hvt1_turnaround_sign'])assert.ok(scene.getObjectByName(name),name);
 assert.ok(result.stats.hvtTurnaround.triangles<2000);
 for(const object of scene.children.filter(o=>o.name.startsWith('hvt1_'))){
  const pos=object.geometry.attributes.position;
  assert.ok([...pos.array].every(Number.isFinite));
  if(object.name==='hvt1_turnaround_paint')for(let i=0;i<pos.count;i+=3){
   const a=new T.Vector3().fromBufferAttribute(pos,i),b=new T.Vector3().fromBufferAttribute(pos,i+1),c=new T.Vector3().fromBufferAttribute(pos,i+2);
   assert.ok(new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a)).y>1e-6,'paint faces up, without degenerate triangles');
  }
 }
});
