import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
import {loadPlanTable,recordFromPlan} from '../js/gfx/kits/plan.js';
import * as packed from '../js/gfx/kits/plan_core_data.js';
import {kitCost,fittingRadius,cameraView,visibleEntry} from '../tools/gfx/kit_cost.mjs';
import {loadCore,prepare,loadKits} from '../tools/gfx/xb1_lib/data.mjs';
import {variantOf} from '../js/gfx/kits/variant.js';
import {layout} from '../js/gfx/kits/grammar.js';
import {assembleBuilding} from '../js/gfx/kits/assemble.js';
import {budgetFor,SHARES} from '../js/gfx/budget.js';
test('XB2a committed compact plan rebuilds 2000 seeded XB1 layouts and params exactly',()=>{
 const table=loadPlanTable(packed),{D,records}=loadCore(),kits=loadKits(),offline=prepare(records,kits);assert.equal(table.count,D.nB);assert.ok(fs.statSync(new URL('../js/gfx/kits/plan_core_data.js',import.meta.url)).size<=1.5*1024*1024);
 const variantRoot=new URL('../content/gfx/kits/variant/',import.meta.url),sha=b=>createHash('sha256').update(b).digest('hex'),variantFiles=Object.fromEntries(fs.readdirSync(variantRoot).filter(p=>p.endsWith('.json')).sort().map(p=>[p,sha(fs.readFileSync(new URL(p,variantRoot)))]));assert.deepEqual(table.sources.variantFiles,variantFiles,'Regenerate plan after variant/paint edits');assert.equal(table.sources.variant_tables,sha(JSON.stringify(variantFiles)));
 for(let n=0;n<2000;n++){const b=(Math.imul(n,7919)+17)%D.nB,r=recordFromPlan(table,D,b),ref=offline[b];assert.deepEqual(r.ctx,ref.ctx);assert.equal(r.variantSeed,ref.variantSeed);if(!table.kitAt(b))continue;const k=table.retryAt(b),raw=kits.raw[table.kitAt(b)],v=kits.variants[table.kitAt(b)],a=variantOf(v,r.variantSeed,k,r.ctx),expected=variantOf(v,ref.variantSeed,k,ref.ctx);assert.deepEqual(a,expected);assert.deepEqual(layout(r,raw,a),layout(ref,raw,expected));}
});
test('XB2a cost keeps off-screen resident shadow casters and offers a fitting radius',async()=>{
 const limits=budgetFor('T3'),share=SHARES.T3.trisTotal.kits,entries=[{id:'behind',cx:0,cz:-10,cell:[0,-1],chunks:[{poolKey:'p',kind:'opaque',tris:10,bytes:100}]}],views=[{id:'forward',x:0,z:0,y:1.6,yaw:0,direct:true}];
 const result=await kitCost({profile:'T3',entries,views});assert.equal(result.views[0].trisMain,0);assert.ok(result.views[0].trisShadow>0);assert.ok(result.views[0].callsShadow>0);
 const costly=[{id:'far',cx:50,cz:0,cell:[0,0],chunks:[{poolKey:'p',kind:'opaque',tris:Math.ceil(limits.trisTotal*share)+1,bytes:100}]}],circle=[{id:'all',x:0,z:0}];
 const over=await kitCost({profile:'T3',entries:costly,views:circle});assert.equal(over.ok,false);const fit=await fittingRadius(over,circle);assert.ok(fit.fits);assert.ok(fit.radius<50);assert.equal(fit.worstTris.trisTotal,0);
 const camera=cameraView({position:[0,0,0],quaternion:[0,0,0,1],fov:60,aspect:1,near:.1,far:100});assert.equal(visibleEntry({cx:0,cz:-10,height:2},camera,20),true);assert.equal(visibleEntry({cx:0,cz:10,height:2},camera,20),false);
});
test('XB2a synthetic two-cell cost counts batch calls, triangles and profile shares exactly',async()=>{
 const entries=[{id:'a',cx:5,cz:0,cell:[0,0],chunks:[{poolKey:'p',kind:'opaque',tris:10,bytes:100}],emit:{tris:2,bytes:20}},{id:'b',cx:305,cz:0,cell:[1,0],chunks:[{poolKey:'p',kind:'opaque',tris:20,bytes:200}],emit:{tris:2,bytes:20}}];
 const result=await kitCost({profile:'T1',views:[{id:'both',X:0,Z:0}],entries,radius:400});const row=result.views[0];assert.equal(row.callsMain,4);assert.equal(row.trisMain,34);assert.equal(row.callsShadow,0);assert.equal(row.bytes,340);assert.equal(result.limits.calls,budgetFor('T1').callsTotal*SHARES.T1.callsTotal.kits);
 const t0=await kitCost({profile:'T0',views:[{id:'none',X:0,Z:0}],entries});assert.equal(t0.views[0].trisMain,0);assert.equal(t0.limits.share,null);
});

test('XB2a core nested parts survive combined massing caps across profiles',()=>{
 const table=loadPlanTable(packed),{D}=loadCore(),kits=loadKits(),catalog=JSON.parse(fs.readFileSync(new URL('../content/gfx/materials.json',import.meta.url))),indices=new Set([93,292,393]);for(let n=0;n<2000;n++)indices.add((Math.imul(n,7919)+17)%table.count);
 for(const b of indices){const rec=recordFromPlan(table,D,b);if(!rec.type.kitted)continue;const kitRaw=kits.raw[rec.kit],params=variantOf(kits.variants[rec.kit],rec.variantSeed,rec.k,rec.ctx),input={rec,kitRaw,params,lay:layout(rec,kitRaw,params),catalog};let previous=new Set();for(const profile of ['T1','T2M','T2','T3']){const a=assembleBuilding({...input,profile}),keys=new Set(a.parts.map(p=>p.key));for(const key of previous)assert.ok(keys.has(key),b+'/'+rec.kit+'/'+profile+' lost '+key);previous=keys;}}
});
