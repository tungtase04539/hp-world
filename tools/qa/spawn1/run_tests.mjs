import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
const root=path.resolve(new URL('../../../',import.meta.url).pathname),out=path.join(root,'E/spawn1-tests');
fs.mkdirSync(out,{recursive:true});
const fresh=['server/test/spawn1_event.test.js','tests/nq/spawn1_yard.test.mjs','tests/nq/spawn1_arrival.test.mjs','tests/spawn1_client.test.mjs'];
const regress=['server/test/shared_spawns.test.js','server/test/quest3_spawn.test.js','server/test/nqqa2_campus_spawn.test.js',
  'server/test/relocate.test.js','server/test/meet.test.js','tests/nq/nq18_role.test.mjs','tests/nq/nqname_identity.test.mjs',
  'tests/hvtturn2_geometry.test.mjs','tests/staircam1_provenance.test.mjs','tests/nq/nqend1_provenance.test.mjs',
  'tests/nqrooms2_provenance.test.mjs','tests/e10_hermetic_census.test.mjs','tests/gfx_patch_audit.test.mjs'];
const rows=[];
for(const base of [false,true])for(const file of base?fresh:[...fresh,...regress])for(const preload of [false,true]){
  const name=(base?'base-':'branch-')+(preload?'preload-':'plain-')+file.replaceAll('/','_'),env={...process.env,SPAWN1_BASE:base?'1':'0'};
  delete env.NODE_TEST_CONTEXT;
  const start=Date.now(),r=spawnSync(process.execPath,[...(preload?['--import','./tests/net/register.mjs']:[]),'--test',file],{cwd:root,env,timeout:235000,maxBuffer:8<<20,encoding:'utf8'});
  fs.writeFileSync(path.join(out,name+'.tap'),r.stdout+'\n'+r.stderr);
  rows.push({file,base,mode:preload?'preload':'plain',status:r.status,signal:r.signal,ms:Date.now()-start,log:name+'.tap'});
  fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(rows,null,2)+'\n');
  console.log((r.status===0?'PASS':'FAIL')+' '+name+' '+(Date.now()-start)+'ms');
}
process.exitCode=rows.some(r=>r.base?r.status===0:r.status!==0)?1:0;
