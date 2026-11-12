import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {checkFidelity} from '../fixtures/gfx_xb1/source_reader.mjs';
import {sampleOnce,hash32} from '../../js/gfx/kits/variant.js';
import {parse,walk} from '../../tools/gfx/patch_audit.mjs';
import {smallCases,negativeCases} from './fixtures/nx291/cases.mjs';
import {guardedSamples} from './fixtures/nx291/lifetime.mjs';

test('NX291 one-shot iterable checks both independent parameters for all 20000 samples',()=>{
 const source={params:{shade:{type:'choice',values:['light','dark']},height:{type:'uniform',min:0,max:4}}};
 const kit={family:'stream_fixture',params:{shade:{type:'choice'},height:{type:'uniform'}},paramSources:{shade:'params.shade',height:'params.height'}};
 const draw=i=>({shade:i%2?'dark':'light',height:i%5});
 const array=checkFidelity(source,kit,Array.from({length:20000},(_,i)=>draw(i)));
 assert.equal(array.samples,20000);assert.equal(array.checked,2);
 assert.deepEqual(array.unchecked,[]);assert.deepEqual(array.failures,[]);
 assert.deepEqual(array.metrics.map(m=>m.n),[20000,20000]);
 let traversals=0,created=0;
 const iterator=(function*(){for(let i=0;i<20000;i++){created++;yield draw(i);}})();
 const once={[Symbol.iterator](){traversals++;return iterator;}};
 const streamed=checkFidelity(source,kit,once);
 assert.deepEqual(streamed,array,'one-shot input must preserve samples, checked, metrics, unchecked and failures');
 assert.equal(traversals,1);assert.equal(created,20000);
});

const streamFixture=fixture=>{
 const stream=guardedSamples(fixture.samples.length,i=>fixture.samples[i]);
 const result=checkFidelity(fixture.source,fixture.kit,stream.iterable,fixture.options);
 assert.equal(stream.stats.traversals,1,fixture.label);
 assert.equal(stream.stats.created,fixture.samples.length,fixture.label);
 assert.equal(stream.stats.consumed,fixture.samples.length,fixture.label);
 assert.equal(stream.stats.released,fixture.samples.length,fixture.label);
 assert.equal(stream.stats.live,0,fixture.label);assert.ok(stream.stats.maxLive<=1,fixture.label);
 return result;
};

test('NX291 arrays and one-shot iterables agree for every supported source law',()=>{
 for(const fixture of smallCases()){
  const before=JSON.stringify(fixture);
  assert.deepEqual(streamFixture(fixture),checkFidelity(fixture.source,fixture.kit,fixture.samples,fixture.options),fixture.label);
  assert.equal(JSON.stringify(fixture),before,fixture.label+' input mutation');
 }
});

test('NX291 biased, missing-state, out-of-range and malformed grid samples remain failures',()=>{
 for(const fixture of negativeCases()){
  const run=samples=>checkFidelity(fixture.source,fixture.kit,samples,fixture.options);
  if(fixture.error){
   assert.throws(()=>run(fixture.samples),{message:fixture.error},fixture.label);
   const stream=guardedSamples(fixture.samples.length,i=>fixture.samples[i]);
   assert.throws(()=>run(stream.iterable),{message:fixture.error},fixture.label);
   assert.equal(stream.stats.closed,1,fixture.label);assert.equal(stream.stats.live,0,fixture.label);
  }else{
   const array=run(fixture.samples);assert.ok(array.failures.length,fixture.label);
   assert.deepEqual(streamFixture(fixture),array,fixture.label);
  }
 }
});

test('NX291 real kit source branches agree on small array and guarded iterable fixtures',()=>{
 const root=new URL('../../content/gfx/kits/',import.meta.url),index=JSON.parse(fs.readFileSync(new URL('index.json',root)));
 for(const row of index.kits){
  const source=JSON.parse(fs.readFileSync(new URL(row.family+'.json',root))),kit=JSON.parse(fs.readFileSync(new URL('variant/'+row.family+'.json',root)));
  const contexts=[{},...(kit.params.subkit?['petrol','temporary','site'].map(subkit=>({subkit})):[])];
  for(const ctx of contexts){
   const samples=Array.from({length:24},(_,i)=>sampleOnce(kit,hash32('fidelity:'+i),ctx));
   const fixture={label:row.family+JSON.stringify(ctx),source,kit,samples,options:{pinned:Object.keys(ctx)}};
   assert.deepEqual(streamFixture(fixture),checkFidelity(source,kit,samples,fixture.options),fixture.label);
  }
 }
});

test('NX291 complete samples are consumed once with a constant lifetime bound at 20000 and 40000 draws',()=>{
 const source={params:{state:{type:'choice',values:['a','b']},value:{type:'uniform',min:0,max:4}}};
 const kit={family:'stream_fixture',params:{state:{type:'choice'},value:{type:'range'}},paramSources:{state:'params.state',value:'params.value'}};
 for(const count of [20000,40000]){
  const {iterable,stats}=guardedSamples(count,i=>({state:i%2?'a':'b',value:i%5}));
  const result=checkFidelity(source,kit,iterable);
  assert.equal(result.samples,count);assert.equal(result.checked,2);assert.deepEqual(result.failures,[]);
  assert.deepEqual(result.metrics.map(m=>m.n),[count,count]);
  assert.deepEqual(stats,{traversals:1,created:count,consumed:count,released:count,live:0,maxLive:1,closed:0});
 }
});

// Check that a complete sample cannot be assigned to a retained container or
// captured in a stored closure. Field reads and calls to the synchronous source
// readers are allowed. Shadowed scalar probability variables are independent.
function assertNoSampleEscape(fn,row){
 const names=pattern=>{
  const result=[];walk(pattern,node=>{if(node.type==='Identifier')result.push(node.name);});return result;
 };
 const visit=(node,parent,ancestors=[])=>{
  if(!node||typeof node!=='object')return;
  if(node!==fn&&/Function/.test(node.type)&&node.params.some(p=>names(p).includes(row)))return;
  const propertyName=parent?.type==='MemberExpression'&&parent.property===node&&!parent.computed||parent?.type==='Property'&&parent.key===node&&!parent.shorthand&&!parent.computed;
  if(node.type==='Identifier'&&node.name===row&&!propertyName){
   const binding=fn.params.includes(node)||parent?.type==='VariableDeclarator'&&parent.id===node;
   const field=parent?.type==='MemberExpression'&&parent.object===node;
   const membership=parent?.type==='BinaryExpression'&&parent.operator==='in'&&parent.right===node;
   const call=parent?.type==='CallExpression'&&parent.arguments.includes(node);
   const callee=call?parent.callee:null;
   const reader=callee?.type==='Identifier'&&['expected','originFor','weight'].includes(callee.name);
   const accumulator=callee?.type==='MemberExpression'&&['grid','deviations'].includes(callee.object.name)&&callee.property.name==='add';
   assert.ok(binding||field||membership||call&&(reader||accumulator),'complete sample escapes at line '+node.loc.start.line);
   for(let i=0;i<ancestors.length;i++){
    const inner=ancestors[i];if(inner===fn||!/Function/.test(inner.type))continue;
    const owner=ancestors[i-1];
    assert.ok(owner?.type==='CallExpression'&&owner.arguments.includes(inner)&&['map','filter','some','reduce'].includes(owner.callee.property?.name),'sample captured beyond synchronous consumption');
   }
  }
  for(const [key,value]of Object.entries(node)){
   if(key==='loc')continue;
   if(Array.isArray(value))for(const child of value)visit(child,node,[...ancestors,node]);
   else if(value&&typeof value==='object')visit(value,node,[...ancestors,node]);
  }
 };
 visit(fn,null);
}

test('NX291 reader structure retains statistics and directly yields all four unchanged seed streams',()=>{
 const reader=parse(fs.readFileSync(new URL('../fixtures/gfx_xb1/source_reader.mjs',import.meta.url),'utf8'));
 const functions=new Map();walk(reader,node=>{if(node.type==='FunctionDeclaration')functions.set(node.id.name,node);});
 const sampleRefs=[];walk(reader,(node,parent)=>{
  if(node.type==='Identifier'&&node.name==='samples'&&!(parent.type==='Property'&&parent.key===node&&!parent.shorthand))sampleRefs.push(node);
 });
 const fidelity=functions.get('checkFidelity'),loops=[];
 walk(fidelity,node=>{if(node.type==='ForOfStatement'&&node.right.name==='samples')loops.push(node);});
 assert.equal(sampleRefs.length,2);assert.equal(loops.length,1);
 assertNoSampleEscape(fidelity,'p');
 for(const name of ['expected','originFor'])assertNoSampleEscape(functions.get(name),'p');
 assertNoSampleEscape(functions.get('weight'),'vars');
 for(const name of ['gridAccumulator','deviationAccumulator']){
  let add;walk(functions.get(name),node=>{if(node.type==='Property'&&node.method&&node.key.name==='add')add=node.value;});
  assert.ok(add,name);assertNoSampleEscape(add,'p');
 }
 const kits=parse(fs.readFileSync(new URL('../gfx_xb1_kits.test.mjs',import.meta.url),'utf8'));
 let producer;const prefixes=[];
 walk(kits,node=>{
  if(node.type==='FunctionDeclaration'&&node.id.name==='fidelitySamples')producer=node;
  if(node.type==='CallExpression'&&node.callee.name==='fidelitySamples')prefixes.push(node.arguments[1].value);
 });
 assert.equal(producer.generator,true);assert.equal(producer.body.body.length,1);
 const loop=producer.body.body[0];assert.equal(loop.type,'ForStatement');assert.equal(loop.test.right.value,20000);
 const yieldNode=loop.body.expression;assert.equal(yieldNode.type,'YieldExpression');assert.equal(yieldNode.argument.callee.name,'sampleOnce');
 assert.deepEqual(prefixes,['fidelity:','conditional:','context:','branch:']);
 for(const body of ['return p;','saved.push(p);','saved.set(0,p);','saved.row=p;','const alias=p;','saved.read=()=>p.value;']){
  const fn=parse('function consume(p){'+body+'}').body[0];
  assert.throws(()=>assertNoSampleEscape(fn,'p'),/sample escapes|sample captured/,body);
 }
});
