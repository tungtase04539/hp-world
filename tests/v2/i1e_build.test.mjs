import test, {before} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {planBuild} from '../../tools/build_pages.mjs';
import {planI1InternalBuild,buildI1Internal,mergeI1Manifest} from '../../tools/v2/internal_build.mjs';
import {pathHas} from '../helpers/env_gate.mjs';

const boxEvidence=path.resolve(path.sep,'work','evidence');
// The builder deliberately only writes under the box evidence mount. Missing
// required storage is a failing environment contract, never a required skip.
before(()=>assert.ok(pathHas(boxEvidence), 'I1e requires the writable evidence mount supplied by hp-box'));

const fixture=t=>{
  const repo=fs.mkdtempSync(path.join(os.tmpdir(),'i1e-build-'));
  t.after(()=>fs.rmSync(repo,{recursive:true,force:true}));
  const git=(...args)=>execFileSync('git',['-C',repo,...args],{encoding:'utf8',stdio:['ignore','pipe','pipe']}).trim();
  const put=(file,value)=>{fs.mkdirSync(path.dirname(path.join(repo,file)),{recursive:true});fs.writeFileSync(path.join(repo,file),value);};
  git('init','-q');
  const commit=()=>{git('add','-A');git('-c','user.name=I1e fixture','-c','user.email=fixture@example.invalid','commit','-qm','fixture');};
  const glb=Buffer.alloc(64);glb.writeUInt32LE(0x46546c67);glb.writeUInt32LE(2,4);glb.writeUInt32LE(64,8);
  put('assets/sample.glb',glb);put('assets_lite/sample.glb',glb);commit();
  const pin=git('rev-parse','HEAD');git('rm','-rq','assets','assets_lite');
  const manifest={include:[{glob:'index.html'},{glob:'js/**/*.js'}],
    sites:[{project:'public',publicSolo:true}],targetProject:'public',
    qaOnlyStrip:[{path:'js/main.js',find:'globalThis.qaOnly=1;',replace:'',reason:'fixture QA block'}],
    provenanceAcknowledged:[],deny:[{glob:'private/**'}]};
  put('tools/pages_manifest.json',JSON.stringify(manifest));
  put('index.html','<!doctype html><script type="module" src="js/main.js"></script>');
  put('js/main.js',"import './assets.js'; import './world.js'; globalThis.qaOnly=1;");
  put('js/world.js',"export const models=['assets/sample.glb'];");put('js/vehicles.js','export const vehicles=[];');
  put('js/assets.js',`const ASSETS_SHA = '${pin}';\nconst OVERSIZE = new Set([]);\nexport const IP_REMOVED = new Set([].map((n) => 'assets/' + n + '.glb'));\n`);
  put('js/glbparts.js','export const GLB_PART_BYTES=1000;');put('js/site_mode.js','export const PUBLIC_SOLO_SITE=false;');
  put('content/v2/economy.json','{"version":2}');put('assets/v2/D1/icons.svg','<svg xmlns="http://www.w3.org/2000/svg"/>');
  put('css/v2/i1_phone.css','.i1-phone{color:inherit}');put('lib/jsm/libs/basis/basis_transcoder.wasm',Buffer.from([0,97,115,109,1,0,0,0]));
  put('css/v2/transport/xe_om.css','.ride{color:inherit}');
  put('js/v2/worker.mjs','export const worker=true;');commit();
  return {repo,put,commit,manifest};
};

test('I1e internal overlay uses committed public policy, adds v2/kit/worker/wasm and preserves public output',t=>{
  const f=fixture(t),date=new Date('2026-11-07T00:00:00Z');
  const before=planBuild({repo:f.repo,date});
  const plan=planI1InternalBuild({repo:f.repo,date});
  assert.deepEqual(plan.errors,[]);
  const files=new Map(plan.plan.map(e=>[e.path,e]));
  for(const file of ['content/v2/economy.json','assets/v2/D1/icons.svg','css/v2/i1_phone.css','css/v2/transport/xe_om.css','js/v2/worker.mjs','lib/jsm/libs/basis/basis_transcoder.wasm']){
    assert.ok(files.has(file),file);
    assert.equal(before.plan.some(entry=>entry.path===file),false,'overlay-only: '+file);
  }
  assert.doesNotMatch(files.get('js/main.js').content,/qaOnly/);
  assert.match(files.get('js/site_mode.js').content,/false/);
  assert.deepEqual(planBuild({repo:f.repo,date}).plan,before.plan);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(f.repo,'tools/pages_manifest.json'))),f.manifest);
  f.put('content/v2/economy.json','uncommitted');
  assert.equal(files.get('content/v2/economy.json').content,'{"version":2}');
});

test('I1e overlay cannot weaken provenance, brand, deny or QA-strip rules',t=>{
  const f=fixture(t);
  for(const key of ['deny','exclude','qaOnlyStrip','provenanceAcknowledged','signTextAllowed','authenticationAllowed'])
    assert.throws(()=>mergeI1Manifest(f.manifest,{version:1,include:[],[key]:[]}),/overlay/);
  f.put('content/v2/leak.json','{"source":"Street View"}');f.commit();
  const plan=planI1InternalBuild({repo:f.repo});
  assert.ok(plan.errors.some(e=>e.includes('content/v2/leak.json')));
  const rejected=path.join(boxEvidence,'i1e','rejected-build');
  assert.throws(()=>buildI1Internal({repo:f.repo,out:rejected}),/build_refused/);
  assert.equal(fs.existsSync(rejected),false);
});

test('I1e writer requires a fresh evidence destination and writes the exact planned binary bytes',t=>{
  const f=fixture(t),parent=fs.mkdtempSync(path.join(boxEvidence,'i1e-build-test-'));
  t.after(()=>fs.rmSync(parent,{recursive:true,force:true}));
  for(const out of [undefined,'dist','/tmp/i1e-dist',path.resolve(path.sep,'work','repo','dist'),boxEvidence])assert.throws(()=>buildI1Internal({repo:f.repo,out}),/evidence/);
  const out=path.join(parent,'internal'),r=buildI1Internal({repo:f.repo,out});
  assert.equal(r.ok,true);assert.ok(r.files.every(e=>/^[a-f0-9]{64}$/.test(e.sha256)));
  assert.deepEqual(JSON.parse(fs.readFileSync(out+'.build.json','utf8')),r);
  assert.deepEqual(fs.readFileSync(path.join(out,'lib/jsm/libs/basis/basis_transcoder.wasm')),Buffer.from([0,97,115,109,1,0,0,0]));
  assert.throws(()=>buildI1Internal({repo:f.repo,out}),/fresh/);
  fs.symlinkSync(parent,path.join(parent,'link'));
  assert.throws(()=>buildI1Internal({repo:f.repo,out:path.join(parent,'link','escape')}),/symlink/);
});
