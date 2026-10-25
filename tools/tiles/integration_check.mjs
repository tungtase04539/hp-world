// CPU acceptance: real catalogue, continuous OSM journeys, then every catalogue cell.
// No renderer, browser, HTTP service or GPU is started by this command.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {decodeTile} from '../../js/tiles/codec.js';
import {buildTile} from '../../js/tiles/build.js';
import {TileEngine} from '../../js/tiles/engine.js';
import {BUDGETS,tileId} from '../../js/tiles/policy.js';
import {createTileRegistries} from '../../js/tiles/registries.js';
import {createTileRoadnet} from '../../js/tiles/roadnet.js';
import {ROADS_DT} from '../../js/mapdata.js';
import {validateDirectory} from './validate.mjs';
const root=process.argv[2],output=process.argv[3];
assert(root,'Usage: node tools/tiles/integration_check.mjs DATA_ROOT [REPORT.json]');
const validation=validateDirectory(root);
const index=JSON.parse(await fs.readFile(path.join(root,'tiles/index.json'),'utf8'));
const roads=new Map();
for(const id of Object.keys(index)){
 const bytes=await fs.readFile(path.join(root,'assets_tiles',id+'.bin'));
 const tile=await decodeTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
 for(const road of tile.roads)roads.set(road.id,road);
}
// Full-precision shared OSM nodes, no synthetic links or snapping across grade separation.
const graph=new Map(),coords=new Map(),key=(p,layer=0)=>`${layer}:${p[0].toFixed(5)},${p[1].toFixed(5)}`;
for(const road of roads.values()){
 const layer=road.layer||0;
 for(let i=0;i<road.pts.length;i++){
  const a=key(road.pts[i]);coords.set(a,road.pts[i]);if(!graph.has(a))graph.set(a,new Set());
  if(i){const b=key(road.pts[i-1]);graph.get(a).add(b);graph.get(b).add(a);}
 }
}
const start=[...coords.keys()].filter(k=>k.startsWith('0:')).sort((a,b)=>Math.hypot(...coords.get(a))-Math.hypot(...coords.get(b)))[0];
const groundGraph=new Map([...graph.keys()].map(k=>[k,new Set()]));
for(const road of roads.values())if(!road.bridge&&!road.layer)for(let i=1;i<road.pts.length;i++){const a=key(road.pts[i-1]),b=key(road.pts[i]);groundGraph.get(a).add(b);groundGraph.get(b).add(a);}
const bfs=(from,network=graph)=>{const parents=new Map([[from,null]]),queue=[from];for(let i=0;i<queue.length;i++)for(const next of network.get(queue[i]))if(!parents.has(next)){parents.set(next,queue[i]);queue.push(next);}return parents;};
const reachable=bfs(start),named=[['Nguyễn Văn Linh',/nguyễn văn linh/i],['Lê Hồng Phong',/lê hồng phong/i]];
let from=start;const journeys=[],groundReachable=bfs(start,groundGraph);
for(const [name,pattern]of named){
 const nodes=[...roads.values()].filter(r=>pattern.test(r.name)&&!r.bridge&&!r.layer).flatMap(r=>r.pts.map(p=>key(p)));
 assert(nodes.length,`Missing ${name}`);assert(nodes.every(n=>reachable.has(n)),`Disconnected named corridor ${name}`);
 const groundNodes=nodes.filter(n=>groundReachable.has(n));assert(groundNodes.length,`No ground connection to ${name}`);
 const target=groundNodes.sort((a,b)=>Math.hypot(...coords.get(b))-Math.hypot(...coords.get(a)))[0];
 const parents=bfs(from,groundGraph),route=[];for(let n=target;n!==null;n=parents.get(n)){assert(n!==undefined);route.push(coords.get(n));}route.reverse();
 const samples=[];for(let i=1;i<route.length;i++){const a=route[i-1],b=route[i],steps=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/40));for(let j=0;j<steps;j++)samples.push([a[0]+(b[0]-a[0])*j/steps,a[1]+(b[1]-a[1])*j/steps]);}samples.push(coords.get(target));
 journeys.push({name,groundNodes:groundNodes.length,bridgeDependentNodes:nodes.length-groundNodes.length,route,samples,cells:[...new Set(samples.map(p=>tileId(...p)))]});from=target;
}
// Prove shared source IDs and sub-metre projection alignment with the permanent core.
let coreLinks=0;
for(const core of ROADS_DT){const road=roads.get(`osm:way:${core.id}`);if(!road||road.layer||road.bridge)continue;for(const p of core.pts){if(Math.hypot(...p)>1600)continue;if(road.pts.some(q=>Math.hypot(p[0]-q[0],p[1]-q[1])<=1))coreLinks++;}}
assert(coreLinks>0,'No source-aligned connection to core');
const tiers=[];
const cells=Object.keys(index).sort((a,b)=>{const [ax,az]=a.split('_').map(Number),[bx,bz]=b.split('_').map(Number);return az-bz||(az%2?bx-ax:ax-bx);});
for(let tier=0;tier<4;tier++){
 const registry=createTileRegistries(),roadnet=createTileRoadnet(registry.stores,()=>2),live=new Set(),errors=[];
 let loads=0,unloads=0,maxTiles=0,maxBytes=0,maxTriangles=0,roadSamples=0;
 const engine=new TileEngine({index,tier,registries:registry.registries,onError:e=>errors.push(e.message),
  load:async(id,meta)=>{const buffer=await fs.readFile(path.join(root,'assets_tiles',id+'.bin'));assert.equal(buffer.length,meta.bytes);assert.equal(createHash('sha256').update(buffer).digest('hex'),meta.sha256);const tile=await decodeTile(buffer.buffer.slice(buffer.byteOffset,buffer.byteOffset+buffer.byteLength));const data=buildTile(tile,()=>2,{tier,landmarks:true});assert(data.meshes.every(m=>m.positions.every(Number.isFinite)&&m.normals.every(Number.isFinite)));loads++;return data;},
  mount:id=>{assert(!live.has(id));live.add(id);return{dispose(){assert(live.delete(id));unloads++;}};}});
 const visit=async p=>{const id=tileId(...p);assert(index[id],`Route left catalogue: ${id}`);engine.update({x:p[0],z:p[1]});while(engine.pending||engine.queue.length)await new Promise(r=>setTimeout(r,0));assert.deepEqual(errors,[]);assert(engine.resident.has(id),`TIER${tier} missing ${id}`);assert(engine.stats.tiles<=BUDGETS[tier].tiles);assert(engine.stats.bytes<=BUDGETS[tier].bytes);assert(engine.stats.triangles<=BUDGETS[tier].triangles);maxTiles=Math.max(maxTiles,engine.stats.tiles);maxBytes=Math.max(maxBytes,engine.stats.bytes);maxTriangles=Math.max(maxTriangles,engine.stats.triangles);};
 for(const journey of journeys)for(const p of journey.samples){await visit(p);assert(roadnet.surfaceAt(...p)>2,`Road surface gap on OSM journey: ${p} ${JSON.stringify(roadnet.roads().filter(r=>r.pts.some(q=>Math.hypot(q[0]-p[0],q[1]-p[1])<40)).map(r=>({id:r.id,bridge:r.bridge,layer:r.layer,name:r.name})))}`);roadSamples++;}
 // Exhaustive residency coverage is distinct from the physically connected road journeys.
 for(const id of cells){const [x,z]=id.split('_').map(Number);await visit([x*250+125,z*250+125]);}
 engine.dispose();assert.equal(live.size,0);assert.equal(loads,unloads);for(const store of Object.values(registry.stores))assert.equal(store.size,0);assert.deepEqual(engine.stats,{core:'resident',tiles:0,triangles:0,bytes:0,errors:0});
 console.log(`TIER${tier}: ${cells.length} cells, ${loads} loads, max ${maxBytes} B / ${maxTriangles} triangles`);
 tiers.push({tier,visitedCatalogueCells:cells.length,roadSamples,loads,unloads,maxTiles,maxBytes,maxTriangles,afterDispose:{...engine.stats}});
}
const report={browser:false,gpu:false,validation,coreLinks,connectedNamedRoadNodes:named.map(([name,pattern])=>({name,nodes:[...roads.values()].filter(r=>pattern.test(r.name)).reduce((n,r)=>n+r.pts.length,0)})),journeys:journeys.map(({name,groundNodes,bridgeDependentNodes,route,samples,cells})=>({name,groundNodes,bridgeDependentNodes,points:route.length,samples:samples.length,cells})),tiers};
if(output)await fs.writeFile(output,JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
