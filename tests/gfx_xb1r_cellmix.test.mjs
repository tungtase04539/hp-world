import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {rules} from '../js/gfx/kits/types.js';
import {loadKits,prepare} from '../tools/gfx/xb1_lib/data.mjs';
import {assign,finishAssignment,relationships} from '../js/gfx/kits/signature.js';
import {assignSharded} from '../tools/gfx/xb1_lib/assignment.mjs';
import {signature,variantOf,visualDistance} from '../js/gfx/kits/variant.js';
import {bounds,facingRows,pinRows} from './fixtures/gfx_xb1r/rows.mjs';

const readPolicy=()=>JSON.parse(fs.readFileSync(new URL('../content/gfx/cell_mix.json',import.meta.url)));
const kits=loadKits();
test('XB1R smallHouse uses the named E6 rule and measured boundaries',async()=>{
 const {smallHouse}=await import('../tools/gfx/xb1_lib/cellmix.mjs'),p=readPolicy(),b=bounds();
 const rule=rules.rules.find(r=>r.id===p.smallHouseWaiver.footprintRule);assert.ok(rule);assert.equal(rule.then.family,'tube');
 const rec={type:{family:'tube'},area:b.area,width:b.width};assert.equal(smallHouse(rec),true);
 assert.equal(smallHouse({...rec,area:b.area+1}),true);assert.equal(smallHouse({...rec,width:b.width+1}),true);
 assert.equal(smallHouse({...rec,area:b.area+1,width:b.width+1}),false);
 assert.equal(smallHouse({...rec,type:{family:'civic'}}),false);
});
test('XB1R cell mix waives only a small-house share above the family cap',async()=>{
 const {cellMix}=await import('../tools/gfx/xb1_lib/cellmix.mjs'),b=bounds(),buildings=[];
 const add=(cell,n,family,small=true)=>{for(let i=0;i<n;i++)buildings.push({id:cell+':'+buildings.length,src:'cityx',type:{family,rule:small?'e6_tube':'fallback'},area:b.area+(small?0:1),width:b.width+(small?0:1),cells:[cell]});};
 add('waived',65,'tube');add('waived',5,'civic');add('mixed',55,'tube');add('mixed',10,'tube',false);add('mixed',5,'civic');add('collective',70,'collective_old');add('sparse',59,'tube');
 const rows=cellMix(buildings,readPolicy()),byCell=Object.fromEntries(rows.map(r=>[r.cell,r]));
 assert.deepEqual(rows.map(r=>r.cell),['collective','mixed','sparse','waived']);
 assert.deepEqual(rows,cellMix(buildings.slice().reverse(),readPolicy()));
 for(const [cell,overCap,waived]of [['waived',true,true],['mixed',true,false],['collective',true,false],['sparse',false,false]]){
  assert.equal(byCell[cell].overCap,overCap,cell);assert.equal(byCell[cell].waived,waived,cell);
 }
 assert.equal(byCell.mixed.top.count,65);assert.equal(byCell.mixed.smallCount,55);assert.equal(byCell.mixed.nonSmall.length,10);
 const edge={...buildings[0],cells:['a','b','a']};assert.deepEqual(cellMix([edge],readPolicy()).map(r=>[r.cell,r.n]),[['a',1],['b',1]]);
});
test('XB1R prepare marks small kitted non-core records without cell context',()=>{
 for(const src of ['cityx','band','ring','hlod','rb']){
  const records=facingRows(src),prepared=prepare(records,kits);assert.ok(prepared.every(b=>src==='rb'?!('strictNeighbour'in b):b.strictNeighbour===true),src);
  const subset=prepare(records.slice(5,9).map(b=>({...b,cells:['halo']})),kits);
  assert.deepEqual(subset.map(b=>b.strictNeighbour),prepared.slice(5,9).map(b=>b.strictNeighbour));
 }
 const b=bounds(),notSmall=prepare([{...facingRows()[0],area:b.area+1,width:b.width+1,longSide:b.width+2}],kits)[0];
 assert.equal('strictNeighbour'in notSmall,false);
 const civic=prepare([{...facingRows()[0],tags:{class:'civic'}}],kits)[0];assert.equal('strictNeighbour'in civic,false);
});
test('XB1R wide radius is symmetric across streets and absent without strict houses',()=>{
 const b=pinRows(prepare(facingRows(),kits),kits),rel=relationships(b);assert.ok(rel.wide);
 assert.equal(rel.near[0].has(30),false);assert.equal(rel.wide[0].has(30),true);assert.equal(rel.wide[30].has(0),true);
 const limit=[{...b[0],front:[0,0]},{...b[30],front:[60,0]},{...b[31],front:[60.01,0]}],r=relationships(limit);
 assert.equal(r.wide[0].has(1),true);assert.equal(r.wide[0].has(2),false);
 assert.equal('wide'in relationships(prepare(facingRows('rb'),kits)),false);
});
test('XB1R facing rows obey mandatory identity and adjacent distance, with deterministic sharding',async()=>{
 const {strictAudit}=await import('../tools/gfx/xb1_lib/cellmix.mjs'),b=pinRows(prepare(facingRows(),kits),kits),one=assign(b,kits.variants),scope=new Set(b.map((_,i)=>i));
 const g=strictAudit(b,one,kits.variants,scope);assert.deepEqual([g.G1,g.G2,g.W1,g.W2SS],[0,0,0,0],JSON.stringify(g));
 assert.deepEqual(await assignSharded(b,kits.variants,2),one);
 const shuffled=b.filter((_,i)=>i%2).concat(b.filter((_,i)=>!(i%2))),other=assign(shuffled,kits.variants),byId=new Map(shuffled.map((b,i)=>[b.id,other[i]]));
 assert.deepEqual(b.map(b=>byId.get(b.id)),one);
});
test('XB1R core RB facing rows deep-equal the frozen base algorithm',()=>{
 // Produced ONCE in /work/base (noibo signature.js), using prepare(), facingRows('rb'),
 // pinRows(), then assign(). The evidence script generate_fixture.mjs records the command.
 const expected=JSON.parse(fs.readFileSync(new URL('./fixtures/gfx_xb1r/rb_base.json',import.meta.url))),b=pinRows(prepare(facingRows('rb'),kits),kits);
 assert.deepEqual(assign(b,kits.variants),expected);
});

function pair(kit,seed=2,adj=false){
 const b=pinRows(prepare(facingRows(),kits),kits),a={...b[0],id:'a',variantSeed:1,type:{...b[0].type,kit:'fixture'},ctx:{}},c={...b[30],id:'b',variantSeed:seed,type:{...b[30].type,kit:'fixture'},ctx:{}};
 if(adj){c.footprint=a.footprint.map(([x,z])=>[x+a.frontage,z]);c.front=[a.front[0]+a.frontage,a.front[1]];}
 return [a,c];
}
const toyKit=()=>({family:'fixture',params:{a:{type:'int',min:0,max:1},b:{type:'int',min:0,max:1},noise:{type:'int',min:0,max:1000000}},sigKeys:['a','b','noise'],neighbour:{keys:['a','b'],minDistance:3,tries:4,force:[]}});
const initial=(b,kit)=>b.map(b=>({family:'tube',kit:'fixture',k:0,sig:signature(kit,variantOf(kit,b.variantSeed,0,b.ctx)),forced:false,dist:99}));
test('XB1R W1 rejects equal visible keys across streets despite distinct signatures',()=>{
 const kit=toyKit(),p=variantOf(kit,1,0,{});let seed=2;
 while(visualDistance(kit,p,variantOf(kit,seed,0,{}))!==0)seed++;
 for(const strictIndex of [0,1]){
  const b=pair(kit,seed);b[1-strictIndex]={...b[1-strictIndex],strictNeighbour:undefined};
  const start=initial(b,kit);assert.notEqual(start[0].sig,start[1].sig);
  const out=finishAssignment(b,{fixture:kit},start),q=variantOf(kit,seed,out[1].k,{});
  assert.ok(visualDistance(kit,p,q)>0);assert.equal(out[1].forced,true);
 }
});
test('XB1R W2 bounded best effort keeps maximal minimum distance and lower-k ties',async()=>{
 const kit=toyKit(),p=variantOf(kit,1,0,{});let seed=2,draws;
 for(;;seed++){
  draws=Array.from({length:kit.neighbour.tries+1},(_,k)=>({k,p:variantOf(kit,seed,k,{})})).map(x=>({...x,d:visualDistance(kit,p,x.p)}));
  if(draws[0].d===1&&draws.slice(1).filter(x=>x.d===2).length>1)break;
 }
 const b=pair(kit,seed,true),start=initial(b,kit),expected=draws.filter(x=>x.d>0).sort((a,b)=>b.d-a.d||a.k-b.k)[0],out=finishAssignment(b,{fixture:kit},start);
 assert.equal(out[1].k,expected.k);assert.equal(out[1].forced,true);assert.equal(out[1].dist,expected.d);
 const {strictAudit}=await import('../tools/gfx/xb1_lib/cellmix.mjs');
 const all=strictAudit(b,out,{fixture:kit},new Set([0,1])),one=strictAudit(b,out,{fixture:kit},new Set([1]));
 assert.deepEqual(all,one);assert.deepEqual([all.G1,all.G2,all.W1,all.W2,all.W2SS],[0,0,0,1,1]);
 const reversed=strictAudit(b.slice().reverse(),out.slice().reverse(),{fixture:kit},new Set([0]));assert.deepEqual(reversed,all);
 assert.deepEqual(strictAudit(b,out,{fixture:kit},new Set()).pairs,[]);
});
test('XB1R mandatory W1 exhausts rather than keeping an identical house',()=>{
 const kit=toyKit(),b=pair(kit);for(const r of b)r.ctx={a:0,b:0};
 assert.throws(()=>finishAssignment(b,{fixture:kit},initial(b,kit)),/Variant space exhausted: b/);
});
