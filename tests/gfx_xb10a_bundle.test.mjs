import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {fixtureBundle,fixturePerformance,sha} from './fixtures/gfx_xb10a/bundle.mjs';
test('XB10a complete synthetic technical bundle needs every profile and measured candidate GPU time',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs'),{evaluateWindow}=await import('../tools/qa/gfx/xb10_perf_golden.mjs');
  const f=fixtureBundle({completeCaptures:true});try{
    let raw;for(const profile of ['T3','T2','T2M','T1'])raw=fixturePerformance(f,{profile,legacyOverrun:true});
    const good=validateBundle(f.bundle,{root:f.root});assert.equal(good.valid,true,JSON.stringify(good.issues));assert.equal(good.complete,true,'fully synthetic fixture only, no owner approval');
    const row=raw.records.find(r=>r.side==='B');row.window.gpuP95=null;const checked=evaluateWindow('T1',row.window,row.bytes,row.baseline,{profileSource:row.profileSource,memoryAudit:row.memoryAudit});
    Object.assign(row,{rows:checked.rows,evaluation:checked.evaluation,frameProxy:checked.frameProxy});f.rewrite('perf-T1/windows.json',raw);
    const missing=validateBundle(f.bundle,{root:f.root});assert.equal(missing.valid,true,JSON.stringify(missing.issues));assert.equal(missing.complete,false);assert.ok(missing.rows.some(r=>r.side==='B'&&r.id.endsWith('/gpuMs')&&r.status==='UNMEASURED'));
  }finally{f.clean();}
});
test('XB10a bundle valid differs from complete; requireComplete never hides missing technical gates',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    const r=validateBundle(f.bundle,{root:f.root,candidate:f.bundle.candidate});assert.equal(r.valid,true,JSON.stringify(r.issues));assert.equal(r.complete,false);assert.ok(r.rows.some(r=>r.status==='UNMEASURED'));
    assert.equal(validateBundle(f.bundle,{root:f.root,requireComplete:true}).valid,false);
  }finally{f.clean();}
});
test('XB10a bundle rejects missing cell, mismatched hash and stale candidate',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');
  for(const mutate of [f=>{const m=f.read(f.bundle.captures[0].manifest);m.images.pop();f.rewrite(f.bundle.captures[0].manifest,m);},f=>{f.bundle.files[0].sha256='0'.repeat(64);},f=>{f.bundle.candidate.commit='c'.repeat(40);}]){
    const f=fixtureBundle();try{mutate(f);assert.equal(validateBundle(f.bundle,{root:f.root}).valid,false);}finally{f.clean();}
  }
});
test('XB10a software and null budget PASS cannot yield complete evidence',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    const m=f.read(f.bundle.captures[0].manifest);m.env='box';m.gpu='SwiftShader';f.rewrite(f.bundle.captures[0].manifest,m);
    const p=f.write('perf/windows.json',{schema:'hp-xb10-windows/1',software:true,records:[{key:'0|B|C1_main_walk',window:{n:60},evaluation:{pass:true,rows:[{key:'callsTotal',value:null,ok:null}]}}]});
    f.bundle.performance=[{profile:'T1',method:'software',file:p.path}];
    const r=validateBundle(f.bundle,{root:f.root});assert.equal(r.complete,false);assert.ok(r.rows.some(r=>r.status==='UNMEASURED'||r.status==='FAIL'));
  }finally{f.clean();}
});
test('XB10a traversal, absolute paths, duplicate inventory and symlink escapes are invalid',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');
  for(const mode of ['traversal','absolute','duplicate','symlink']){
    const f=fixtureBundle();try{
      if(mode==='traversal')f.bundle.files[0].path='../escape';
      if(mode==='absolute')f.bundle.files[0].path=path.join(f.root,f.bundle.files[0].path);
      if(mode==='duplicate')f.bundle.files.push({...f.bundle.files[0]});
      if(mode==='symlink'){const file=path.join(f.root,f.bundle.files[0].path);fs.unlinkSync(file);fs.symlinkSync('/etc/hostname',file);}
      assert.equal(validateBundle(f.bundle,{root:f.root}).valid,false,mode);
    }finally{f.clean();}
  }
});
test('XB10a Gate B binds authentic eight-scene owner export to candidate, bundle and host review',async()=>{
  const {validateGateB}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    const owner={round:1,ts:'2026-11-05T22:00:00+07:00',scenes:Array.from({length:8},(_,i)=>({id:'C'+(i+1),verdict:'duyet',note:''}))};
    const original=Buffer.from(JSON.stringify(owner)),bundleBytes=Buffer.from(JSON.stringify(f.bundle));
    const record={schema:'hp-gfx-gate-b/1',decision:'approved',round:1,ownerExportSha256:sha(original),ownerDate:owner.ts,scenes:owner.scenes.map(({id,verdict})=>({id,verdict})),candidate:f.bundle.candidate,bundleSha256:sha(bundleBytes),hostAttestation:{by:'host operator',receivedFromOwner:true,reviewedCandidate:f.bundle.candidate,bundleSha256:sha(bundleBytes),gallerySha256:'e'.repeat(64),ownerSource:'owner-export.json',attestedAt:owner.ts}};
    const options={bundle:f.bundle,bundleBytes,owner:original,candidate:f.bundle.candidate};
    assert.equal(validateGateB(record,options).valid,true);
    assert.equal(validateGateB({...record,scenes:record.scenes.slice(0,7)},options).valid,false);
    assert.equal(validateGateB(record,{...options,owner:Buffer.from(JSON.stringify({...owner,scenes:owner.scenes.slice(0,7)}))}).valid,false);
    assert.equal(validateGateB({...record,candidate:{...record.candidate,commit:'d'.repeat(40)}},options).valid,false);
    assert.equal(validateGateB({...record,hostAttestation:undefined},options).valid,false);
    assert.equal(validateGateB(record,{...options,owner:Buffer.from('template approval')}).valid,false);
    assert.equal(validateGateB({...record,round:2},options).valid,false);
    assert.equal(validateGateB(record,{...options,bundle:{...f.bundle,round:2}}).valid,false,'parsed bundle cannot differ from original bytes');
    assert.equal(validateGateB({...record,scenes:[null,...record.scenes.slice(1)]},options).valid,false);
  }finally{f.clean();}
});
test('XB10a full raw ABBA control may exceed budget; null applicable candidate row remains unmeasured despite aggregate pass',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    const raw=fixturePerformance(f,{nullCount:true,legacyOverrun:true});
    assert.equal(raw.records.find(r=>r.run===1&&r.cell==='C1_main_walk').evaluation.pass,true,'reproduce budget aggregate null loophole');
    const r=validateBundle(f.bundle,{root:f.root});assert.equal(r.valid,true,JSON.stringify(r.issues));assert.equal(r.complete,false);
    assert.ok(r.rows.some(x=>x.id.endsWith('/callsTotal')&&x.side==='B'&&x.value===null&&x.status==='UNMEASURED'));
    assert.ok(r.rows.some(x=>x.id.endsWith('/callsTotal')&&x.side==='A'&&x.legacyBudgetStatus==='FAIL'&&x.status==='PASS'));
    const bad=structuredClone(raw);bad.records[0].window.n=59;f.rewrite('perf-T1/windows.json',bad);assert.equal(validateBundle(f.bundle,{root:f.root}).valid,false);
  }finally{f.clean();}
});
test('XB10a software raw windows retain count rows and prohibit timing PASS',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    fixturePerformance(f,{software:true});const r=validateBundle(f.bundle,{root:f.root});assert.equal(r.valid,true,JSON.stringify(r.issues));assert.equal(r.complete,false);
    assert.ok(r.rows.some(x=>x.status==='UNMEASURED-BOX'));assert.ok(r.rows.some(x=>x.id.endsWith('/callsTotal')&&x.status==='PASS'));
  }finally{f.clean();}
});
test('XB10a staged round1 root validates original relative manifests without rebasing',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle(),dir=path.join(f.root,'staged'),stage=path.join(dir,'round1');try{
    fs.mkdirSync(dir);for(const entry of fs.readdirSync(f.root))if(entry!=='staged')fs.cpSync(path.join(f.root,entry),path.join(stage,entry),{recursive:true});
    assert.equal(validateBundle(f.bundle,{root:stage}).valid,true);assert.equal(validateBundle(f.bundle,{root:dir}).valid,false);
  }finally{f.clean();}
});
test('XB10a written owner acceptance requires round 2, exact original quote/file/hash and host binding',async()=>{
  const {validateGateB}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    f.bundle.round=2;const text=Buffer.from('Tôi duyệt cả 8 cảnh trong bộ ảnh này.\n'),bytes=Buffer.from(JSON.stringify(f.bundle)),date='2026-11-05T22:00:00+07:00';
    const record={schema:'hp-gfx-gate-b/1',decision:'approved',round:2,ownerExportSha256:sha(text),ownerDate:date,scenes:Array.from({length:8},(_,i)=>({id:'C'+(i+1),verdict:'duyet'})),candidate:f.bundle.candidate,bundleSha256:sha(bytes),ownerAcceptance:{quote:text.toString().trim(),source:'owner.txt',sha256:sha(text)},hostAttestation:{by:'host operator',receivedFromOwner:true,reviewedCandidate:f.bundle.candidate,bundleSha256:sha(bytes),gallerySha256:'e'.repeat(64),ownerSource:'owner.txt',attestedAt:date}};
    const options={bundle:f.bundle,bundleBytes:bytes,owner:text,candidate:f.bundle.candidate};assert.equal(validateGateB(record,options).valid,true);
    assert.equal(validateGateB({...record,round:1},options).valid,false);
    assert.equal(validateGateB({...record,ownerAcceptance:{...record.ownerAcceptance,quote:'All eight scenes approved'}},options).valid,false);
    assert.equal(validateGateB({...record,ownerAcceptance:{...record.ownerAcceptance,source:'other.txt'}},options).valid,false);
    const negative=Buffer.from('I do not approve all eight scenes.');
    assert.equal(validateGateB({...record,ownerExportSha256:sha(negative),ownerAcceptance:{quote:negative.toString(),source:'owner.txt',sha256:sha(negative)}},{...options,owner:negative}).valid,false);
    assert.equal(validateGateB({...record,ownerExportSha256:sha(negative),ownerAcceptance:{quote:'approve all eight scenes',source:'owner.txt',sha256:sha(negative)}},{...options,owner:negative}).valid,false,'quote cannot omit the original negation');
    for(const phrase of ['Not all eight scenes are approved.','Tôi chưa thực sự duyệt cả 8 cảnh.','I will approve all eight scenes after changes.','Tôi duyệt cả 8 cảnh nếu sửa hết lỗi.']){
      const original=Buffer.from(phrase);
      assert.equal(validateGateB({...record,ownerExportSha256:sha(original),ownerAcceptance:{quote:phrase,source:'owner.txt',sha256:sha(original)}},{...options,owner:original}).valid,false,'negated, future or conditional approval is not acceptance: '+phrase);
    }
    for(const phrase of ['Tôi duyệt cả 8 cảnh, không còn yêu cầu sửa.','All eight scenes approved; no further changes required.']){
      const accepted=Buffer.from(phrase);
      assert.equal(validateGateB({...record,ownerExportSha256:sha(accepted),ownerAcceptance:{quote:phrase,source:'owner.txt',sha256:sha(accepted)}},{...options,owner:accepted}).valid,true,'unrelated negative wording does not negate an explicit approval');
    }
  }finally{f.clean();}
});
test('XB10a raw URL readback rejects mislabeled flags and cannot be omitted for completion',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');const f=fixtureBundle();try{
    const raw=fixturePerformance(f);raw.records[1].pins.query.gfx2='wrong';f.rewrite('perf-T1/windows.json',raw);assert.equal(validateBundle(f.bundle,{root:f.root}).valid,false);
    delete raw.records[1].pins.query;f.rewrite('perf-T1/windows.json',raw);const r=validateBundle(f.bundle,{root:f.root});assert.equal(r.valid,true,JSON.stringify(r.issues));assert.ok(r.rows.some(r=>r.id.endsWith('/query-pins')&&r.status==='UNMEASURED'));
  }finally{f.clean();}
});
test('XB10a performance rejects a baseline from another cell or a failed raw record',async()=>{
  const {validateBundle}=await import('../tools/qa/gfx/xb10_bundle.mjs');
  for(const mode of ['cell','error']){const f=fixtureBundle();try{
    const raw=fixturePerformance(f),target=raw.records.find(r=>r.side==='B'&&r.cell==='C1_main_walk');
    if(mode==='cell')target.baseline.key=target.baseline.key.replace('C1_main_walk','C1_main_bike');
    else raw.records.find(r=>r.key===target.baseline.key).error='retained measurement failure';
    f.rewrite('perf-T1/windows.json',raw);assert.equal(validateBundle(f.bundle,{root:f.root}).valid,false,mode);
  }finally{f.clean();}}
});
