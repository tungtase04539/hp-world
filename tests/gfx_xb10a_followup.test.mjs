import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import vm from 'node:vm';
import {createHash,webcrypto} from 'node:crypto';
import {patchCellAtlasSource,auditCellAtlasInPage,classifyParity,deterministicParityPass,probePlan,runProbe} from '../tools/qa/gfx/xb10_probe.mjs';
import {evaluateWindow} from '../tools/qa/gfx/xb10_perf_golden.mjs';
import {reset,trace} from './fixtures/gfx_xb10a/mock_probe.mjs';

const digest=value=>createHash('sha256').update(value).digest('hex');
test('XB10a cell paint uses a private seed and restores the parent RNG on success and throw',()=>{
  const patch=patchCellAtlasSource('sink.settleTextures(dead);');
  const run=(draws,throws=false)=>vm.runInNewContext(`
    let parentDraws=0;
    Math.random=()=>++parentDraws/1000;
    for(let i=0;i<draws;i++)Math.random();
    const previous=Math.random,dead=[],samples=[];
    const sink={settleTextures(value){
      if(value!==dead)throw Error('Wrong arguments');
      for(let i=0;i<16;i++)samples.push(Math.random());
      if(throws)throw Error('paint failure');
    }};
    let error=null;
    try{${patch}}catch(e){error=e.message;}
    ({samples,parentDraws,restored:Math.random===previous,next:Math.random(),error});
  `,{draws,throws});
  const a=run(3),b=run(500),failed=run(8,true);
  assert.deepEqual(Array.from(a.samples),Array.from(b.samples));
  assert.deepEqual(Array.from(a.samples),Array.from(failed.samples));
  for(const [value,draws]of [[a,3],[b,500],[failed,8]]){
    assert.equal(value.parentDraws,draws);assert.equal(value.next,(draws+1)/1000);assert.equal(value.restored,true);
  }
  assert.equal(a.error,null);assert.equal(failed.error,'paint failure');
});
test('XB10a cell paint injection rejects a missing or repeated exact anchor',()=>{
  for(const [source,count]of [['sink.settleTextures([]);',0],['sink.settleTextures(dead);\nsink.settleTextures(dead);',2]]){
    assert.throws(()=>patchCellAtlasSource(source),new RegExp(`expected exactly one .*found ${count}`));
  }
  const source=fs.readFileSync(new URL('../js/cellsink.js',import.meta.url),'utf8');
  assert.equal(source.split('sink.settleTextures(dead);').length-1,1);
  assert.notEqual(patchCellAtlasSource(source),source);
  assert.throws(()=>patchCellAtlasSource(source,NaN));
});
test('XB10a cell atlas audit hashes actual RGBA, deduplicates shared pages and retains unreadable pages',async()=>{
  const zero='00000000-0000-0000-0000-000000000000',pixels=new Uint8ClampedArray([1,2,3,255,4,5,6,255]);
  const texture={isTexture:true,name:'cellAtlas0',uuid:zero,image:{width:2,height:1,getContext:()=>({getImageData:()=>({data:pixels})})}};
  const another={...texture,name:'cellAtlas1'},material={name:'cellAtlas',map:texture};
  const objects=[{name:'merged',material},{name:'shared',material},{name:'other',material:{name:'cellAtlas',map:another}}];
  const read=()=>vm.runInNewContext('('+auditCellAtlasInPage.toString()+')()',{__hp:{scene:{traverse:fn=>objects.forEach(fn)}},crypto:webcrypto,Uint8Array});
  const first=await read();assert.equal(first.complete,true);assert.equal(first.pages.length,2);
  assert.equal(first.pages[0].rgbaSha256,digest(pixels));assert.equal(first.pages[0].width,2);assert.equal(first.pages[0].height,1);
  pixels[0]++;const changed=await read();assert.notEqual(first.pages[0].rgbaSha256,changed.pages[0].rgbaSha256);
  another.image=null;const incomplete=await read();assert.equal(incomplete.complete,false);assert.equal(incomplete.pages[1].rgbaSha256,null);assert.match(incomplete.pages[1].error,/unavailable/);
});

const match=()=>({rgba:{identical:true,diffPixels:0,maxDelta:0},programSourcesEqual:true,settled:true});
function comparison(profile,view,base=match(),control=match()) {
  return {profile,view,rgba:base.rgba,programSourcesEqual:base.programSourcesEqual,selfControl:control,...classifyParity(base,control)};
}
function matrix(){const plan=probePlan({mode:'parity'});return plan.parity.profiles.flatMap(p=>plan.parity.views.map(v=>comparison(p,v.id)));}
test('XB10a deterministic parity needs all 48 unique expected views even when measured controls are nondeterministic',()=>{
  const rows=matrix();assert.equal(deterministicParityPass(rows),true);
  const mismatch={...match(),rgba:{identical:false,diffPixels:1,maxDelta:1}};
  rows[0]=comparison(rows[0].profile,rows[0].view,mismatch,mismatch);
  assert.equal(rows[0].label,'NONDETERMINISTIC-CONTROL');assert.equal(rows[0].pass,false);
  assert.equal(deterministicParityPass(rows),true);
  for(const incomplete of [[],rows.slice(1),[...rows,rows[0]],[rows[0],...rows.slice(0,-1)],[{...rows[0],profile:'T2'},...rows.slice(1)]])assert.equal(deterministicParityPass(incomplete),false);
});
test('XB10a deterministic parity rejects a deterministic regression and missing or unsettled controls',()=>{
  const rows=matrix(),mismatch={...match(),rgba:{identical:false,diffPixels:1,maxDelta:1}};
  for(const [base,control,label]of [[mismatch,match(),'FAIL'],[match(),null,'UNMEASURED-CONTROL'],[match(),{...match(),settled:false},'UNSETTLED-CONTROL'],[match(),{...mismatch,settled:false},'NONDETERMINISTIC-CONTROL']]){
    const row=comparison(rows[0].profile,rows[0].view,base,control);assert.equal(row.label,label);
    assert.equal(deterministicParityPass([row,...rows.slice(1)]),false);
  }
});
test('XB10a runProbe retains page-only injection provenance, per-capture hashes and supplementary verdict',async t=>{
  t.mock.method(console,'log',()=>{});
  const saved=process.env.PW_PATH,dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-followup-'));
  process.env.PW_PATH=new URL('./fixtures/gfx_xb10a/mock_probe.mjs',import.meta.url).href;
  const source=fs.readFileSync(new URL('../js/cellsink.js',import.meta.url),'utf8');
  try{
    for(const scenario of ['exact','nondeterministic']){
      reset(scenario);const result=await runProbe({mode:'parity',base:'.',final:'.',out:path.join(dir,scenario)});
      assert.equal(result.fatal,null);assert.equal(result.parity.deterministicPass,true);assert.equal(result.parity.pass,scenario==='exact');
      assert.equal(result.sessions.length,6);
      result.sessions.forEach((s,i)=>{
        assert.equal(s.cellAtlasInjection.requests,1);assert.equal(s.cellAtlasInjection.anchorCount,1);assert.equal(s.cellAtlasInjection.seed,314159);
        assert.equal(s.cellAtlasInjection.sourceSha256,digest(source));assert.equal(s.cellAtlasInjection.injectedSha256,digest(trace[i].injectedSource));
      });
      for(const c of result.parity.selfControl.comparisons){assert.equal(c.reference.cellAtlas.pages[0].name,'cellAtlas0');assert.deepEqual(c.reference.cellAtlas,c.repeat.cellAtlas);}
      for(const c of result.parity.comparisons)assert.deepEqual(c.base.cellAtlas,c.cellAtlas);
      const disk=JSON.parse(fs.readFileSync(path.join(dir,scenario,'parity/comparison.json')));assert.equal(disk.deterministicPass,true);
      assert.equal('controlComparisons' in disk,false);
    }
    assert.equal(fs.readFileSync(new URL('../js/cellsink.js',import.meta.url),'utf8'),source);
  }finally{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;fs.rmSync(dir,{recursive:true,force:true});}
});
test('XB10a runProbe fails closed before navigation when the cell-paint anchor drifts',async t=>{
  t.mock.method(console,'log',()=>{});
  const saved=process.env.PW_PATH,dir=fs.mkdtempSync(path.join(os.tmpdir(),'xb10-anchor-'));
  process.env.PW_PATH=new URL('./fixtures/gfx_xb10a/mock_probe.mjs',import.meta.url).href;
  try{
    fs.mkdirSync(path.join(dir,'js'));fs.copyFileSync(new URL('../js/assets.js',import.meta.url),path.join(dir,'js/assets.js'));
    for(const count of [0,2]){
      fs.writeFileSync(path.join(dir,'js/cellsink.js'),'sink.settleTextures(dead);\n'.repeat(count));reset();
      const r=await runProbe({mode:'parity',base:dir,final:dir,out:path.join(dir,'out'+count)});
      assert.match(r.fatal,new RegExp(`expected exactly one .*found ${count}`));assert.equal(r.pass,false);assert.equal(r.parity.deterministicPass,false);
      assert.equal(r.closed,true);assert.equal(trace.length,1);assert.equal(trace[0].closed,true);assert.equal(trace[0].url,undefined);
    }
  }finally{if(saved===undefined)delete process.env.PW_PATH;else process.env.PW_PATH=saved;fs.rmSync(dir,{recursive:true,force:true});}
});

const zeroUuid='00000000-0000-0000-0000-000000000000';
const leaves={uuid:zeroUuid,name:'hp-tree-leaves',reference:'scene.children[0](tree_pits).material.map',rawBytes:0,gfx2:false};
function allocated(details,allocations,extra={}) {
  const window={n:60,callsP95:{main:10,total:15},trisP95:{total:500},programs:4,renderMP:.2};
  const bytes={texMiB:1,geoMiB:1,rtMiB:0,gfx2TexMiB:0,pending:false,measuredAt:1,unknownTextures:details.length};
  const delta=allocations.reduce((n,a)=>n+a.bytes-a.rawBytes,0)/1048576;
  const catalog={schema:'hp-xb10-allocation-catalog/1',source:'synthetic allocation test; not measured bytes',unknownTexturesAccounted:details.length,allocations,texMiB:1+delta,geoMiB:1,rtMiB:0,gfx2TexMiB:0};
  return evaluateWindow('T1',window,bytes,{programs:4,profile:'T1'},{software:true,catalog,memoryAudit:{unknownTextureIds:details.map(t=>t.uuid),unknownTextureDetails:details,unknownTextureCountMatches:true,...extra}});
}
const allocation=selector=>({...selector,kind:'texture',rawBytes:0,bytes:2097152,gfx2:false});
test('XB10a leaf catalog uses observed name/reference and refuses a zero UUID, mismatched selector or wrong raw bytes',()=>{
  for(const selector of [{name:leaves.name},{reference:leaves.reference},{name:leaves.name,reference:leaves.reference}]){
    const r=allocated([leaves],[allocation(selector)]);assert.equal(r.countMeasured,true);assert.equal(r.corrected.texMiB,3);assert.equal(r.rawBytes.texMiB,1);
  }
  for(const selector of [{uuid:zeroUuid},{uuid:zeroUuid,name:leaves.name},{name:'missing'},{reference:'wrong.reference'},{name:'wrong',reference:leaves.reference}]){
    const r=allocated([leaves],[allocation(selector)]);assert.equal(r.countMeasured,false);assert.equal(r.rows.find(r=>r.key==='gpuMemMiB').status,'UNMEASURED');
  }
  assert.equal(allocated([leaves],[{...allocation({name:leaves.name}),rawBytes:4}]).countMeasured,false);
  assert.equal(allocated([leaves],[allocation({name:leaves.name})],{unknownTextureCountMatches:false}).countMeasured,false);
});
test('XB10a ambiguous catalog names fail; exact references account for distinct textures sharing a zero UUID',()=>{
  const second={...leaves,reference:'scene.children[1](tree_pits).material.map'},details=[leaves,second];
  assert.equal(allocated(details,[allocation({name:leaves.name})]).countMeasured,false);
  assert.equal(allocated(details,details.map(t=>allocation({name:t.name,reference:t.reference}))).countMeasured,true);
  assert.equal(allocated([leaves],[allocation({name:leaves.name}),allocation({reference:leaves.reference})]).countMeasured,false);
  assert.equal(allocated(details,[allocation({reference:leaves.reference}),allocation({reference:leaves.reference})]).countMeasured,false);
});
test('XB10a compressed-array catalogs also resolve name/reference and preserve allocation arithmetic',()=>{
  const array={uuid:zeroUuid,name:'array atlas',reference:'scene.array.material.map',rawBytes:1024,gfx2:false};
  const r=allocated([],[{...allocation({name:array.name,reference:array.reference}),rawBytes:1024}],{compressedArrayTextures:[array]});
  assert.equal(r.countMeasured,true);assert.equal(r.corrected.texMiB,3-1024/1048576);
  assert.equal(allocated([],[allocation({name:array.name,reference:array.reference})],{compressedArrayTextures:[array]}).countMeasured,false);
});
