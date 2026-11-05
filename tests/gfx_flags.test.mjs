import test from 'node:test';
import assert from 'node:assert/strict';
import { parseGfx2, parseGfxQA, GFX2_NAMES } from '../js/gfx/flags.js';
test('X0d flags: exact grammar, implications and one warning', () => {
  for (const s of ['', '?gfx2=0', '?gfx2=', '?gfx2=DIET,all']) assert.equal(parseGfx2(s,{warn:()=>{}}).on,false);
  const all=parseGfx2('?gfx2=1'); assert.equal(all.all,true);
  for(const n of GFX2_NAMES) assert.equal(all.has(n),true);
  for(const n of GFX2_NAMES) { const f=parseGfx2('?gfx2='+n); assert.equal(f.has(n),true); assert.equal(f.has('core'),true); assert.equal(f.all,false); }
  const warnings=[], f=parseGfx2('?gfx2=grade,bad,DIET,water',{warn:s=>warnings.push(s)});
  assert.deepEqual([...f.set].sort(),['core','grade','water']); assert.equal(warnings.length,1); assert.equal(f.has('diet'),false);
  assert.equal(parseGfx2('?gfx2=core').has('grade'),false);
});
test('X0d QA parameters cannot enable overrides on a public host', () => {
  const s='?gfx2=grade&qaProfile=T2M&dynres=0.6&lut=identity&fxaa=0';
  assert.deepEqual(parseGfxQA(s,{qa:false}),{});
  assert.deepEqual(parseGfxQA(s,{qa:true}),{profile:'T2M',dynres:.6,lut:'identity',fxaa:false});
  assert.deepEqual(parseGfxQA('?qaProfile=t3&dynres=.49&lut=red&fxaa=2',{qa:true}),{});
  for(const dynres of ['off','auto','0.5','1']) assert.ok('dynres' in parseGfxQA('?dynres='+dynres,{qa:true}));
});
test('X0d explicit zero wins over diagnostic parameters and all implies every known subsystem',()=>{
 const f=parseGfx2('?gfx2=0&qaProfile=T3&dynres=.8&lut=identity&fxaa=1',{qa:true});assert.equal(f.on,false);assert.equal(f.set.size,0);assert.equal(f.source,'url');
 const absent=parseGfx2('');assert.equal(absent.source,'absent');assert.equal(absent.has('core'),false);
});
