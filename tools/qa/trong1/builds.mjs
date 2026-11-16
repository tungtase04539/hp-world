// Local, offline distributions for validation. No deployment is performed.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planBuild,buildPages} from '../../build_pages.mjs';
const E=path.resolve(process.argv[2]),rows=[];
if(!process.env.TRONG1_BUILD_TARGET){
  for(const name of ['default','phocang'])execFileSync(process.execPath,['--max-old-space-size=4096',fileURLToPath(import.meta.url),E],{timeout:1000000,stdio:'inherit',env:{...process.env,TRONG1_BUILD_TARGET:name}});
  fs.writeFileSync(path.join(E,'qa/builds.json'),JSON.stringify(['default','phocang'].map(n=>JSON.parse(fs.readFileSync(path.join(E,'qa/build-'+n+'.json')))),null,2)+'\n');
}else for(const targetProject of [process.env.TRONG1_BUILD_TARGET==='default'?null:process.env.TRONG1_BUILD_TARGET]){
  const name=targetProject??'default',out=path.join(E,'dist',name),plan=planBuild({targetProject});
  const row={name,sha:plan.sha,errors:plan.errors,drumInPlan:plan.plan.some(f=>f.path==='content/nq/drum.json')};rows.push(row);
  const save=()=>fs.writeFileSync(path.join(E,'qa/build-'+name+'.json'),JSON.stringify(row,null,2)+'\n');save();
  if(plan.errors.length)throw Error(JSON.stringify(row));
  const built=buildPages({targetProject,out});row.summary=built.summary;row.drumInDist=fs.existsSync(path.join(out,'content/nq/drum.json'));
  save();
  if(!row.drumInPlan||!row.drumInDist)throw Error('missing drum table in '+name);
  console.log('TRONG1_BUILD '+JSON.stringify(row));
}
