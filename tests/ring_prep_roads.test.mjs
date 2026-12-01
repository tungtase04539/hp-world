import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractPieces,serializeCityx,buildGraph,sampleTerrainWet,filterName,buildBridges } from '../tools/data/ring_roads.mjs';
import { toGeo,contentSha,R } from '../tools/data/ring_common.mjs';
import { BRAND_WATCH } from '../js/brands.js';
import { buildSectors } from '../tools/data/ring_sectors.mjs';
const fixture='tests/fixtures/ring_prep/';
const way=(id,hw,pts,tags={},nodes=pts.map((_,i)=>id*100+i))=>({type:'way',id,nodes,geometry:pts.map(p=>toGeo(...p)),tags:{highway:hw,...tags}});
test('CITYX fixture byte parity, branch coverage and tag allowlist',()=>{
  const mini=JSON.parse(fs.readFileSync(fixture+'cityx_mini.json')),dt=JSON.parse(fs.readFileSync(fixture+'cityx_mini_roads_dt.json'));
  const settings=JSON.parse(fs.readFileSync(fixture+'cityx_mini_settings.json'));
  const result=extractPieces(mini.elements,dt,{mode:'cityx',cityxBounds:settings.bounds});assert.equal(serializeCityx(result),fs.readFileSync(fixture+'cityx_mini_expected.mjs','utf8').replaceAll('\r\n','\n'));
  assert.ok(mini.elements.length<=60);assert.deepEqual([...new Set(result.roads.map(r=>r.c))].sort(),['p','r','s','t']);assert.deepEqual([...new Set(result.alleys.map(r=>r.kind))].sort(),[0,1,2,3]);
  assert.deepEqual([...new Set(result.areas.map(r=>r.kind))].sort(),[2,3,4]);
  const allow=new Set('highway bridge tunnel access footway lanes width oneway junction lanes:forward lanes:backward turn:lanes turn:lanes:forward turn:lanes:backward amenity leisure landuse building'.split(' '));
  for(const w of mini.elements)for(const k in w.tags)assert.ok(allow.has(k),k);
});
test('ring classes, exclusions, widths, endpoint identity and field order',()=>{
  const raw=[way(1,'trunk',[[2000,50],[2050,50]],{bridge:'viaduct',name:'Đường thử',ref:'1',layer:'2'}),way(2,'motorway',[[2000,70],[2050,70]]),way(3,'pedestrian',[[2000,90],[2050,90]]),way(4,'track',[[2000,110],[2050,110]]),way(5,'primary',[[2000,130],[2050,130]],{bridge:'yes'}),way(6,'primary',[[2000,150],[2050,150]],{tunnel:'yes'}),way(7,'primary',[[2000,170],[2050,170]],{access:'private'}),way(8,'footway',[[2000,190],[2050,190]],{footway:'sidewalk'}),way(9,'secondary',[[2000,210],[2050,210]],{lanes:'4'}),way(10,'primary',[[2000,230],[2050,230]],{width:'7.5 m'})];
  const r=extractPieces(raw,[],{mode:'ring'});assert.deepEqual(r.roads.map(p=>[p.id,p.c]),[[1,'p'],[2,'p'],[3,'w'],[9,'s'],[10,'p']]);assert.equal(r.alleys[0].kind,4);assert.equal(r.alleys[0].w,3);
  const p=r.roads[0];assert.deepEqual(Object.keys(p),['id','c','pts','traffic','hw','name','ref','layer','n0','n1','sector','ring','inCityx']);assert.equal(p.n0,100);assert.equal(p.n1,101);assert.equal(p.layer,2);assert.equal(r.roads.find(p=>p.id===9).w,12.8);assert.equal(r.roads.find(p=>p.id===10).w,7.5);
  assert.deepEqual(extractPieces(raw.slice(0,4),[],{mode:'cityx'}),{roads:[],alleys:[],areas:[]});
});
test('midpoint seams, 12 m subdivision, coverage and sector clipping',()=>{
  const input=[way(1,'primary',[[1800,0],[1950,0]]),way(2,'path',[[1700,0],[1850,0]])];
  const r=extractPieces(input,[],{mode:'ring'});assert.ok(r.roads[0].pts[0][0]>=1844&&r.roads[0].pts[0][0]<=1856);assert.equal(r.roads[0].n0,null);assert.ok(r.alleys[0].pts[0][0]>=1754&&r.alleys[0].pts[0][0]<=1766);
  for(const p of [...r.roads,...r.alleys])for(let i=1;i<p.pts.length;i++)assert.ok(Math.hypot(p.pts[i][0]-p.pts[i-1][0],p.pts[i][1]-p.pts[i-1][1])<=12.15);
  const covered=extractPieces([way(3,'primary',[[2100,20],[2200,20]])],[{id:'3:7',pts:[[2100,20],[2200,20]]}],{mode:'ring'});assert.equal(covered.roads.length,0);
  const s=buildSectors().find(s=>s.key==='4,0');const clipped=extractPieces([way(4,'primary',[[2100,50],[2400,50]])],[],{mode:'ring',sectors:[s]});assert.ok(clipped.roads[0].pts.at(-1)[0]<=2256);assert.equal(clipped.roads[0].n1,null);
});
test('graph junction topology, shared ids, sections, directions and flags',()=>{
  const graph=buildGraph([way(1,'primary',[[0,0],[100,0],[200,0]],{oneway:'yes',bridge:'viaduct'},[10,11,12]),way(2,'secondary',[[100,-100],[100,0],[100,100]],{oneway:'-1',tunnel:'yes'},[20,11,21]),way(3,'service',[[200,0],[250,0]],{},[12,30])]);
  assert.equal(graph.edges.length,5);assert.equal(graph.nodes.length,6);assert.equal(graph.edges.filter(e=>e.a===11||e.b===11).length,4);
  assert.equal(graph.edges[0].ow,1);assert.equal(graph.edges[2].ow,2);assert.equal(graph.edges[0].br,'viaduct');assert.equal(graph.edges[2].tn,'yes');assert.equal(graph.edges[4].c,'h0');assert.equal(graph.edges[4].hw,'service');assert.deepEqual(Object.keys(graph.nodes[0]),['id','x','z']);
});
test('bridge crossing is detected between sparse endpoints across a polygon with island',()=>{
  const w=way(1,'primary',[[1900,100],[2300,100]],{bridge:'yes'}),poly={id:'w10',kind:'river',name:'Sông thử',outer:[[2000,0],[2200,0],[2200,200],[2000,200]],holes:[[[2080,80],[2120,80],[2120,120],[2080,120]]]};
  const b=buildBridges([w],{polygons:[poly],lines:[]})[0];assert.equal(b.river,'Sông thử');assert.equal(b.crossings.length,1);assert.ok(b.osmWet>.3&&b.osmWet<.5);assert.equal(b.inPieces,false);
});
test('anchor sampler exactly matches guarded terrain snapshot',t=>{
  const a=JSON.parse(fs.readFileSync(fixture+'bridge_anchors.json'));
  if(contentSha('js/terrain.js')!==a.terrainSha256||contentSha('js/mapdata.js')!==a.mapdataSha256){t.todo('anchor terrain changed since R0a: rerun node tools/data/ring_build_osm.mjs');return;}
  for(const w of a.ways)assert.deepEqual(sampleTerrainWet(w.geometry),w.terrainWet,String(w.id));
});
test('NFC names and synthetic name built from the existing denylist',()=>{
  assert.equal(filterName(BRAND_WATCH[0]),null);assert.equal(filterName('Cầu Bính'.normalize('NFD')),'Cầu Bính');
});
test('Tier 2 continuous polyline tolerance catches interior detours and joins capsules',async()=>{
  const {polylineWithin}=await import('../tools/data/ring_lib/geometry.mjs');
  const source=[[0,0],[100,0]],detour=[[0,0],[0,20],[100,20],[100,0]];
  assert.equal(polylineWithin(source,detour,5),false);
  assert.equal(polylineWithin(source,[[0,4],[40,4],[100,4]],5),true);
  assert.equal(polylineWithin([[0,0],[5,0]],[[10,0],[20,0]],5),false);
  assert.equal(polylineWithin([[5,0],[10,0]],[[10,0],[20,0]],5),true);
});
