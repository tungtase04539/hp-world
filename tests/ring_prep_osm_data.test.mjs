import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import {execFileSync} from 'node:child_process';
import {contentSha,contentBytes,readRing,sha256,toGeo,TILE} from '../tools/data/ring_common.mjs';
import {brandHits} from '../tools/ci_brand_grep.mjs';
import {sampleSector} from '../tools/data/ring_terrain.mjs';
import {extractFeatures} from '../tools/data/ring_features.mjs';
import {connectivity} from '../tools/data/ring_validate.mjs';
const DIR='tools/data/ring',manifest=()=>JSON.parse(fs.readFileSync(DIR+'/MANIFEST.json'));
test('all R0a manifest hashes, schemas, logical files and optional bundle',()=>{
  const m=manifest();assert.equal(m.schema,'hp.ring.manifest/1');
  for(const e of m.files){assert.ok(e.owner);assert.ok(['repo','bundle'].includes(e.location));if(e.owner!=='R0a')continue;
    if(e.location==='bundle'&&!process.env.R0A_BUNDLE)continue;
    const p=path.join(e.location==='bundle'?process.env.R0A_BUNDLE:DIR,e.path);assert.ok(fs.existsSync(p),e.path);assert.equal(contentSha(p),e.sha256Raw,e.path);
    if(!/\.bin(?:\.gz)?$/.test(p))assert.equal(JSON.parse(contentBytes(p)).schema,e.schema,e.path);
  }
  for(const logical of ['sectors','roads','graph','water','features','bridges','stats_osm','validation_osm']){const entries=m.files.filter(f=>f.owner==='R0a'&&f.logical===logical);assert.ok(entries.length,logical);assert.ok(entries.every(e=>e.location==='repo'),logical);assert.ok(readRing(DIR,logical));}
});
test('piece geometry stays within the midpoint tolerance of a sector and its radial seam',()=>{
  const s=readRing(DIR,'sectors').sectors,map=new Map(s.map(s=>[s.key,s])),r=readRing(DIR,'roads');
  for(const p of [...r.roads,...r.alleys])for(const q of p.pts){
    assert.ok(Math.hypot(...q)>=1754,`${p.id}: radial seam`);const ix=Math.floor(q[0]/TILE),iz=Math.floor(q[1]/TILE);let best=Infinity;
    for(let dz=-1;dz<=1;dz++)for(let dx=-1;dx<=1;dx++){const cell=map.get(`${ix+dx},${iz+dz}`);if(!cell)continue;const x0=cell.x*TILE,z0=cell.z*TILE;best=Math.min(best,Math.hypot(Math.max(x0-q[0],0,q[0]-x0-TILE),Math.max(z0-q[1],0,q[1]-z0-TILE)));}
    assert.ok(best<=6,`${p.id}: sector tolerance ${best}`);
  }
  const stats=readRing(DIR,'stats_osm').stats;assert.deepEqual(stats.map(s=>s.key),s.map(s=>s.key));
  assert.equal(new Set(stats.map(s=>s.key)).size,s.length);
  for(const row of stats){for(const share of [row.water.osm,row.water.terrain,row.terrain.wet,row.terrain.deep,row.terrain.land,row.terrain.outsideWorld,...Object.values(row.landuse)])assert.ok(share>=0&&share<=1);assert.ok(Math.abs(row.terrain.wet+row.terrain.land-1)<1e-12);}
});
test('every new R0a text file is free of denylist hits; payload and fixture caps',()=>{
  const m=manifest(),entries=m.files.filter(f=>f.owner==='R0a'&&f.location==='repo');let total=fs.statSync(DIR+'/MANIFEST.json').size;
  for(const e of entries){const p=path.join(DIR,e.path),bytes=fs.statSync(p).size;assert.ok(bytes<=5*1024*1024,e.path);total+=bytes;}
  assert.ok(total<=14*1024*1024,`repo bytes ${total}`);
  const paths=new Set(entries.map(e=>path.join(DIR,e.path)));
  const collect=dir=>{if(!fs.existsSync(dir))return;for(const e of fs.readdirSync(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())collect(p);else if(e.isFile())paths.add(p);}};
  for(const p of Object.keys(m.runs.R0a.tools))paths.add(p);
  for(const p of fs.readdirSync('tests').filter(n=>/^ring_prep_.*\.test\.mjs$/.test(n)))paths.add('tests/'+p);
  collect('tests/fixtures/ring_prep');if(fs.existsSync('docs/ring/R0_DATA.md'))paths.add('docs/ring/R0_DATA.md');paths.add(DIR+'/MANIFEST.json');if(fs.existsSync('docs/R0a_REPORT.md'))paths.add('docs/R0a_REPORT.md');
  for(const p of paths)if(!/\.bin(?:\.gz)?$/.test(p))assert.deepEqual(brandHits(contentBytes(p).toString('utf8')),[],p);
  let fixtures=0;for(const p of paths)if(p.startsWith('tests/fixtures/ring_prep/')){const bytes=fs.statSync(p).size;assert.ok(bytes<=200000,p);fixtures+=bytes;}assert.ok(fixtures<=600000);
});
test('24 deterministic terrain sectors exactly match the committed Int16 grid',t=>{
  const m=manifest(),p=m.runs.R0a.pins;
  if(contentSha('js/mapdata.js')!==p.mapdataSha256||contentSha('js/terrain.js')!==p.terrainSha256){t.todo('ring terrain data stale: rerun node tools/data/ring_build_osm.mjs');return;}
  if(m.files.some(f=>f.logical==='terrain_15m'&&f.location==='bundle')&&!process.env.R0A_BUNDLE){t.skip('terrain bundle unavailable: set R0A_BUNDLE');return;}
  const sectors=readRing(DIR,'sectors').sectors,chosen=new Set();
  const take=(list,n)=>{const available=list.filter(i=>!chosen.has(i));assert.ok(available.length>=n);for(let i=0;i<n;i++)chosen.add(available[Math.floor(i*available.length/n)]);};
  const ids=sectors.map((_,i)=>i);take(ids.filter(i=>sectors[i].ring==='A'&&sectors[i].rMin>1950),8);take(ids.filter(i=>sectors[i].ring==='B'&&sectors[i].world==='out'),4);take(ids.filter(i=>sectors[i].ring==='B'&&sectors[i].world==='in'),4);take(ids.filter(i=>sectors[i].rMin<1950&&sectors[i].rMax>1750),8);
  assert.equal(chosen.size,24);const buffer=readRing(DIR,'terrain_15m');assert.equal(buffer.length,sectors.length*1800);
  for(const i of chosen)assert.deepEqual(sampleSector(sectors[i]).buffer,buffer.subarray(i*1800,(i+1)*1800),sectors[i].key);
});
test('feature containment, public names, centroid and large amenity polygon contract',()=>{
  const geo=pts=>pts.map(p=>toGeo(...p)),w=(id,tags,pts)=>({type:'way',id,tags,geometry:geo(pts)}),n=(id,tags,x,z)=>({type:'node',id,tags,...toGeo(x,z)}),box=(x,z,size)=>[[x,z],[x+size,z],[x+size,z+size],[x,z+size],[x,z]];
  const {result:r}=extractFeatures([w(1,{landuse:'residential'},box(0,0,100)),w(2,{landuse:'residential'},box(500,0,100)),n(10,{place:'village',name:'Làng thử'},50,50),w(3,{landuse:'industrial'},box(0,500,100)),w(4,{landuse:'industrial'},box(500,500,100)),n(11,{harbour:'yes',name:'Tên riêng'},20,520),w(5,{amenity:'university',name:'Trường thử'},box(2000,0,1000)),n(12,{shop:'convenience',name:'Cửa hàng thử'},0,0),w(6,{amenity:'clinic',name:'Tên phòng khám'},box(0,1500,40)),w(7,{industrial:'shipyard'},box(2000,2000,100))]);
  assert.deepEqual(r.landuse.map(p=>p.kind),['residential-village','residential','port','industrial','port']);
  const campus=r.poi.find(p=>p.id==='w5');assert.equal(campus.area,1000000);assert.equal(campus.poly.length,4);assert.deepEqual([campus.x,campus.z],[2500,500]);assert.equal(campus.cat,'university');assert.equal(campus.name,'Trường thử');assert.equal(r.poi.find(p=>p.id==='n12').name,null);assert.equal(r.poi.find(p=>p.id==='w6').name,null);assert.equal(r.poi.find(p=>p.id==='n11').name,null);
});
test('connectivity ranks by length and breaks equal lengths by smallest node id',()=>{
  const graph={nodes:[{id:1,x:0,z:0},{id:2,x:100,z:0},{id:10,x:0,z:100},{id:20,x:100,z:100},{id:30,x:150,z:100}],edges:[{a:10,b:20,c:'p',len:100,pts:[[0,100],[100,100]]},{a:1,b:2,c:'p',len:100,pts:[[0,0],[100,0]]},{a:20,b:30,c:'h0',len:50,pts:[[100,100],[150,100]]}]};
  const motor=connectivity(graph,[],true),all=connectivity(graph,[],false);assert.equal(motor.components,2);assert.equal(motor.largest.id,1);assert.equal(motor.largestShare,.5);assert.equal(all.largest.id,10);assert.equal(all.largestShare,.6);
});
test('attach-gated full CITYX parity and every input checksum',async t=>{
  const dir=process.env.R0_ATTACH;if(!dir){t.skip('R0_ATTACH not set');return;}
  const m=manifest();for(const f of m.runs.R0a.inputs){const b=fs.readFileSync(path.join(dir,f.path));assert.equal(sha256(b),f.sha256,f.path);if(f.sha256Raw)assert.equal(sha256(zlib.gunzipSync(b)),f.sha256Raw,f.path);}
  const historical=JSON.parse(fs.readFileSync('tests/fixtures/ring_prep/cityx_mini_settings.json'));
  if(contentSha('js/mapdata.js')!==historical.mapdataSha256||contentSha('js/cityx_policy.js')!==historical.cityxPolicySha256){t.todo('CITYX extraction inputs changed since R0a: rerun node tools/data/ring_build_osm.mjs');return;}
  const {extractPieces,serializeCityx,loadRoadsDT}=await import('../tools/data/ring_roads.mjs'),d=JSON.parse(fs.readFileSync(path.join(dir,'cityx/osm-cityx.json'))),text=serializeCityx(extractPieces(d.elements,loadRoadsDT(),{mode:'cityx'}));
  assert.equal(sha256(text),historical.fullSha256);
});
test('Tier 2 directed connectivity follows both one-way encodings',async()=>{
  const {directedConnectivity}=await import('../tools/data/ring_lib/analysis.mjs');
  const graph={nodes:[{id:1},{id:2},{id:3}],edges:[{a:1,b:2,c:'p',len:10,ow:1,pts:[[0,0],[10,0]]},{a:2,b:3,c:'p',len:10,ow:0,pts:[[10,0],[20,0]]}]};
  assert.equal(directedConnectivity(graph).largestSccNodes,2);assert.equal(directedConnectivity(graph).share,2/3);
  graph.edges.push({a:1,b:3,c:'p',len:20,ow:2,pts:[[0,0],[20,0]]});assert.equal(directedConnectivity(graph).share,1);
});
