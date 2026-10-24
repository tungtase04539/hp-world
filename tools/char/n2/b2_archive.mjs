// Local assets-storage commit via a private index. No checkout, remote or production changes.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {spawnSync} from 'node:child_process';
const root='C:/Users/Admin/hp-world-work/char/n2_b2';
const index=path.join(os.tmpdir(),`n2-b2-assets-${process.pid}.index`);
const env={...process.env,GIT_INDEX_FILE:index};
function git(args,input){const r=spawnSync('git',args,{env,input,encoding:'utf8',windowsHide:true,maxBuffer:8*1024**2});if(r.status!==0)throw Error(`${args[0]}: ${r.stderr}`);return r.stdout.trim();}
function guard(){const d=fs.statfsSync('C:/');if(d.bavail*d.bsize<=45*1024**3)throw Error('Disk <=45 GiB');}
const catalogFile=new URL('./wardrobe.json',import.meta.url),catalog=JSON.parse(fs.readFileSync(catalogFile));
const entries=[];
try{
 for(const outfit of catalog.outfits)for(const sex of ['male','female'])for(const tier of ['full','lite']){
  guard();const name=outfit.variants[sex][tier];entries.push({name,oid:git(['hash-object','-w',`${root}/${name}`])});
 }
 for(let attempt=0;attempt<5;attempt++){
  const parent=git(['rev-parse','refs/heads/assets-storage']);
  git(['read-tree',parent]);
  for(const {name,oid}of entries)git(['update-index','--add','--cacheinfo',`100644,${oid},${name}`]);
  const tree=git(['write-tree']);
  const commit=git(['commit-tree',tree,'-p',parent], 'N2 B2: eight cosmetic outfit pairs, N1 identity and full/lite\n');
  const update=spawnSync('git',['update-ref','refs/heads/assets-storage',commit,parent],{env,encoding:'utf8',windowsHide:true});
  if(update.status!==0){if(attempt===4)throw Error(update.stderr);continue;}
  for(const {name,oid}of entries)if(git(['rev-parse',`${commit}:${name}`])!==oid)throw Error(`Archive mismatch ${name}`);
  catalog.asset_commit=commit;fs.writeFileSync(catalogFile,JSON.stringify(catalog,null,2)+'\n');
  fs.writeFileSync(`${root}/asset_commit.json`,JSON.stringify({commit,parent,files:entries},null,2));
  console.log(`Local assets-storage ${commit}: ${entries.length} files; no push`);break;
 }
}finally{if(fs.existsSync(index))fs.unlinkSync(index);}
