import test from 'node:test';
import assert from 'node:assert/strict';
import {loadCore,loadCityx,loadKits,prepare} from '../tools/gfx/xb1_lib/data.mjs';
import {assign,gate} from '../js/gfx/kits/signature.js';
import {assignSharded} from '../tools/gfx/xb1_lib/assignment.mjs';
import {layout} from '../js/gfx/kits/grammar.js';
import {variantOf} from '../js/gfx/kits/variant.js';
import {heightOf} from '../js/buildings_data.js';
const kits=loadKits(),core=loadCore();
const buildings=prepare(core.records,kits);
test('XB1 full core gate G1 G2 and grammar invariants',()=>{
 const result=assign(buildings,kits.variants);const g=gate(buildings,result,kits.variants);assert.equal(g.G1,0);assert.equal(g.G2,0);
 for(let i=0;i<buildings.length;i++){
  const r=buildings[i],a=result[i];if(!r.type.kitted)continue;
  for(const pin of ['floors','groundUse','roof','paint'])if(kits.variants[a.kit].params[pin]&&r.rb&&pin!=='paint')assert.ok(pin in r.ctx,`${r.id}: missing ${pin}`);
  const p=variantOf(kits.variants[a.kit],r.variantSeed,a.k,r.ctx),l=layout(r,kits.raw[a.kit],p);
  assert.ok(Math.abs(l.eave-heightOf(r.floors))<=.25,r.id);
  for(const e of l.edges){if(e.role==='party'){assert.equal(e.bays.length,0);continue;}assert.ok(Math.abs(e.bays.reduce((s,b)=>s+b.w,0)-e.length)<=.01,r.id);for(const b of e.bays)assert.ok(b.w>0);}
 }
});
test('XB1 sharded assignment equals single, shuffled input',async()=>{
 const b=buildings.filter(x=>x.type.kitted).slice(0,2000),one=assign(b,kits.variants),two=await assignSharded(b,kits.variants,2);assert.deepEqual(two,one);
 const rev=assign(b.slice().reverse(),kits.variants).reverse();assert.deepEqual(rev,one);
});
test('XB1 40 equal footprints with all real-data pins fixed',()=>{
 const rows=Array.from({length:40},(_,i)=>({src:'rb',id:'synthetic:'+i,area:80,width:4,longSide:20,rectFill:1,cx:i*4+2,cz:10,ring:'core',floors:3,height:10.5,rb:{styleName:'TUBE',roofName:'FLAT',useName:'home',fp:null},tags:null,lm:false,streetKey:'test',along:i*4,front:[i*4+2,0],frontage:4,footprint:[[i*4,0],[i*4+4,0],[i*4+4,20],[i*4,20]],edgeRoles:['front','party','back','party']}));
 const b=prepare(rows,kits);for(const r of b)r.ctx={...r.ctx,floors:3,groundUse:'home',roof:'flat',paint:'p.cream'};
 const g=gate(b,assign(b,kits.variants),kits.variants);assert.equal(g.G1,0);assert.equal(g.G2,0);
});
test('XB1 CITYX gate full joined records',{skip:!process.env.XB1_CSV},async()=>{
 // Exercise the runner's actual coverage and scoped audit on one copy of CITYX.
 const {run}=await import('../tools/gfx/type_buildings.mjs');
 const {default:fs}=await import('node:fs'),{default:os}=await import('node:os'),{default:path}=await import('node:path');
 const out=fs.mkdtempSync(path.join(os.tmpdir(),'xb1r-gate-'));
 try{
  const report=await run({core:false,csv:process.env.XB1_CSV,out}),r=report.sets.cityx;
  assert.equal(r.gate.G1,0);assert.equal(r.gate.G2,0);
  const keys=new Set(r.cellMix.waived.map(c=>c.cell)),audit=r.cellMix.audit;
  for(const key of ['G1','G2','W1','W2SS'])assert.equal(audit[key],0,key+': '+JSON.stringify(audit.pairs));
  for(const c of r.coverage.cellOver85)assert.equal(keys.has(c.cell),false,c.cell);
  assert.equal(r.coverage.waivedNeighbour,0);
 }
 finally{fs.rmSync(out,{recursive:true,force:true});}
});
test('XB1 adjacency is symmetric and finds shared edges across streets',async()=>{
 const {relationships,adjacent}=await import('../js/gfx/kits/signature.js');
 const a={id:'a',type:{kitted:true},streetKey:'one',front:[2,0],frontage:4,footprint:[[0,0],[4,0],[4,8],[0,8]]},b={id:'b',type:{kitted:true},streetKey:'two',front:[6,8],frontage:4,footprint:[[4.2,0],[8,0],[8,8],[4.2,8]]};
 assert.equal(adjacent(a,b),true);assert.equal(adjacent(b,a),true);assert.ok(relationships([a,b]).adj[0].has(1));
 const far={...b,footprint:b.footprint.map(([x,z])=>[x+1,z])};assert.equal(adjacent(a,far),false);
});
test('XB1 adjacency includes large facades whose midpoints exceed 60 m',async()=>{
 const {relationships}=await import('../js/gfx/kits/signature.js');
 const a={type:{kitted:true},streetKey:'long',front:[0,0],frontage:100,footprint:[[-50,0],[50,0],[50,8],[-50,8]]},b={type:{kitted:true},streetKey:'long',front:[101,0],frontage:100,footprint:[[51,0],[151,0],[151,8],[51,8]]};const r=relationships([a,b]);assert.ok(r.adj[0].has(1));assert.equal(r.near[0].size,0);
});
test('XB1 structural tube bays, true rear depth, warehouse eave and D3-K anchors',()=>{
 const base={src:'rb',floors:3,frontEdge:0,longSide:20,footprint:[[0,0],[6,0],[6,20],[0,20]],edgeRoles:['front','party','back','party'],type:{pins:{groundUse:'shop'}},rb:{corner:false}};
 const p={groundH:4,storeyH:3.3,roof:'gable_ton',balconyDepth:.8};
 const data=layout(base,kits.raw.tube_old,p);assert.equal(data.edges[0].bays.length,2);assert.equal(data.storeys.parapet,0);assert.equal(data.rearStep.floorsDown,1);
 assert.equal(data.corner,false);assert.equal(layout({...base,edgeRoles:['front','front','back','side']},kits.raw.tube_old,p).corner,false);
 assert.equal(layout({...base,frontStreetKeys:['a','b']},kits.raw.tube_old,p).corner,true);
 const b=data.shopfront.bays[0],Ho=Math.min(b.H-.45,b.H*.86),Wo=b.W-2*b.pier;
 assert.deepEqual(b.anchors.opening,{at:[0,Ho/2,-b.r],size:[Wo,Ho]});
 assert.equal(b.mount,'storey1');assert.equal(b.anchors.signBand.at[2],b.bp+.03);assert.equal(b.anchors.signBand.size[1],Math.max(.9,Math.min(1.6,.35*b.W)));
 assert.equal(b.frame.out[2],-1);assert.ok(b.anchors.spill);
 const reversed={...base,footprint:base.footprint.slice().reverse(),frontEdge:2,edgeRoles:['back','party','front','party']};
 assert.equal(layout(reversed,kits.raw.tube_old,p).shopfront.bays[0].frame.out[2],-1);
 const wide={...base,footprint:[[0,0],[20,0],[20,6],[0,6]]};assert.equal(layout(wide,kits.raw.tube_old,p).rearStep,undefined);
 const shed=layout({...base,src:'ring',rb:null,floors:1,type:{pins:{groundUse:'home'}}},kits.raw.port_warehouse,{subtype:'portal_shed',eave:8.5,bayL:6,roofForm:'gable',pitch:12});assert.equal(shed.eave,8.5);assert.equal(shed.roof.pitch,12);
 const villa=layout({...base,type:{pins:{groundUse:'home'}}},kits.raw.fr_villa,{roof:'hip',roofPitch:32});assert.equal(villa.roof.pitch,32);
});
