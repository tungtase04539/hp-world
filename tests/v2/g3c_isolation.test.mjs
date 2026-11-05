import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { spawnSync } from 'node:child_process';
import { cranePlugin } from '../../js/shared/v2/jobs/port/crane.js';
const root=new URL('../../',import.meta.url);
const git=args=>{const r=spawnSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:30*1024*1024});assert.equal(r.status,0,r.stderr);return r.stdout;};

test('G3c dormant imports: every base-existing executable and the default boot graph are byte-identical',()=>{
 assert.equal(cranePlugin.id,'lai_cau');
 const changed=git(['diff','--name-status','--no-renames','g3-base']).trim().split('\n').filter(Boolean);
 for(const line of changed){const [status,path]=line.split('\t');if(status==='M')assert.equal(path,'KNOWLEDGE.md');else assert.equal(status,'A');}
 // Exact owned dormant base paths, never a parent-folder exemption.
 const dormant=['js/shared/v2/jobs/port/common.js','js/shared/v2/jobs/port/design.js','js/jobs4/port/frame.js','js/jobs4/port/props.js','tools/qa/g3a_shots.mjs','tools/qa/g3a_stage.html','tools/v2/gen_g3_design.mjs'];
 for(const p of dormant)assert.equal(fs.readFileSync(new URL(p,root),'utf8'),git(['show','g3-base:'+p]),p);
 for(const p of ['index.html','js/main.js','js/props.js','js/v2/registry.js','js/phone/v2_apps.js','tools/pages_manifest.json']){
  const source=fs.readFileSync(new URL(p,root),'utf8');assert.equal(source,git(['show','g3-base:'+p]),p);assert.doesNotMatch(source,/["'][^"'\n]*port\/crane/);
 }
});
