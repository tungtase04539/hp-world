import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { simplify,stitchRelations,clipRing,pointInPolygon,waterRaster,waterKind,polygonGeometry } from '../tools/data/ring_water.mjs';
import { toGeo,absArea,readRing } from '../tools/data/ring_common.mjs';
import { SQUARE } from '../tools/data/ring_sectors.mjs';
const geo=pts=>pts.map(p=>toGeo(...p));
test('simplify parity evaluates only the original repo function text',()=>{
  const source=fs.readFileSync('tools/process_osm.mjs','utf8'),start=source.indexOf('function simplify('),end=source.indexOf('\n}',start)+2;
  assert.ok(start>=0&&end>start);const original=new Function(source.slice(start,end)+'; return simplify;')();
  let seed=17;const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(let n=0;n<80;n++){const pts=Array.from({length:n},(_,i)=>[i*2,Math.sin(i)*random()*10]);if(n>5&&n%3===0)pts.push(pts[0]);for(const tol of [0,.1,1.5,20])assert.deepEqual(simplify(pts,tol),original(pts,tol));}
});
test('relation stitching reverses members, assigns a hole only to the smallest outer and logs open rings',()=>{
  const m=(role,pts)=>({type:'way',role,geometry:geo(pts)}),log=[];
  const rows=stitchRelations([{id:1,members:[m('outer',[[0,0],[100,0]]),m('outer',[[0,100],[0,0]]),m('outer',[[0,100],[100,100],[100,0]]),m('outer',[[10,10],[90,10],[90,90],[10,90],[10,10]]),m('inner',[[20,20],[30,20],[30,30]]),m('inner',[[20,20],[20,30],[30,30]]),m('outer',[[200,200],[210,210]])]}],log);
  assert.equal(rows.length,2);assert.equal(rows.reduce((n,r)=>n+r.holes.length,0),1);assert.equal(rows.find(r=>r.holes.length).outer.length,5);assert.deepEqual(log,[{id:1,outerOpen:1,innerOpen:0,orphanHoles:0}]);
  const withHole=rows.find(r=>r.holes.length),g=polygonGeometry(withHole.outer,withHole.holes,{clip:false});assert.ok(Math.abs(g.area-6300)<.1);
});
test('square clipping and water classification preserve islands and wetland exclusion',()=>{
  const square=[[-20,-20],[20,-20],[20,20],[-20,20]],hole=[[-5,-5],[5,-5],[5,5],[-5,5]];
  assert.equal(absArea(clipRing(square,-10,10,-10,10)),400);assert.equal(clipRing([[30,30],[40,30],[40,40]],-10,10,-10,10).length,0);
  assert.equal(pointInPolygon(0,0,square,[hole]),false);assert.equal(pointInPolygon(10,10,square,[hole]),true);
  assert.equal(waterKind({natural:'wetland',water:'river'},50000),'wetland');assert.equal(waterKind({natural:'water'},20000),'lake');assert.equal(waterKind({natural:'water'},19999),'pond');assert.equal(waterKind({landuse:'aquaculture'},1000),'aquaculture');
  const r=waterRaster([{kind:'wetland',outer:square,holes:[]}],10,{minX:-20,maxX:20,minZ:-20,maxZ:20});assert.equal(r.data.reduce((a,b)=>a+b,0),0);
});
test('20 m scanline raster matches brute force on 20000 deterministic cell centres',()=>{
  const polygons=readRing('tools/data/ring','water').polygons,raster=waterRaster(polygons,20,SQUARE);
  assert.equal(raster.width,1035);assert.equal(raster.height,1035);let seed=20261105,mismatches=0;
  for(let n=0;n<20000;n++){
    seed=Math.imul(seed,1664525)+1013904223>>>0;const id=seed%raster.data.length,x=SQUARE.minX+(id%raster.width+.5)*20,z=SQUARE.minZ+(Math.floor(id/raster.width)+.5)*20;
    const brute=polygons.some(p=>p.kind!=='wetland'&&pointInPolygon(x,z,p.outer,p.holes));if(+brute!==raster.data[id])mismatches++;
  }
  assert.equal(mismatches,0);
});
test('scanline uses union across overlapping polygons and subtraction within each polygon',()=>{
  const a={outer:[[0,0],[100,0],[100,100],[0,100]],holes:[[[20,20],[80,20],[80,80],[20,80]]]},b={outer:[[50,0],[150,0],[150,100],[50,100]],holes:[]};
  const r=waterRaster([a,b],10,{minX:0,maxX:150,minZ:0,maxZ:100});
  for(let j=0;j<r.height;j++)for(let i=0;i<r.width;i++)assert.equal(r.data[j*r.width+i],+([a,b].some(p=>pointInPolygon((i+.5)*10,(j+.5)*10,p.outer,p.holes))));
});
test('Tier 2 BFS finds 8-connected components and respects a dry seed',async()=>{
  const {floodComponents}=await import('../tools/data/ring_lib/analysis.mjs');
  const data=new Uint8Array([1,0,0,0,0, 0,1,0,0,1, 0,0,1,0,1]);
  const r=floodComponents(data,5,3,0);assert.equal(r.components.length,2);assert.deepEqual(r.components.map(c=>c.cells).sort(),[2,3]);assert.equal(r.labels[0],r.labels[12]);assert.notEqual(r.labels[0],r.labels[9]);assert.equal(r.seedComponent,r.labels[0]);assert.equal(floodComponents(data,5,3,2).seedComponent,-1);
});
