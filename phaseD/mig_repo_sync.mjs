import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import {checked,remote,quote} from './mig_common.mjs';

// Reuse Mac objects; replay only its reviewed portable-wrapper overlay.
export async function syncRepo({repo='C:/Users/Admin/hp-world',host='hp-mac'}={}){
 const known=(await remote(host,'git -C "$HOME/hp-world" rev-parse refs/remotes/laptop/noibo\n')).trim();
 if(!/^[0-9a-f]{40}$/.test(known))throw Error('Mac lacks a known laptop base');
 await checked('git',['-C',repo,'cat-file','-e',known+'^{commit}']);
 let tip=(await checked('git',['-C',repo,'rev-parse','noibo'])).trim();
 if(tip===known)return {tip,known,bundleBytes:0};
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'MIG2-git-')),bundle=path.join(temp,'noibo.bundle'),name='MIG2-'+crypto.randomUUID()+'.bundle';
 try{
  const started=Date.now();await checked('git',['-C',repo,'bundle','create',bundle,'noibo','^'+known],{timeoutMs:600000});
  tip=(await checked('git',['bundle','list-heads',bundle])).trim().split(/\s+/)[0];
  const bundleBytes=fs.statSync(bundle).size;
  await checked('scp',['-o','BatchMode=yes','-o','ConnectTimeout=15',bundle,`${host}:hp-world-work/tmp/${name}`],{timeoutMs:600000});
  const script=`set -euo pipefail
repo="$HOME/hp-world"; wt="$HOME/hp-world-work/phaseD/noibo"; bundle="$HOME/hp-world-work/tmp/${name}"
test -z "$(git -C "$repo" status --porcelain)"
test -z "$(git -C "$wt" status --porcelain)"
test "$(git -C "$repo" branch --show-current)" = noibo
test "$(git -C "$wt" branch --show-current)" = mig2/noibo
git -C "$repo" bundle verify "$bundle"
git -C "$repo" fetch "$bundle" ${tip}:refs/remotes/laptop/noibo
if ! git -C "$repo" rebase --onto refs/remotes/laptop/noibo ${known} noibo; then git -C "$repo" rebase --abort; exit 1; fi
# This is the clean, MIG2-created integration worktree; no job runs here yet.
git -C "$wt" reset --hard noibo
rm -f "$bundle"
git -C "$repo" rev-parse HEAD
`;
  const macTip=(await remote(host,script,{timeoutMs:600000})).trim().split('\n').at(-1);
  return {tip,known,macTip,bundleBytes,ms:Date.now()-started};
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
}
