import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { decode,LAYERS,VERSION } from './format.mjs';
import { bbox,expand,overlaps,footprintOnRoad,pointRoadDistance,pointInPoly } from './geometry.mjs';
import { absArea,Grid } from '../bgeom.mjs';
const finitePoint=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite);
export function validateTile(t) {
  assert.equal(t.version,VERSION);assert.match(t.id,/^-?\d+_-?\d+$/);
  const [x,z]=t.id.split('_').map(Number);assert.deepEqual(t.bbox,[x*250,z*250,(x+1)*250,(z+1)*250]);
  const ids=new Set();for(const layer of LAYERS) {
    assert.ok(Array.isArray(t[layer]),`Missing ${layer}`);
    for(const f of t[layer]) {assert.equal(typeof f.id,'string');assert.ok(!ids.has(`${layer}:${f.id}`),'Duplicate ID');ids.add(`${layer}:${f.id}`);}
  }
  for(const r of t.roads) {
    assert.ok(r.pts.length>=2&&r.pts.every(finitePoint));assert.ok(Number.isFinite(r.w)&&r.w>0&&r.w<=60);assert.ok(Number.isFinite(r.sw)&&r.sw>=0&&r.sw<=15);
    assert.ok([0,1,2].includes(r.oneway));assert.equal(r.oneway,r.traffic.oneway);assert.ok(Number.isInteger(r.lanes)&&r.lanes>=1&&r.lanes<=20);
    assert.ok(overlaps(expand(bbox(r.pts),r.w/2),t.bbox));
  }
  for(const b of t.buildings) {
    assert.ok(b.p.length>=3&&b.p.every(finitePoint)&&absArea(b.p)>=8);assert.ok(b.holes.every(p=>p.length>=3&&p.every(finitePoint)));
    assert.ok(Number.isFinite(b.height)&&b.height>=2&&b.height<=250);assert.ok(['source','levels','inferred'].includes(b.heightSource));
    assert.ok(overlaps(bbox(b.p),t.bbox));
  }
  for(const layer of ['trees','props'])for(const p of t[layer]) {assert.ok(finitePoint(p.at));assert.ok(p.radius>0&&p.radius<5);assert.ok(Number.isInteger(p.seed));}
  for(const layer of ['sidewalks','kerbs'])for(const f of t[layer]){assert.ok(f.pts.length>=2&&f.pts.every(finitePoint));assert.ok([-1,1].includes(f.side));assert.ok(Number.isFinite(f.inner)&&f.inner>0&&f.outer>=f.inner&&f.rise>=0);}
  for(const j of t.junctions){assert.ok(finitePoint(j.at));assert.ok(new Set(j.roadIds).size>=2);}
  for(const w of t.water)assert.ok(w.p.length>=3&&w.p.every(finitePoint)&&absArea(w.p)>0);
  for(const l of t.landuse)assert.ok(l.width===25&&l.height===25&&l.values.length===625&&l.values.every(v=>[0,10,20,30,40,50,60,70,80,90,95,100].includes(v)));
  // Street/place names only; generic business labels use a fixed allowlist.
  for(const l of t.labels)assert.ok(l.kind==='street'||l.kind==='generic'&&l.text==='Trung tâm thương mại');
  return true;
}
export function validateDirectory(root) {
  const index=JSON.parse(fs.readFileSync(path.join(root,'tiles/index.json'),'utf8')),maps=Object.fromEntries(LAYERS.map(k=>[k,new Map()]));let bytes=0;const decoded=new Map();
  for(const [key,entry] of Object.entries(index)) {
    assert.match(key,/^-?\d+_-?\d+$/);const data=fs.readFileSync(path.join(root,'assets_tiles',`${key}.bin`));
    assert.equal(data.length,entry.bytes);assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256);
    const tile=decode(data);decoded.set(key,tile);assert.equal(tile.id,key);validateTile(tile);assert.deepEqual(entry.bbox,tile.bbox);assert.deepEqual(entry.layers,LAYERS.filter(k=>tile[k].length));bytes+=data.length;
    for(const layer of LAYERS)for(const f of tile[layer]) {const previous=maps[layer].get(f.id);if(previous)assert.deepEqual(previous,f,'Seam record differs');else maps[layer].set(f.id,f);}
  }
  const manifest=JSON.parse(fs.readFileSync(path.join(root,'tiles/manifest.json'),'utf8'));assert.equal(manifest.tiles,Object.keys(index).length);assert.equal(manifest.bytes,bytes);assert.ok(fs.readFileSync(path.join(root,'tiles/LICENSE.txt'),'utf8').includes('ODbL'));
  const roads=[...maps.roads.values()],grid=new Grid(100);roads.forEach((r,i)=>grid.insert(i,expand(bbox(r.pts),r.w/2+5)));
  for(const b of maps.buildings.values())grid.query(bbox(b.p),i=>{const r=roads[i];if(!r.bridge&&r.layer===0)assert.ok(!footprintOnRoad(b.p,r,.249),`Building on road: ${b.id}/${r.id}`);});
  for(const layer of ['trees','props'])for(const p of maps[layer].values())grid.query([p.at[0]-5,p.at[1]-5,p.at[0]+5,p.at[1]+5],i=>{const r=roads[i];if(!r.bridge&&r.layer===0)assert.ok(pointRoadDistance(p.at,r)>=r.w/2+p.radius-1e-8,`Seed on road: ${p.id}/${r.id}`);});
  const bgrid=new Grid(100),bs=[...maps.buildings.values()];bs.forEach((b,i)=>bgrid.insert(i,bbox(b.p)));
  for(const layer of ['trees','props'])for(const p of maps[layer].values()){bgrid.query([...p.at,...p.at],i=>assert.ok(!pointInPoly(bs[i].p,...p.at),`Seed in building ${p.id}`));}
  // Every intersecting resident tile must carry the same full building/road, including neighbours.
  for(const layer of ['roads','buildings'])for(const f of maps[layer].values()) {
    const bounds=layer==='roads'?expand(bbox(f.pts),f.w/2):bbox(f.p);
    for(const [key,e] of Object.entries(index))if(overlaps(bounds,e.bbox)) {
      // Half-open ownership avoids requiring records only touching the lower boundary.
      if(e.bbox[2]===bounds[0]||e.bbox[3]===bounds[1])continue;
      const t=decoded.get(key);assert.ok(t[layer].some(q=>q.id===f.id),`Missing seam ${layer}/${f.id}/${key}`);
    }
  }
  return {tiles:Object.keys(index).length,bytes,unique:Object.fromEntries(LAYERS.map(k=>[k,maps[k].size]))};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)console.log(JSON.stringify(validateDirectory(process.argv[2]),null,2));
