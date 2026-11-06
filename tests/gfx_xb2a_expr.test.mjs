import test from 'node:test';
import assert from 'node:assert/strict';
import {evalExpr} from '../js/gfx/kits/expr.js';
import {normalizeKit,expandModule} from '../js/gfx/kits/dialects.js';
import {families,json,expressions} from './fixtures/gfx_xb2a/inputs.mjs';
test('XB2a expression parser: precedence, laziness, strings, hostile/unknown input',()=>{
 assert.equal(evalExpr('1+2*3 < 8 ? max(4, 2) : absent',{}),4);
 assert.equal(evalExpr("mount=='storey1' ? bp+0.03 : 0.05",{mount:'storey1',bp:1}),1.03);
 assert.equal(evalExpr('$width*2',{width:3}),6);
 assert.equal(evalExpr('clamp(-2,0,1) + abs(-3) + floor(1.8) + round(1.5)',{}),6);
 for(const src of ['globalThis.x','constructor.constructor(1)','x[0]','1;2','1+','foo(3)','2**3'])assert.throws(()=>evalExpr(src,{_context:'kit/module'}),/kit\/module/);
 assert.throws(()=>evalExpr('missing',{_context:'tube_old/window'}),/tube_old\/window.*missing|missing.*tube_old\/window/);
});
test('XB2a numeric p collision recovers the two authored positions and seeded probabilities',()=>{
 for(const [family,module,centre,probability]of [['f10_suburban','window',[.6,1.5,.15],.5],['f11_estate','balcony',['w/2',1.12,'d'],.6]]){
  const norm=normalizeKit(json('content/gfx/kits/'+family+'.json')),part=norm.modules[module].parts[2];assert.deepEqual(part.centre,centre);assert.equal(part.probability,probability);assert.ok(norm.invalidFields.some(s=>s.includes('centre recovered')));
  let count=0;for(let i=0;i<1000;i++){const vars={id:'repair:'+i,W:4,H:3.4,frontage:4,'balcony.depth':1.1,d:1.1},a=expandModule(norm,module,vars,'T3'),b=expandModule(norm,module,vars,'T1');const high=a.find(p=>p.sourceIndex===2),low=b.find(p=>p.sourceIndex===2);assert.equal(!!low,!!high);if(high){count++;assert.ok(high.centre.every(Number.isFinite));}}
  assert.ok(Math.abs(count/1000-probability)<.06,family+' authored probability');
 }
});
test('XB2a every authored expression matches committed reference oracle',()=>{
 const oracle=json('tests/fixtures/gfx_xb2a/expr_expected.json');const seen=new Set();
 for(const row of oracle.rows){for(let i=0;i<oracle.variables.length;i++)assert.deepEqual(evalExpr(row.src,oracle.variables[i]),row.values[i],row.src);seen.add(row.src);}
 for(const family of families)for(const e of expressions(json('content/gfx/kits/'+family+'.json')))assert.ok(seen.has(e.src),family+':'+e.src);
 for(const e of expressions(json('content/gfx/shopfront/shopfront_plugins.json')))assert.ok(seen.has(e.src),'D3K:'+e.src);
});
test('XB2a all dialect modules normalize with complete field accounting',()=>{
 for(const family of families){const raw=json('content/gfx/kits/'+family+'.json'),n=normalizeKit(raw),source=Array.isArray(raw.modules)?raw.modules:Object.values(raw.modules);assert.equal(Object.keys(n.modules).length,source.length);assert.deepEqual(n.unknownFields,[],family);for(const m of Object.values(n.modules))assert.ok(m.source);}
 const d3=normalizeKit(json('content/gfx/shopfront/shopfront_plugins.json'));assert.deepEqual(d3.unknownFields,[]);assert.equal(d3.dialect,'d3k');for(const m of Object.values(d3.modules))for(const p of m.parts){assert.equal(p.night,!!(p.source.night||p.source.emitNight));if(p.source.opacity!=null)assert.equal(p.opacity,p.source.opacity);if(p.source.backing!=null)assert.equal(p.backing,p.source.backing);}
 const raw={family:'test',modules:{x:{parts:[{t:'p',p:[0,1,0],s:[1,2],m:'wall',surprise:42}]}}};assert.ok(normalizeKit(raw).unknownFields.includes('test/x/0.surprise'));
 assert.throws(()=>expandModule(normalizeKit({family:'bad',modules:{x:{parts:[{t:'b',p:['missing',0,0],s:[1,1,1],m:'wall'}]}}}),'x',{},'T3'),/bad\/x.*missing|missing.*bad\/x/);
});
