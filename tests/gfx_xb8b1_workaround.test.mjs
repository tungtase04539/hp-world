import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import * as cityxBuilder from '../tools/gfx/cityx_build.mjs';
const {buildCityxGfx}=cityxBuilder;
import {materialPlacement} from '../js/gfx/kits/lod0.js';
import {buildLod1Chunks} from '../js/gfx/kits/lod1.js';
import {loadKits} from '../tools/gfx/xb1_lib/data.mjs';
import {planCards} from '../tools/gfx/bake_kit_cards.mjs';
import {createTokens} from '../js/gfx/materials/tokens.js';
const fixture=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/workarounds.json',import.meta.url)));
const catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url)));
const sha=s=>createHash('sha256').update(s).digest('hex');
function checkChunks(built,cards){
  assert.ok(built.tris>0);
  const materialIds=new Set(catalog.materials.map(r=>r.uid)),sets=new Set(cards.sets.map(s=>'KITCARD/'+s.id));
  for(const c of built.chunks){
    for(const [key,buffer] of Object.entries(c))if(ArrayBuffer.isView(buffer))assert.ok(buffer.every(Number.isFinite),key);
    assert.ok(c.index.length%3===0);
    assert.ok(c.index.every(i=>Number.isInteger(i)&&i>=0&&i<c.positions.length/3));
    if(c.kind==='lod2')continue;
    assert.ok(c.gfxMat.every(i=>Number.isInteger(i)&&i>=0&&i<c.uids.length));
    for(const uid of c.uids){
      assert.ok(materialIds.has(uid)||sets.has(uid)||['flat:metal','flat:glass'].includes(uid),uid);
      if(!uid.startsWith('KITCARD/'))assert.ok(materialPlacement(uid,{profile:'T1',catalog,capacities:1}).poolKey);
    }
  }
}
test('XB8b1 six attached duplicate-boundary rows build finite LOD1 T3/T1 and LOD2',async()=>{
  assert.equal(fixture.records.length,6);
  const cells=new Set();
  for(const f of fixture.records){
    const r=f.record;cells.add(r.cells[0]);
    assert.equal(sha(f.source.wkt),r.sourceWktSha256,'exact attached WKT');
    assert.equal(f.source.id,r.sourceId);
    assert.ok(r.id.startsWith('cx:'+r.sourceId+':'));
    assert.ok(r.footprint.some((p,i,P)=>p[0]===P[(i+1)%P.length][0]&&p[1]===P[(i+1)%P.length][1]));
    const before=structuredClone(r),result=await buildCityxGfx({rows:[r]});
    assert.equal(result.plan.length,1);
    assert.deepEqual(result.plan[0].footprint,r.footprint,'source/collision footprint is retained');
    assert.equal(result.plan[0].height,r.height);assert.equal(result.plan[0].floors,r.floors);
    for(const kind of ['lod1T3','lod1T1','lod2'])checkChunks(result.geometry[0][kind],result.cards);
    assert.deepEqual(r,before,'fixture is never mutated');
  }
  assert.deepEqual([...cells].sort(),['-1,4','-2,3','-2,4','5,-1','6,-1','8,4'].sort());
});
test('XB8b1 cell -1,6 flat:metal resolves to the existing opaque token material',async()=>{
  const f=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb8b1/flat_metal.json',import.meta.url))),kits=loadKits();
  assert.equal(f.cell,'-1,6');assert.ok(f.rec.cells.includes(f.cell));assert.equal(sha(f.source.wkt),f.rec.sourceWktSha256);
  const input={rec:f.rec,kitRaw:kits.raw[f.kit],params:f.params,lay:f.lay,paints:kits.paints,catalog},cards=await planCards({inputs:[input],materials:catalog});
  for(const profile of ['T1','T3']){const built=buildLod1Chunks(input,{profile,cards,catalog});checkChunks(built,cards);assert.ok(built.chunks.some(c=>c.kind==='opaque'&&c.uids.includes('flat:metal')));}
  const options={profile:'T1',catalog,capacities:1},placement=materialPlacement('flat:metal',options);
  assert.equal(placement.kind,'opaque');assert.ok(placement.poolKey);
  assert.ok(createTokens(catalog).token('metal.stainless').albedo_srgb.typ.every(Number.isFinite));
});
test('XB8b1 importance selection prioritizes landmarks, height and main street fronts deterministically',()=>{
  assert.equal(typeof cityxBuilder.selectCityxLod1,'function','importance selector is exported');
  const {selectCityxLod1}=cityxBuilder;
  const base={height:10,frontage:5,frontDistance:8,streetClass:'r'};
  const rows=[{...base,id:'back',frontDistance:40},{...base,id:'front'}, {...base,id:'avenue',streetClass:'p'}, {...base,id:'tall',height:40}, {...base,id:'landmark',lm:true}];
  assert.deepEqual([...selectCityxLod1(rows,.6)],['landmark','tall','avenue']);
  assert.deepEqual([...selectCityxLod1(rows.slice().reverse(),.6)],['landmark','tall','avenue']);
});
