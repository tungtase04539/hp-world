import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {BUDGET,PROFILES} from '../js/gfx/budget.js';
import {worstNeedCells} from '../tools/gfx/ring_regions.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const target=new URL('../tools/gfx/ring_account.mjs',import.meta.url);
// Only the feature module itself may be absent on BASE; dependency failures surface.
const m=await import(target.href).catch(error=>{
  if(error.code==='ERR_MODULE_NOT_FOUND'&&error.url===target.href)return {};
  throw error;
});
const files={cpu:'docs/gfx/rb1_cpu.json',gpu:'docs/gfx/rb1_gpu.json',options:'docs/gfx/rb1_options.json',
  frame:'docs/gfx/ring_frame.json',env:'docs/gfx/ring_env_mac.json',cards:'docs/gfx/ring_cards.json'};
const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
const inputs=()=>Object.fromEntries(Object.entries(files).map(([key,file])=>[key,JSON.parse(fs.readFileSync(path.join(root,file)))]));
function build(input=inputs()){
  assert.equal(typeof m.buildAccount,'function','RACCT ring_account.mjs missing buildAccount');
  return m.buildAccount(input);
}
function artifact(){
  return {...build(),inputSha256:Object.fromEntries(Object.values(files).map(file=>[file,sha(fs.readFileSync(path.join(root,file)))]))};
}
const row=(account,profile,radiusM)=>account.rows.find(r=>r.profile===profile&&r.radiusM===radiusM);
const close=(actual,expected,tolerance=1e-3)=>{
  assert.equal(typeof actual,'number',`expected numeric ${expected}, got ${actual}`);
  assert.ok(Number.isFinite(actual)&&Math.abs(actual-expected)<=tolerance,`${actual} != ${expected} within ${tolerance}`);
};
const legacyKeys=['calls','tris','residentMiB','residentCells','needCells','fits','cardsMiB'];

test('RACCT ring account reproduces RB1 legacy columns and whole-frame estimate',()=>{
  assert.equal(typeof m.buildAccount,'function','RACCT ring_account.mjs missing buildAccount');
  const input=inputs(),account=m.buildAccount(input);
  assert.equal(account.schema,'hp.gfx.ring-account/1');assert.equal(account.rows.length,7);
  for(const profile of PROFILES){
    const legacy=input.options.rows.find(r=>r.profile===profile&&r.id==='O0/current/current/whole');
    const current=row(account,profile,BUDGET[profile].kitLodRadiusM[1]);
    assert.deepEqual(current.legacy,Object.fromEntries(legacyKeys.map(k=>[k,legacy[k]])));
  }
  const t3=row(account,'T3',315);
  assert.deepEqual(t3.legacy,row(account,'T3',450).legacy,'radius proposal retains the original O0 whole row');
  assert.equal(t3.needCells,7);assert.equal(t3.wholeFrame.calls.increment,35);
  assert.equal(t3.wholeFrame.tris.increment,56385);close(t3.wholeFrame.residentMiB.increment,20.105772);
  assert.equal(t3.wholeFrame.calls.headroom,-213);assert.equal(t3.wholeFrame.calls.preExistingOver,true);
  assert.equal(t3.wholeFrame.tris.headroom,2631510);close(t3.wholeFrame.residentMiB.headroom,276.233872,1e-6);
});

test('RACCT verified input facts and current/smaller-radius whole-frame values',()=>{
  const input=inputs(),account=build(input),off=m.offFrame(input.gpu,input.frame,'T3');
  for(const [r,n]of [[220,4],[315,7],[400,9],[450,12]])assert.equal(worstNeedCells(r).count,n);
  assert.equal(input.gpu.profiles.T3.split.views.length,14);
  assert.ok(input.gpu.profiles.T3.split.views.every(v=>v.frames.length===4));
  assert.deepEqual(input.options.cellByProfile.T3.perCell,{calls:5,tris:8055,geometryBytes:2988370});
  assert.equal(input.frame.complete,false);assert.equal(input.cards.memory.borrowedMiBWhole,.15625);
  assert.equal(off.calls,828);assert.equal(off.tris,3312105);close(off.logicalMiB,1228.993688);
  assert.equal(off.recoveredTextureBytes,11184812);close(off.recoveredMiB,10.666668);
  close(off.residentMiB,1239.660356,1e-6);assert.equal(off.memoryLowerBound,false);
  assert.equal(m.offFrame(input.gpu,input.frame,'T2').recoveredTextureBytes,11184812);
  // Recorded recovery remains authoritative even if an older unknown counter is zero.
  input.gpu.profiles.T3.split.views.forEach(v=>{v.allocation.unknownTextures=0;});
  assert.equal(m.offFrame(input.gpu,input.frame,'T3').recoveredTextureBytes,11184812);
  for(const p of ['T2M','T1','T0']){
    const f=m.offFrame(input.gpu,input.frame,p);
    assert.equal(f.recoveredTextureBytes,null);assert.equal(f.memoryLowerBound,true);
    assert.ok(f.errors.some(e=>e.includes('frame.profiles.'+p+'.control.views')));
  }
  const legacy=row(account,'T3',450).legacy;
  assert.equal(legacy.calls,43);assert.equal(legacy.tris,-1173459);assert.equal(legacy.residentCells,0);
  assert.equal(legacy.needCells,12);assert.equal(legacy.fits,false);close(legacy.cardsMiB,1100.260071);
  close(legacy.residentMiB,-241.34838523864744,1e-9);
  assert.equal(legacy.residentMiB,input.frame.memoryExplanation.T3.recordedMiB);
  assert.equal(row(account,'T3',450).wholeFrame.tris.headroom,2591235);
  close(row(account,'T3',450).wholeFrame.residentMiB.headroom,261.984214,1e-6);
  assert.equal(row(account,'T2',400).wholeFrame.tris.headroom,692357);
  close(row(account,'T2',400).wholeFrame.residentMiB.headroom,-125.448899,1e-6);
  close(row(account,'T2',220).wholeFrame.residentMiB.headroom,-111.199241,1e-6);
});

test('RACCT environment partitions reconcile exactly and share accounts only water plus sky',()=>{
  const input=inputs(),account=build(input);
  for(const p of PROFILES){
    const e=m.splitEnvironment(input.gpu,input.env,p),a=input.env.profiles[p].allocation;
    assert.equal(e.ringSpecificBytes,a.bySubsystem.water+a.bySubsystem.sky);
    assert.equal(e.preExistingHlodBytes,a.bySubsystem.hlod);assert.equal(e.sharedTargetBytes,a.bySubsystem.shared);
    assert.equal(e.ringSpecificBytes+e.preExistingHlodBytes+e.sharedTargetBytes,e.totalBytes);
    assert.equal(e.totalBytes,input.gpu.environment.profiles[p].environment.allocatedBytes);assert.equal(e.sumMatches,true);
    assert.deepEqual(e.errors,[]);
  }
  const r=row(account,'T3',315),e=r.environment;
  assert.equal(e.ringSpecificBytes,2784864+19897029);assert.equal(e.preExistingHlodBytes,196198941);
  assert.equal(e.sharedTargetBytes,195252564);assert.equal(e.totalBytes,414133398);
  assert.equal(r.shareAccounted.calls,61);assert.equal(r.shareAccounted.tris,590390);
  close(r.shareAccounted.residentMiB,131.968861,1e-6);
  assert.equal(r.shareAccounted.slots,12);assert.equal(r.shareAccounted.slotsCoverNeed,true);
  assert.equal(r.hlod,'pre-existing');assert.equal(r.cards.runtimeMiB,.15625);
  assert.equal(r.cards.source,'docs/gfx/ring_cards.json memory.borrowedMiBWhole');
  // Independent per-subsystem maxima would be 30; synchronized water+sky max is 15.
  const frames=input.gpu.environment.profiles.T3.environment.frames;
  frames.forEach((f,i)=>{f.water.calls=i%2?15:0;f.sky.calls=i%2?0:15;});
  assert.equal(m.splitEnvironment(input.gpu,input.env,'T3').ringSpecificP95.calls,15);
  // T0 uses T1 shares with T0 whole-frame totals and its own cityx cap.
  assert.equal(row(account,'T0',180).shareAccounted.shareProfile,'T1');
  assert.ok(row(account,'T0',180).shareAccounted.slots<=4);
});

test('RACCT keeps evidence-only status and accepts only complete paired in-ring K deltas',()=>{
  const input=inputs(),account=build(input);
  for(const r of account.rows){
    assert.equal(r.fits,false);assert.equal(r.claim,'none');
    assert.equal(r.wholeFrame.incrementSource,'offline-estimate');assert.equal(r.wholeFrame.measured,false);
    assert.ok(r.binding.includes('unmeasured-increment'));
    for(const [key,budget]of [['calls','callsTotal'],['tris','trisTotal'],['residentMiB','gpuMemMiB']]){
      const v=r.wholeFrame[key];close(v.total,v.off+v.increment,1e-9);
      close(v.headroom,v.budget-v.total,1e-9);assert.equal(v.budget,BUDGET[r.profile][budget]);
    }
  }
  input.frame.complete=true;input.frame.poses=[{id:'ring_fixture'}];
  const columns=input.frame.rowColumns;
  const k=(state,radius,cells,calls,tris,MiB)=>columns.map(key=>({view:'ring_fixture_walk',state,radius,cells,calls,tris,MiB})[key]??null);
  input.frame.profiles.T3.rows=[k('OFF',null,0,100,1000,100),k('ON_small',315,7,111,1250,103),
    k('ON_current',450,12,120,1500,105),k('OFF_again',null,0,100,1000,100)];
  const measured=build(input),r=row(measured,'T3',315);
  assert.equal(r.wholeFrame.measured,true);assert.equal(r.wholeFrame.incrementSource,'measured-on-minus-off');
  assert.equal(r.wholeFrame.calls.increment,11);assert.equal(r.wholeFrame.tris.increment,250);
  assert.equal(r.wholeFrame.residentMiB.increment,3);assert.equal(r.fits,false);assert.equal(r.claim,'none');
  assert.equal(row(measured,'T3',450).wholeFrame.tris.increment,500);
  input.frame.complete=false;assert.equal(row(build(input),'T3',315).wholeFrame.measured,false);
  input.frame.complete=true;input.frame.profiles.T3.rows[0][columns.indexOf('view')]='ring_unmatched_walk';
  const broken=row(build(input),'T3',315);
  assert.equal(broken.wholeFrame.measured,false);assert.ok(broken.errors.some(e=>/K.*OFF/.test(e)));
});

test('RACCT invalid and missing fields produce named errors and null affected values',()=>{
  const input=inputs();build(input);
  delete input.options.cellByProfile.T3.perCell.geometryBytes;
  const r=row(build(input),'T3',315);
  assert.ok(r.errors.some(e=>e.includes('options.cellByProfile.T3.perCell.geometryBytes')));
  assert.equal(r.wholeFrame.residentMiB.increment,null);assert.equal(r.wholeFrame.residentMiB.total,null);
  assert.equal(r.shareAccounted.slots,null);assert.equal(r.fits,false);
  const bad=inputs();delete bad.gpu.profiles.T3.split.views[0].frames[0][0];
  const off=m.offFrame(bad.gpu,bad.frame,'T3');
  assert.equal(off.calls,null);assert.ok(off.errors.some(e=>/frames\[0\].*kits.callsTotal/.test(e)));
  const bytes=inputs();delete bytes.env.profiles.T3.allocation.bySubsystem.shared;
  const env=m.splitEnvironment(bytes.gpu,bytes.env,'T3');
  assert.equal(env.sharedTargetBytes,null);assert.equal(env.sumMatches,false);
  assert.ok(env.errors.some(e=>e.includes('allocation.bySubsystem.shared')));
  const missing=build({});assert.ok(missing.errors.length>0);
  function finite(value){
    if(typeof value==='number')assert.ok(Number.isFinite(value));
    if(value&&typeof value==='object')Object.values(value).forEach(finite);
  }
  finite(r);finite(missing);
});

test('RACCT OFF uses per-frame group sums before p95 and per-view maxima',()=>{
  const input=inputs();build(input);
  const views=input.gpu.profiles.T3.split.views;
  for(const v of views)for(const f of v.frames)f.fill(0);
  views[0].frames[0][0]=30;views[0].frames[1][2]=30;
  views[1].frames.forEach(f=>{f[0]=20;f[2]=20;});
  const off=m.offFrame(input.gpu,input.frame,'T3');
  assert.equal(off.calls,40,'do not add independent group maxima');
});

test('RACCT pure builds are byte-identical, inputs unchanged, and import performs no I/O or output',()=>{
  const input=inputs(),before=structuredClone(input),a=build(input),b=build(input);
  assert.deepEqual(input,before);assert.equal(m.serializeAccount(a),m.serializeAccount(b));
  // Load/link source first: Node's own ESM loader legitimately reads source.
  // Evaluate the actual module body with real dependencies and blocked fs calls.
  const script=`import fs from 'node:fs'; import {SourceTextModule,SyntheticModule} from 'node:vm';
    const url=${JSON.stringify(target.href)},source=fs.readFileSync(new URL(url),'utf8');
    const mod=new SourceTextModule(source,{identifier:url,initializeImportMeta(meta){meta.url=url;}});
    await mod.link(async spec=>{
      const ns=await import(spec.startsWith('.')?new URL(spec,url).href:spec),keys=Object.keys(ns);
      return new SyntheticModule(keys,function(){for(const k of keys)this.setExport(k,ns[k]);});
    });
    const fail=()=>{throw Error('RACCT import performed filesystem I/O');};
    for(const key of ['readFileSync','writeFileSync','readdirSync','statSync','accessSync','existsSync'])fs[key]=fail;
    await mod.evaluate();`;
  const result=spawnSync(process.execPath,['--experimental-vm-modules','--disable-warning=ExperimentalWarning',
    '--input-type=module','-e',script],{cwd:root,encoding:'utf8'});
  assert.equal(result.status,0,result.stderr);assert.equal(result.stdout,'');assert.equal(result.stderr,'');
});

test('RACCT committed JSON and Markdown regenerate deterministically with raw input hashes',()=>{
  const account=artifact(),encoded=m.serializeAccount(account),decoded=JSON.parse(encoded);
  assert.equal(fs.readFileSync(path.join(root,'docs/gfx/ring_account.json'),'utf8'),encoded);
  const markdown=m.renderAccountMarkdown(decoded);
  assert.equal(fs.readFileSync(path.join(root,'docs/gfx/RING_ACCOUNT.md'),'utf8'),markdown);
  assert.equal(m.renderAccountMarkdown(account),markdown);
  assert.ok(Buffer.byteLength(encoded)<=65536);assert.equal(encoded.endsWith('\n'),true);
  assert.ok(!encoded.includes('\r'));assert.doesNotMatch(encoded,/\/Users\/|\/work\//);
  assert.equal(encoded.includes('C'+':'+String.fromCharCode(92)),false);
  assert.match(markdown,/Apple M5 Ultra Metal, not phone, not laptop/);
  assert.match(markdown,/offline estimate, not a fit/);assert.match(markdown,/RHITCH/);
  function sorted(value){
    if(Array.isArray(value))return value.forEach(sorted);
    if(value&&typeof value==='object'){
      assert.deepEqual(Object.keys(value),Object.keys(value).sort());Object.values(value).forEach(sorted);
    }
    if(typeof value==='number'&&!Number.isInteger(value))close(value,Number(value.toFixed(6)),1e-12);
  }
  sorted(decoded);
  for(const file of Object.values(files))assert.equal(decoded.inputSha256[file],sha(fs.readFileSync(path.join(root,file))));
});

test('RACCT CLI checks repo outputs, names tampered files, and rejects unknown/outside paths',()=>{
  build();
  const cli=(...args)=>spawnSync(process.execPath,[fileURLToPath(target),...args],{cwd:root,encoding:'utf8'});
  const result=cli('--check');assert.equal(result.status,0,result.stderr);
  const tmp=fs.mkdtempSync(path.join(root,'.racct-'));
  const json=path.relative(root,path.join(tmp,'account.json')),md=path.relative(root,path.join(tmp,'account.md'));
  try{
    const generate=cli('--out',json,'--md',md);assert.equal(generate.status,0,generate.stderr);
    assert.equal(cli('--check','--out',json,'--md',md).status,0);
    fs.appendFileSync(path.join(root,json),' ');
    const tampered=cli('--check','--out',json,'--md',md);
    assert.equal(tampered.status,1);assert.ok((tampered.stdout+tampered.stderr).includes(json));
    fs.writeFileSync(path.join(root,json),fs.readFileSync(path.join(root,'docs/gfx/ring_account.json')));
    fs.appendFileSync(path.join(root,md),' ');
    const mdTampered=cli('--check','--out',json,'--md',md);
    assert.equal(mdTampered.status,1);assert.ok((mdTampered.stdout+mdTampered.stderr).includes(md));
    assert.equal(cli('--bogus').status,1);assert.equal(cli('--out').status,1);
    assert.equal(cli('--out','../outside.json').status,1);
    assert.equal(cli('--out',json,'--md',json).status,1);
  }finally{fs.rmSync(tmp,{recursive:true,force:true});}
});

test('RACCT frozen ring budget has the pinned SHA-256',()=>{
  assert.equal(sha(fs.readFileSync(path.join(root,'tools/gfx/ring_budget.mjs'))),
    '69f0a19180e3c5e78759dd072cdbb6f2810d326d5096db2a89984891bd9015ea');
});
