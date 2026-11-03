import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';

const dir=process.env.CITYX_DATA_DIR||fileURLToPath(new URL('../content/cityx/',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const cells=manifest.tiles.map(t=>JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,t.file)))));
const uniqueBuildings=[...new Map(cells.flatMap(t=>t.buildings.map(b=>[JSON.stringify(b),b]))).values()];

test('J9 lamps start at the 1600 m core boundary and keep a 32 m street rhythm',()=>{
  const lamps=cells.flatMap(t=>t.props.filter(p=>p[2]===1));
  assert.ok(lamps.every(p=>Math.hypot(p[0],p[1])>=1600),'core owns lamps inside 1600 m');
  const band=lamps.filter(p=>Math.hypot(p[0],p[1])<1840);
  assert.ok(band.length>=50,`only ${band.length} lamps in the formerly dark strip`);
  // Independent projection onto the straight Lach Tray segment; opposite
  // sidewalks are measured separately, with junction/footprint gaps allowed.
  const a=[889,996],b=[1249,1815],length=Math.hypot(b[0]-a[0],b[1]-a[1]);
  const ux=(b[0]-a[0])/length,uz=(b[1]-a[1])/length;
  const points=band.map(p=>({along:(p[0]-a[0])*ux+(p[1]-a[1])*uz,across:-(p[0]-a[0])*uz+(p[1]-a[1])*ux}));
  let pairs=0;
  for(const side of [-1,1]){
    const row=points.filter(p=>Math.abs(p.across-side*7.75)<.03).sort((a,b)=>a.along-b.along);
    assert.ok(row.length>=3,`missing street lamps on side ${side}`);
    for(let i=1;i<row.length;i++){
      const spacing=row[i].along-row[i-1].along;
      assert.ok(spacing>=31.97&&spacing<=96.03,`unsafe lamp gap ${spacing} m`);
      assert.ok(Math.abs(spacing/32-Math.round(spacing/32))<.001);
      if(spacing<32.03)pairs++;
    }
  }
  assert.ok(pairs>=4,'retain uninterrupted 32 m runs on both sidewalks');
});

test('J9 licensed footprints reach the east and south boundary cells',()=>{
  assert.equal(cells.length,104);
  for(const cell of cells.filter(t=>t.x===8||t.z===6)){
    const east=cell.buildings.filter(b=>b[0].some(p=>p[0]>=4020));
    const south=cell.buildings.filter(b=>b[0].some(p=>p[1]>=3120));
    if(cell.x===8)assert.ok(east.length>0,`${cell.key}: no footprints within 30 m of the east bound`);
    if(cell.z===6)assert.ok(south.length>0,`${cell.key}: no footprints within 30 m of the south bound`);
  }
});

test('J9 Overture provenance identifies the complete licensed CITYX extract',()=>{
  const source=JSON.parse(fs.readFileSync(path.join(dir,'OVERTURE_SOURCE.json')));
  assert.equal(source.release,'2026-09-23.0');
  assert.deepEqual(source.bbox,[106.659,20.828,106.722,20.867]);
  assert.equal(source.rows,80994);assert.equal(source.sha256,manifest.sources.csvSha256);
  assert.match(source.licenses.join(' '),/ODbL.*CDLA-Permissive-2.0/);
  if(process.env.J9_CITYX_CSV){
    const raw=fs.readFileSync(process.env.J9_CITYX_CSV);
    assert.equal(createHash('sha256').update(raw).digest('hex'),source.sha256);
    assert.equal(raw.toString('utf8').trimEnd().split(/\r?\n/).length-1,source.rows);
  }
});

test('J9 every authored footprint has at least 2.5 m width after clipping and rounding',()=>{
  // Every point-pair direction includes all hull edges. This independent
  // projection audit does not call the generator's hull/caliper helper.
  for(const [P]of uniqueBuildings){
    for(let i=0;i<P.length;i++)for(let j=i+1;j<P.length;j++){
      const dx=P[j][0]-P[i][0],dz=P[j][1]-P[i][1],length=Math.hypot(dx,dz);if(length<1e-8)continue;
      let min=Infinity,max=-Infinity;
      for(const p of P){const v=((p[0]-P[i][0])*dz-(p[1]-P[i][1])*dx)/length;min=Math.min(min,v);max=Math.max(max,v);}
      assert.ok(max-min>=2.5-1e-7,`thin footprint at ${P[0]}: ${max-min} m`);
    }
  }
});
