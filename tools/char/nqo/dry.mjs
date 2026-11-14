// Dry publication writes only dangling Git objects and a job-owned temp index.
// It never updates assets-storage, a remote ref or the main worktree asset pin.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync, spawn } from 'node:child_process';
import { verify, sha256, jsonBytes } from './bundle.mjs';
const root=fileURLToPath(new URL('../../../',import.meta.url));
export async function dry(options){
  if(!options.out)throw Error('NQOC dry --out required');const out=path.resolve(options.out),index=path.join(out,'idx'),worktree=path.join(out,'dry-base'),bundle=verify(await fs.readFile(path.join(out,'nqoc_assets.tar'))),logFile=path.join(out,'dry_check.log');
  const git=(args,input,env={})=>execFileSync('git',args,{cwd:root,env:{...process.env,...env},input,timeout:60000,maxBuffer:64*1048576});
  const old=git(['rev-parse','--verify','origin/assets-storage']).toString().trim(),stage=JSON.parse(await fs.readFile(path.join(out,'stage.json')));if(old!==stage.parent)throw Error('NQOC assets parent changed; regenerate stage');
  try{await fs.lstat(index);throw Error('NQOC dry temp index already exists');}catch(e){if(e.code!=='ENOENT')throw e;}
  try{await fs.lstat(worktree);throw Error('NQOC dry worktree already exists');}catch(e){if(e.code!=='ENOENT')throw e;}
  let added=false;const links=[];let result;
  try{
    const env={GIT_INDEX_FILE:index};git(['read-tree',old],undefined,env);
    for(const f of bundle.files){const exists=git(['ls-tree','--name-only',old,'--',f.path]).toString().trim();if(exists)throw Error('NQOC dry expected A-only path '+f.path);const hash=git(['hash-object','-w','--stdin'],f.bytes).toString().trim();git(['update-index','--add','--cacheinfo','100644',hash,f.path],undefined,env);}
    const tree=git(['write-tree'],undefined,env).toString().trim(),commitEnv={GIT_AUTHOR_NAME:'NQOC dry',GIT_AUTHOR_EMAIL:'noreply@openai.com',GIT_AUTHOR_DATE:'2026-11-14T00:00:00Z',GIT_COMMITTER_NAME:'NQOC dry',GIT_COMMITTER_EMAIL:'noreply@openai.com',GIT_COMMITTER_DATE:'2026-11-14T00:00:00Z'},commit=git(['commit-tree',tree,'-p',old],Buffer.from('NQOC dry publish validation; no ref update\n'),commitEnv).toString().trim();
    const diff=git(['diff-tree','--no-commit-id','--name-status','-r',old,commit]).toString().trim().split('\n');if(diff.length!==12||diff.some(line=>!line.startsWith('A\t')))throw Error('NQOC dry delta must be exactly 12 A');
    git(['worktree','add','--detach',worktree,'ca9592025cf532b6c1e228c4626a0852fd8f1e44']);added=true;
    const validationBase=git(['-C',worktree,'rev-parse','HEAD']).toString().trim();if(validationBase!=='ca9592025cf532b6c1e228c4626a0852fd8f1e44')throw Error('NQOCFU dry validation base mismatch');
    for(const relative of ['node_modules','server/node_modules','tools/qa/node_modules']){const source=path.join(root,relative),target=path.join(worktree,relative);try{await fs.stat(source);}catch{continue;}try{await fs.lstat(target);continue;}catch(error){if(error.code!=='ENOENT')throw error;}await fs.mkdir(path.dirname(target),{recursive:true});await fs.symlink(source,target,'dir');links.push(target);}
    const assetFile=path.join(worktree,'js/assets.js'),original=await fs.readFile(assetFile,'utf8'),names=bundle.files.filter(f=>f.path.startsWith('assets/')).map(f=>f.path);let source=original.replace(/export const ASSETS_SHA = '[a-f0-9]{40}'/,`export const ASSETS_SHA = '${commit}'`);source=source.replace(/export const N2_FILES = \[([^\]]*)\];/,(all,inside)=>`export const N2_FILES = [${inside}, ${names.map(n=>JSON.stringify(n)).join(', ')}];`);if(source===original||!source.includes(names[0]))throw Error('NQOC dry pin/paths patch failed');await fs.writeFile(assetFile,source);
    const log=await fs.open(logFile,'w');let code;
    try{const deadline=path.join(out,'deadline.mjs');const child=spawn(process.execPath,[deadline,'600',process.execPath,'tools/check_assets.mjs'],{cwd:worktree,stdio:['ignore',log.fd,log.fd],env:{...process.env,ASSETS_SHA:commit}});code=await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',resolve);});}finally{await log.close();await fs.writeFile(assetFile,original);}
    const logText=await fs.readFile(logFile,'utf8'),checks=names.map(name=>({path:name,ok:logText.split('\n').some(line=>line.startsWith('OK')&&line.includes(name)&&line.endsWith('lite OK'))}));
    result={schema:'hp.nqoc-dry/1',parent:old,tree,dryCommit:commit,base:validationBase,tarSha256:sha256(await fs.readFile(path.join(out,'nqoc_assets.tar'))),diff,exit:code,checks,refsUnchanged:git(['rev-parse','origin/assets-storage']).toString().trim()===old};await fs.writeFile(path.join(out,'dry.json'),jsonBytes(result));if(code!==0||checks.some(c=>!c.ok)||!result.refsUnchanged)throw Error('NQOC dry asset check failed; inspect dry_check.log');console.log('NQOC_DRY files=12 full+lite=OK refs=unchanged');
  }finally{
    for(const link of links){const stat=await fs.lstat(link);if(!stat.isSymbolicLink())throw Error('NQOC dry expected owned node_modules symlink');execFileSync('rm',[link],{cwd:root,timeout:10000});try{await fs.lstat(link);throw Error('NQOC dry link still exists');}catch(e){if(e.code!=='ENOENT')throw e;}}
    if(added)git(['worktree','remove','--force',worktree]);await fs.rm(index,{force:true});
  }
  return result;
}
