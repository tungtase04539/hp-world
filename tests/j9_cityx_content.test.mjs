import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {gunzipSync} from 'node:zlib';

const dir=process.env.CITYX_DATA_DIR||fileURLToPath(new URL('../content/cityx/',import.meta.url));
const manifest=JSON.parse(fs.readFileSync(path.join(dir,'manifest.json')));
const cells=manifest.tiles.map(t=>JSON.parse(gunzipSync(fs.readFileSync(path.join(dir,t.file)))));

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
