import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {normalizeAll} from '../tools/gfx/kits_normalize.mjs';
import {sampleOnce,hash32} from '../js/gfx/kits/variant.js';
import {checkFidelity} from './fixtures/gfx_xb1/source_reader.mjs';
const root=new URL('../content/gfx/kits/',import.meta.url);
const index=JSON.parse(fs.readFileSync(new URL('index.json',root)));
// Direct yield keeps the producer/consumer transfer bounded to two complete
// samples. Seeds, draw order and the 20,000 draws per group stay unchanged.
function* fidelitySamples(kit,prefix,ctx={}){
 for(let i=0;i<20000;i++)yield sampleOnce(kit,hash32(prefix+i),ctx);
}
test('XB1 index hashes, schema and unmapped bounds',()=>{
 for(const row of index.kits){
  const bytes=fs.readFileSync(new URL(row.family+'.json',root));assert.equal(createHash('sha256').update(bytes).digest('hex'),row.sha256);
  const src=JSON.parse(bytes), k=JSON.parse(fs.readFileSync(new URL('variant/'+row.family+'.json',root)));
  assert.equal(k.schema,'hp.gfx.kitvariant/1');assert.equal(k.source.sha256,row.sha256);
  for(const name of [...k.sigKeys,...k.neighbour.keys]){assert.ok(k.params[name],`${row.family}: missing ${name}`);assert.ok(!k.unmapped.some(u=>u.field===name));}
  assert.ok(k.unmapped.filter(u=>u.param).length<=Object.keys(k.params).length*.1);
  if(src.neighbourKeys){assert.equal(JSON.stringify(k.params),JSON.stringify(src.params));assert.deepEqual(k.neighbour.keys,src.neighbourKeys);assert.equal(k.neighbour.minDistance,src.minNeighbourDistance);}
 }
});
test('XB1 normalizer byte regeneration',()=>{
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'xb1-kits-'));
 try{normalizeAll({input:root,output:tmp});for(const f of fs.readdirSync(new URL('variant/',root)))assert.deepEqual(fs.readFileSync(path.join(tmp,f)),fs.readFileSync(new URL('variant/'+f,root)),f);}finally{fs.rmSync(tmp,{recursive:true,force:true});}
});
for(const row of index.kits)test(`XB1 distribution fidelity ${row.family}: 20000 independent samples`,()=>{
 const source=JSON.parse(fs.readFileSync(new URL(row.family+'.json',root))),kit=JSON.parse(fs.readFileSync(new URL('variant/'+row.family+'.json',root)));
 const samples=fidelitySamples(kit,'fidelity:');
 const variantContexts=kit.params.subkit?['petrol','temporary','site'].map(subkit=>({subkit})):[];
 const metrics=checkFidelity(source,kit,samples);assert.ok(metrics.checked>0);
 // Every conditional branch gets 20,000 draws when its initial small subgroup
 // cannot resolve the strict 2pp threshold. Keep the original observations.
 const selectors=['style','subtype','archetype','variant','subkit'];
 metrics.conditional=[];const conditionalCache=new Map();
 for(const failure of metrics.failures.slice()){
  const branches=selectors.filter(name=>kit.params[name]);let ctx={};
  for(const name of branches){const key=name==='style'?'styles':name==='archetype'?'archetypes':name==='subtype'?'subtypes':name;const m=failure.origin.match(new RegExp('(?:^|\\.)'+key+'\\.([^.:]+)'));if(m)ctx[name]=m[1];}
  if(failure.origin.includes(':')){const value=failure.origin.split(':').at(-1);if(kit.params.subtype)ctx.subtype=value;else if(kit.params.style)ctx.style=value;}
  if(!Object.keys(ctx).length)continue;
  const key=JSON.stringify(ctx);let measured=conditionalCache.get(key);
  if(!measured){const extra=fidelitySamples(kit,'conditional:',ctx);measured=checkFidelity(source,kit,extra,{pinned:Object.keys(ctx)});conditionalCache.set(key,measured);}
  const relevant=measured.metrics.filter(m=>m.name===failure.name&&m.origin===failure.origin);assert.ok(relevant.length,JSON.stringify({failure,ctx}));
  metrics.conditional.push({ctx,initial:failure,metrics:relevant});
  if(!measured.failures.some(m=>m.name===failure.name&&m.origin===failure.origin))metrics.failures=metrics.failures.filter(m=>m!==failure);
 }
 assert.deepEqual(metrics.failures,[]);
 metrics.contextChecks=[];
 for(const ctx of variantContexts){
  const extra=fidelitySamples(kit,'context:',ctx),m=checkFidelity(source,kit,extra,{pinned:Object.keys(ctx)});
  // Source distributions in each context must be tested even if the default
  // selector is context-only (f12 defaults to kiosk).
  const branchChecks=[];
  for(const failure of m.failures.slice()){
   const match=failure.origin.match(/\.variants\.([^.:]+)/);if(!match)continue;
   const branch={...ctx,variant:match[1]},draws=fidelitySamples(kit,'branch:',branch),check=checkFidelity(source,kit,draws,{pinned:Object.keys(branch)});
   const relevant=check.metrics.filter(x=>x.name===failure.name&&x.origin===failure.origin);assert.ok(relevant.length);
   branchChecks.push({ctx:branch,initial:failure,metrics:relevant});
   if(!check.failures.some(x=>x.name===failure.name&&x.origin===failure.origin))m.failures=m.failures.filter(x=>x!==failure);
  }
  metrics.contextChecks.push({ctx,checked:m.checked,failures:m.failures,metrics:m.metrics,branchChecks});
  assert.deepEqual(m.failures,[],JSON.stringify(ctx));
 }
 if(process.env.XB1_METRICS){fs.mkdirSync(process.env.XB1_METRICS,{recursive:true});fs.writeFileSync(path.join(process.env.XB1_METRICS,row.family+'.json'),JSON.stringify(metrics,null,2)+'\n');}
});
test('XB1 every declared source distribution is accounted for',()=>{
 for(const row of index.kits){const src=JSON.parse(fs.readFileSync(new URL(row.family+'.json',root))),kit=JSON.parse(fs.readFileSync(new URL('variant/'+row.family+'.json',root)));if(src.neighbourKeys)continue;
  const paths=[];function walk(v,path){if(!v||typeof v!=='object')return;if(typeof v.d==='string'||typeof v.dist==='string'||typeof v.type==='string')paths.push(path);else for(const [k,s]of Object.entries(v))walk(s,path+'.'+k);}
  for(const name of ['params','dims','styles','archetypes','subkits','programmes','age','roofParams'])if(src[name])walk(src[name],name);
  const sources=JSON.stringify(kit.paramSources);for(const path of paths)assert.ok(sources.includes(path)||kit.declaredAliases?.[path]||kit.unmapped.some(x=>x.field===path),`${row.family}: omitted ${path}`);
 }
});
