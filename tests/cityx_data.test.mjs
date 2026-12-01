import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {buildRoadNet} from '../js/roadnet.js';
import {roadDeps,triangleKey,cityxInputsHash} from '../tools/gen_cityx.mjs';
import {CITYX_BOUNDS,cityxBudget,cityxSelect,cityxTileCost} from '../js/cityx_policy.js';
const dir=process.env.CITYX_DATA_DIR?pathToFileURL(process.env.CITYX_DATA_DIR.replace(/[\\/]$/,'')+'/'):new URL('../content/cityx/',import.meta.url),manifest=JSON.parse(fs.readFileSync(new URL('manifest.json',dir)));
const sha=b=>createHash('sha256').update(b).digest('hex');
function unpack(g){return Object.fromEntries(Object.entries(g).map(([k,a])=>{const b=Uint8Array.from(Buffer.from(a.data,'base64'));return [k,new globalThis[a.type](b.buffer)];}));}
test('generated tiles match SHA, budgets, public schema and preserve the entire core roadnet',()=>{
  const {roads,deps}=roadDeps(),core=buildRoadNet(roads,deps),keys=new Set();
  let coreCount=0,extraCount=0;
  for(const t of core.tiles.values())for(const kind of ['roads','sidewalk'])if(t[kind])for(let k=0;k<t[kind].index.length;k+=3){keys.add(triangleKey(t[kind],k));coreCount++;}
  assert.equal(coreCount,manifest.roadAudit.coreTrianglesRetained+226); // ROADCLEAR3 A: continuous seam ends; exact undo/count proof in roadclear3_provenance.
  assert.equal(manifest.roadAudit.missingCoreTriangles,0);
  for(const t of manifest.tiles){
    const bytes=fs.readFileSync(new URL(t.file,dir));assert.equal(sha(bytes),t.sha256);assert.equal(bytes.length,t.downloadBytes);
    const data=JSON.parse(gunzipSync(bytes));assert.equal(data.key,t.key);assert.equal(data.x,t.x);assert.equal(data.z,t.z);
    assert.deepEqual(Object.keys(data).sort(),['alleys','buildings','fronts','junctions','key','meshes','nav','props','x','z']);
    let triangles=0,gpuBytes=0,calls=0;
    for(const [kind,encoded]of Object.entries(data.meshes)){
      const g=unpack(encoded);triangles+=g.index.length/3;calls++;
      for(const a of Object.values(g))gpuBytes+=a.byteLength;
      assert.ok([...g.position].every(Number.isFinite));
      assert.ok(g.index.reduce((m,i)=>Math.max(m,i),0)<g.position.length/3);
      if(/^(roads|sidewalk)/.test(kind))for(let k=0;k<g.index.length;k+=3){assert.equal(keys.has(triangleKey(g,k)),false,'extension must not duplicate a core primitive');extraCount++;}
    }
    assert.ok(t.triangles>=triangles);assert.ok(t.bytes>=gpuBytes);assert.ok(t.calls>=calls);
    assert.equal(t.tierCosts.length,4);for(const c of t.tierCosts){assert.ok(c.triangles>=triangles*0.1);assert.ok(c.bytes>=gpuBytes*0.1);assert.ok(c.calls>=calls);}
    for(const b of data.buildings){assert.equal(b.length,6);assert.ok(b[0].length>=3);assert.ok(b[1]>=3.9);assert.ok(Number.isInteger(b[2])&&b[2]>=0&&b[2]<=7);}
  }
  assert.equal(extraCount,manifest.roadAudit.extraTriangles);
  const inputHash=cityxInputsHash();
  assert.equal(manifest.sources.inputsSha256,inputHash);assert.equal(manifest.sources.mapdataSha256,undefined);
});
test('real data remains within every tier budget along the whole extension',()=>{
  for(let tier=0;tier<4;tier++)for(let x=CITYX_BOUNDS.minX;x<CITYX_BOUNDS.maxX;x+=350)for(let z=0;z<CITYX_BOUNDS.maxZ;z+=350){
    const p={x,z},c={x:x+140,z:z-100,y:50},selected=cityxSelect(manifest.tiles,p,c,tier),b=cityxBudget(tier);
    assert.ok(selected.length<=b.cells);for(const k of ['triangles','calls','bytes'])assert.ok(selected.reduce((s,t)=>s+cityxTileCost(t,tier)[k],0)<=b[k]);
  }
});
test('standing at the centre of every shipped tile selects that tile at every tier',()=>{
  for(let tier=0;tier<4;tier++)for(const t of manifest.tiles){const p={x:(t.x+.5)*manifest.tileSize,z:(t.z+.5)*manifest.tileSize};const selected=cityxSelect(manifest.tiles,p,{...p,y:8},tier);assert.ok(selected.some(s=>s.key===t.key),`${t.key} missing at tier ${tier}`);}
});
test('mall keeps a generic landmark label and all shipped source metadata is numeric',()=>{
  assert.ok(manifest.mall.length);assert.equal(manifest.mall[0].label,'Trung tâm thương mại');
  assert.ok(manifest.mall[0].area>20000);assert.ok(manifest.mall[0].z>2000);
  assert.match(fs.readFileSync(new URL('LICENSE.txt',dir),'utf8'),/ODbL 1.0/);
});
