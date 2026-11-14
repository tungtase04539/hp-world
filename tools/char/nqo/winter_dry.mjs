// Four-file dry check, private index and dangling objects only; no ref update.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { verify } from './winter_profile.mjs';
import { PATHS,jsonBytes,sha256 } from './bundle.mjs';
import { FIX_BASE } from './winter_stage.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export async function winterDry({out}){
  out=path.resolve(out);const bundle=verify(await fs.readFile(path.join(out,'nqocw_assets.tar')),{profile:'nqocw'}),index=path.join(out,'dry-index'),worktree=path.join(out,'dry-base'),git=(args,input,env={})=>execFileSync('git',args,{cwd:root,input,env:{...process.env,...env},timeout:120000,maxBuffer:128*1048576}),parent=git(['rev-parse','--verify','origin/assets-storage']).toString().trim(),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json')));
  if(parent!==stage.parent)throw Error('NQOCWF dry parent changed');for(const p of [index,worktree])try{await fs.lstat(p);throw Error('NQOCWF dry path already exists');}catch(e){if(e.code!=='ENOENT')throw e;}
  let added=false,result;const links=[],published=PATHS.filter(p=>git(['ls-tree','--name-only',parent,'--',p]).toString().trim());
  if(published.length!==12)console.log('NQOC_NOT_YET_PUBLISHED paths='+published.length+'/12');
  try{
    const env={GIT_INDEX_FILE:index};git(['read-tree',parent],undefined,env);
    for(const f of bundle.files){if(git(['ls-tree','--name-only',parent,'--',f.path]).toString().trim())throw Error('NQOCWF dry requires A-only '+f.path);const oid=git(['hash-object','-w','--stdin'],f.bytes).toString().trim();git(['update-index','--add','--cacheinfo','100644',oid,f.path],undefined,env);}
    const tree=git(['write-tree'],undefined,env).toString().trim(),dry=git(['commit-tree',tree,'-p',parent],Buffer.from('NQOCWF dry asset validation; no ref update\n')).toString().trim(),diff=git(['diff-tree','--no-commit-id','--name-status','-r',parent,dry]).toString().trim().split('\n');
    if(diff.length!==4||diff.some(d=>!d.startsWith('A\t')))throw Error('NQOCWF dry exact four additions required');
    git(['worktree','add','--detach',worktree,FIX_BASE]);added=true;
    for(const relative of ['node_modules','server/node_modules','tools/qa/node_modules']){
      const source=path.join(root,relative),target=path.join(worktree,relative);try{await fs.stat(source);}catch{continue;}try{await fs.lstat(target);continue;}catch(e){if(e.code!=='ENOENT')throw e;}await fs.mkdir(path.dirname(target),{recursive:true});await fs.symlink(source,target,'dir');links.push(target);
    }
    const asset=path.join(worktree,'js/assets.js'),original=await fs.readFile(asset,'utf8'),names=bundle.files.filter(f=>f.path.startsWith('assets/')).map(f=>f.path),patched=original.replace(/export const ASSETS_SHA = '[a-f0-9]{40}'/,`export const ASSETS_SHA = '${dry}'`).replace(/export const N2_FILES = \[([^\]]*)\];/,(all,inside)=>`export const N2_FILES = [${inside}, ${names.map(n=>JSON.stringify(n)).join(', ')}];`);
    if(patched===original||names.some(n=>!patched.includes(n)))throw Error('NQOCWF temporary pin/list patch failed');await fs.writeFile(asset,patched);
    let code=0,log;
    try{log=execFileSync('/opt/homebrew/bin/timeout',['600',process.execPath,'tools/check_assets.mjs'],{cwd:worktree,env:{...process.env,ASSETS_SHA:dry},timeout:620000,maxBuffer:32*1048576,encoding:'utf8'});}catch(e){code=e.status??1;log=String(e.stdout??'')+String(e.stderr??'');}finally{await fs.writeFile(asset,original);}
    await fs.writeFile(path.join(out,'dry_check.log'),log);const checks=names.map(name=>({path:name,ok:log.split('\n').some(l=>l.startsWith('OK')&&l.includes(name)&&l.endsWith('lite OK'))}));
    result={parent,tree,dryCommit:dry,base:FIX_BASE,nqocPublishedPaths:published.length,diff,checks,exit:code,tarSha256:sha256(await fs.readFile(path.join(out,'nqocw_assets.tar'))),refsUnchanged:git(['rev-parse','origin/assets-storage']).toString().trim()===parent};
    await fs.writeFile(path.join(out,'dry.json'),jsonBytes(result));if(code!==0||checks.some(c=>!c.ok)||!result.refsUnchanged)throw Error('NQOCWF dry check_assets failed');console.log('NQOCWF_DRY files=4 full+lite=OK refs=unchanged');
  }finally{
    for(const link of links){if(!(await fs.lstat(link)).isSymbolicLink())throw Error('NQOCWF owned symlink changed');execFileSync('rm',[link],{cwd:root,timeout:10000});try{await fs.lstat(link);throw Error('NQOCWF link remains');}catch(e){if(e.code!=='ENOENT')throw e;}}
    if(added)git(['worktree','remove','--force',worktree]);await fs.rm(index,{force:true});await fs.writeFile(path.join(out,'dry_cleanup.json'),jsonBytes({linksRemoved:links,worktreeRemoved:added,indexRemoved:true}));
  }return result;
}
