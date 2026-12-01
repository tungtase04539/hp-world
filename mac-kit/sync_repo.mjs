import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { checked } from './process.mjs';
import { plainFile } from './protocol.mjs';

// Cross-platform so the INITIAL clone and a SECOND setup can be exercised with
// real bundles on the laptop. bundle verify must run inside the destination repo.
export async function syncRepo({repo,bundle}) {
  if(!path.isAbsolute(repo)||!path.isAbsolute(bundle))throw new Error('Absolute repo/bundle paths required');
  plainFile(bundle);
  const git=(args,timeoutMs=120000)=>checked('git',['-c','core.hooksPath=/dev/null',...args],{timeoutMs});
  if(fs.existsSync(repo)) {
    if(fs.lstatSync(repo).isSymbolicLink()||!fs.existsSync(path.join(repo,'.git'))||!fs.lstatSync(path.join(repo,'.git')).isDirectory())
      throw new Error('Existing destination is not a normal repository directory');
    await git(['-C',repo,'bundle','verify',bundle]);
  } else {
    await git(['clone','--no-checkout','--branch','noibo',bundle,repo],1200000);
    await git(['-C',repo,'remote','remove','origin']);
    await git(['-C',repo,'sparse-checkout','set','--no-cone','/*','!/audit/']);
    await git(['-C',repo,'checkout','noibo'],240000);
  }
  await git(['-C',repo,'fetch','--no-tags',bundle,'refs/heads/*:refs/remotes/laptop/*'],1200000);
  return {ok:true,repo};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const get=k=>{const i=process.argv.indexOf('--'+k);return i<0?undefined:process.argv[i+1];};
  syncRepo({repo:get('repo'),bundle:get('bundle')}).then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
