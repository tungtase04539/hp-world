import test, {before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {runI1Smoke,inspectI1InternalOutput,inspectI1FileProvenance} from '../../tools/qa/i1_boot_smoke.mjs';
import {pathHas} from '../helpers/env_gate.mjs';

const boxEvidence=path.resolve(path.sep,'work','evidence');
// This required suite uses the same evidence destination contract as the real
// runner. An absent mount must fail rather than silently skip the smoke gate.
before(()=>assert.ok(pathHas(boxEvidence), 'I1e requires the writable evidence mount supplied by hp-box'));

const hash=value=>createHash('sha256').update(value).digest('hex');
function temporary(t){
  const dir=fs.mkdtempSync(path.join(boxEvidence,'i1e-smoke-test-'));
  t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));return dir;
}

test('I1e smoke refuses pending host history and preserves the failed inputs without launching a browser',async t=>{
  const dir=temporary(t),inputs=path.join(dir,'inputs');fs.mkdirSync(inputs);
  fs.writeFileSync(path.join(inputs,'I1_FILES.txt'),'PENDING: host refresh required\n');
  fs.writeFileSync(path.join(inputs,'I1_FILES.json'),JSON.stringify({status:'PENDING',i1Pre:null,tags:[]}));
  const result=await runI1Smoke({base:'/work/base-I1e',internal:path.join(dir,'absent'),out:path.join(dir,'out'),i1Files:path.join(inputs,'I1_FILES.txt')});
  assert.equal(result.pass,false);assert.equal(result.chromiumLaunches,0);
  assert.ok(result.blockers.some(row=>row.code==='i1_host_provenance_required'));
  assert.ok(result.blockers.some(row=>row.code==='i1_internal_build_required'));
  assert.equal(result.stages.length,0);
  const saved=JSON.parse(fs.readFileSync(path.join(dir,'out','summary.json'),'utf8'));
  assert.deepEqual(saved,result);assert.equal(saved.status,'BLOCKED');
  await assert.rejects(runI1Smoke({base:'/work/base-I1e',internal:path.join(dir,'absent'),out:path.join(dir,'out'),i1Files:path.join(inputs,'I1_FILES.txt')}),/fresh/);
});

test('I1e smoke validates every output byte against the internal build receipt',t=>{
  const dir=temporary(t),internal=path.join(dir,'internal');fs.mkdirSync(internal);
  const bytes=Buffer.from('<!doctype html><title>fixture</title>');fs.writeFileSync(path.join(internal,'index.html'),bytes);
  const receipt={ok:true,internalOnly:true,out:internal,sha:'1'.repeat(40),assetsSha:'2'.repeat(40),errors:[],
    files:[{path:'index.html',bytes:bytes.length,sha256:hash(bytes)}]};
  fs.writeFileSync(internal+'.build.json',JSON.stringify(receipt));
  assert.equal(inspectI1InternalOutput(internal).ok,true);
  fs.writeFileSync(path.join(internal,'index.html'),'<title>changed</title>');
  assert.equal(inspectI1InternalOutput(internal).ok,false);
  fs.writeFileSync(path.join(internal,'index.html'),bytes);fs.writeFileSync(path.join(internal,'extra.js'),'extra');
  assert.equal(inspectI1InternalOutput(internal).ok,false);
  fs.rmSync(path.join(internal,'extra.js'));fs.rmSync(internal+'.build.json');
  assert.equal(inspectI1InternalOutput(internal).ok,false);
});

test('I1e cumulative provenance never substitutes dispatch BASE for a missing pre-I1 SHA',t=>{
  const dir=temporary(t),txt=path.join(dir,'I1_FILES.txt');
  fs.writeFileSync(txt,'js/v2/registry.js\njs/shared/v2/shop_sim.js\njs/v2/integration/boot.js\n');
  fs.writeFileSync(path.join(dir,'I1_FILES.json'),JSON.stringify({status:'READY',i1Pre:null,tags:['I1a','I1b','I1c','I1d','I1f']}));
  assert.equal(inspectI1FileProvenance(txt).ok,false);
  fs.writeFileSync(path.join(dir,'I1_FILES.json'),JSON.stringify({status:'READY',i1Pre:'1'.repeat(40),tags:['I1a','I1b','I1c','I1d','I1f']}));
  const result=inspectI1FileProvenance(txt);assert.equal(result.ok,true);
  assert.equal(result.i1Pre,'1'.repeat(40));assert.equal(result.files.length,3);
  fs.writeFileSync(txt,'js/v2/registry.js\n../outside.js\n');assert.equal(inspectI1FileProvenance(txt).ok,false);
});

test('I1e smoke never accepts repository or public output paths',async()=>{
  for(const out of ['/work/repo/dist','dist','/tmp/boot'])await assert.rejects(runI1Smoke({out}),/evidence/);
});
