import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { encode,decode,LAYERS } from '../tools/tiles/format.mjs';
import { makeRoad,buildingHeight,buildingKind,build } from '../tools/tiles/build.mjs';
import { validateTile,validateDirectory } from '../tools/tiles/validate.mjs';
import { footprintOnRoad,segmentDistance,tileKeys } from '../tools/tiles/geometry.mjs';
import { directionAllowed } from '../js/traffic_rules.js';
import { toXZ,LON0,LAT0,UX,UZ } from '../tools/osm_projection.mjs';
const geom=pts=>pts.map(([x,z])=>({lon:LON0+x/UX,lat:LAT0-z/UZ}));
const way=(id,name,pts,tags={})=>({type:'way',id,tags:{highway:'secondary',name,...tags},geometry:geom(pts)});
const empty=()=>({version:1,id:'0_0',bbox:[0,0,250,250],...Object.fromEntries(LAYERS.map(k=>[k,[]]))});
test('projection is 1:1 east/south and origin matches processor',()=>{assert.deepEqual(toXZ(LON0,LAT0),[0,-0]);const p=toXZ(LON0+100/UX,LAT0-100/UZ);assert.ok(Math.abs(p[0]-100)<1e-8&&Math.abs(p[1]-100)<1e-8);});
test('OSM direction survives encoding, including reverse and roundabout overrides',()=>{
  for(const [tags,dir] of [[{oneway:'yes'},1],[{oneway:'-1'},2],[{junction:'roundabout'},1],[{junction:'roundabout',oneway:'no'},0]]) {
    const r=makeRoad(way(1,'Street',[[0,0],[100,0]],tags));assert.equal(r.oneway,dir);assert.equal(directionAllowed(r,0),dir!==2);assert.equal(directionAllowed(r,1),dir!==1);assert.ok(r.pts[1][0]>r.pts[0][0]);
  }
});
test('clearance catches crossing edges, enclosing footprints, and near parallel edges',()=>{
 const r={pts:[[0,0],[100,0]],w:10};
 assert.ok(footprintOnRoad([[45,-20],[55,-20],[55,20],[45,20]],r));
 assert.ok(footprintOnRoad([[-10,-20],[110,-20],[110,20],[-10,20]],r));
 assert.ok(footprintOnRoad([[10,4],[20,4],[20,8],[10,8]],r));
 assert.ok(!footprintOnRoad([[10,6],[20,6],[20,8],[10,8]],r));
 assert.equal(segmentDistance([0,0],[5,0],[6,0],[8,0]),1);
});
test('mall classification strips business identity',()=>{assert.equal(buildingKind({building:'yes',shop:'mall',name:'Private brand'}),'retail');assert.equal(buildingKind({building:'yes'}),'house');});
test('height rejects nonfinite/negative/extreme values and uses floors or inference',()=>{
 assert.deepEqual(buildingHeight(30,null,'house'),{height:30,heightSource:'source'});
 assert.equal(buildingHeight(-1,3,'house').height,9.899999999999999);
 for(const h of [Infinity,NaN,-3,900])assert.equal(buildingHeight(h,null,'house').height,7.5);
});
test('format is deterministic lossless and rejects bad magic/version/length/truncation',()=>{
 const t=empty(),b=encode(t);assert.deepEqual(decode(b),t);assert.deepEqual(encode(t),b);
 for(const offset of [0,4,6,8]){const q=Buffer.from(b);q[offset]^=2;assert.throws(()=>decode(q));}
 assert.throws(()=>decode(b.subarray(0,15)));
});
test('validator rejects missing layers, wrong coordinates, impossible heights and brands',()=>{
 const t=empty();assert.ok(validateTile(t));delete t.roads;assert.throws(()=>validateTile(t));
 const b=empty();b.buildings.push({id:'b',p:[[1,1],[11,1],[11,11],[1,11]],holes:[],height:400,heightSource:'source'});assert.throws(()=>validateTile(b));
 const l=empty();l.labels.push({id:'l',kind:'generic',text:'Brand'});assert.throws(()=>validateTile(l));
 assert.ok(tileKeys([-1,-1,251,251]).includes('-1_-1'));
});
test('offline build + index hashes + cross-tile clearance and seam validation',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'hp-detail-'));
 try {
  const source=path.join(root,'source'),osm=path.join(root,'osm'),out=path.join(root,'out');fs.mkdirSync(source);fs.mkdirSync(osm);
  const roads=[way(1,'Nguyễn Văn Linh',[[-200,0],[500,0]],{oneway:'-1'}),way(2,'Lê Hồng Phong',[[0,-200],[0,500]])];
  for(const name of ['osm_roads_region.json','osm_roads_dt.json','osm_alleys.json','osm_buildings.json','osm_water_dt.json'])fs.writeFileSync(path.join(osm,name),JSON.stringify({elements:name==='osm_roads_dt.json'?roads:[]}));
  fs.writeFileSync(path.join(source,'source.json'),JSON.stringify({origin:[-1000,-1000],step:20,width:100,height:100,sources:[],inputs:{}}));fs.writeFileSync(path.join(source,'cover.raw'),Buffer.alloc(10000,50));
  const ring=geom([[240,100],[265,100],[265,120],[240,120],[240,100]]).map(p=>[p.lon,p.lat]);
  fs.writeFileSync(path.join(source,'buildings.ndjson'),JSON.stringify({id:'fixture',rings:[ring],height:12,kind:'house'})+'\n');
  const result=await build({osm,source,out});assert.equal(result.buildings,1);assert.ok(result.layerRecords.props>0);assert.ok(result.layerRecords.trees>0);
  const checked=validateDirectory(out);assert.equal(checked.unique.buildings,1);assert.equal(checked.unique.roads,2);
  const file=path.join(out,'assets_tiles','0_0.bin'),before=fs.readFileSync(file);before[before.length-1]^=1;fs.writeFileSync(file,before);assert.throws(()=>validateDirectory(out));
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
