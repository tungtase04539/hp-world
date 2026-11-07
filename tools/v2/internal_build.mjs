/** Owner #18: local evidence only. Public builder/policy are never modified. */
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseArgs} from 'node:util';
import {planBuild,summarize,repoRoot} from '../build_pages.mjs';

const overlayPath=new URL('./i1_internal_manifest.json',import.meta.url);
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:256*1024*1024,timeout:30000,stdio:['ignore','pipe','pipe']});

export function mergeI1Manifest(publicManifest,overlay=JSON.parse(fs.readFileSync(overlayPath,'utf8'))){
  if(overlay?.version!==1||Object.keys(overlay).some(k=>!['version','include'].includes(k))||!Array.isArray(overlay.include))throw Error('i1_overlay_policy');
  for(const row of overlay.include){
    if(!row||Object.keys(row).some(k=>!['glob','why'].includes(k))||typeof row.glob!=='string'||!row.why||! /^(?:content\/(?:v2|gfx)\/|assets\/(?:v2\/|ferry_bow_eye\.svg$|fleet_emblems\.svg$)|css\/v2\/|js\/|lib\/)/.test(row.glob)||row.glob.includes('..')||/[\\\0\r\n]/.test(row.glob))throw Error('i1_overlay_path');
  }
  const manifest=structuredClone(publicManifest);
  manifest.include=[...manifest.include,...structuredClone(overlay.include)];
  // A separate internal site retains the source's explicit ?server= switch.
  // No public site entry, publicSolo policy or network default is overwritten.
  manifest.sites=[...(manifest.sites??[]),{project:'i1-internal',publicSolo:false,defaultServer:''}];
  return manifest;
}

export function planI1InternalBuild({repo=repoRoot(),commit='HEAD',date=new Date()}={}){
  const raw=git(repo,'show',`${commit}:tools/pages_manifest.json`);
  const manifest=mergeI1Manifest(JSON.parse(raw));
  const plan=planBuild({repo,commit,date,manifest,targetProject:'i1-internal'});
  return {...plan,internalOnly:true,publicManifestSha256:hash(raw),overlaySha256:hash(fs.readFileSync(overlayPath))};
}

export function assertI1EvidenceOut(out){
  if(typeof out!=='string'||!path.isAbsolute(out))throw Error('i1_explicit_evidence_out_required');
  const resolved=path.resolve(out),root='/work/evidence';
  if(!resolved.startsWith(root+path.sep)||resolved===root)throw Error('i1_evidence_out_required');
  let current=path.parse(resolved).root;
  for(const part of resolved.slice(current.length).split(path.sep)){
    current=path.join(current,part);
    if(fs.existsSync(current)&&fs.lstatSync(current).isSymbolicLink())throw Error('i1_evidence_symlink');
  }
  if(fs.existsSync(resolved))throw Error('i1_fresh_evidence_out_required');
  if(fs.existsSync(resolved+'.build.json'))throw Error('i1_fresh_build_receipt_required');
  return resolved;
}

export function buildI1Internal(options={}){
  const out=assertI1EvidenceOut(options.out),p=planI1InternalBuild(options);
  if(p.errors.length)throw Object.assign(Error('i1_build_refused'),{plan:p});
  fs.mkdirSync(path.dirname(out),{recursive:true});
  const temporary=fs.mkdtempSync(path.join(path.dirname(out),'.i1-build-'));
  const files=[];let receiptWritten=false;
  try{
    for(const entry of p.plan){
      if(entry.path.startsWith('/')||entry.path.split(/[\\/]/).some(s=>s==='..'||s==='.'||!s))throw Error('i1_output_path');
      let bytes=entry.content!==undefined?Buffer.from(entry.content):git(p.repo,'cat-file','blob',entry.oid);
      if(entry.range)bytes=bytes.subarray(...entry.range);
      if(bytes.length!==entry.size)throw Error('i1_output_size:'+entry.path);
      const dst=path.join(temporary,entry.path);fs.mkdirSync(path.dirname(dst),{recursive:true});fs.writeFileSync(dst,bytes,{flag:'wx'});
      files.push({path:entry.path,bytes:bytes.length,sha256:hash(bytes),sourceOid:entry.oid??null});
    }
    for(const split of p.split){
      const actual=createHash('sha256');for(const [file]of split.parts)actual.update(fs.readFileSync(path.join(temporary,file)));
      const entry=p.plan.find(e=>e.of===split.path);
      if(actual.digest('hex')!==hash(git(p.repo,'cat-file','blob',entry.oid)))throw Error('i1_split_bytes:'+split.path);
    }
    // Refuse an output created while the plan was being checked.
    assertI1EvidenceOut(out);
    const result={ok:true,internalOnly:true,out,sha:p.sha,assetsSha:p.assetsSha,publicManifestSha256:p.publicManifestSha256,
      overlaySha256:p.overlaySha256,summary:summarize(p.plan),files,errors:[]};
    fs.writeFileSync(out+'.build.json',JSON.stringify(result,null,2),{flag:'wx'});receiptWritten=true;
    fs.renameSync(temporary,out);return result;
  }catch(error){fs.rmSync(temporary,{recursive:true,force:true});if(receiptWritten)fs.rmSync(out+'.build.json',{force:true});throw error;}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  try{
    const {values}=parseArgs({options:{out:{type:'string'},commit:{type:'string'},json:{type:'boolean'}},strict:true,allowPositionals:false});
    console.log(JSON.stringify(buildI1Internal({out:values.out,commit:values.commit}),null,2));
  }catch(error){
    console.log(JSON.stringify({ok:false,error:error.message,errors:error.plan?.errors??[],sha:error.plan?.sha??null,internalOnly:true},null,2));process.exitCode=1;
  }
}
