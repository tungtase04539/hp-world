import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planBuild,summarize} from '../build_pages.mjs';
import {parseAssetsSha,releaseGlbUrls,liteOf} from '../asset_urls.mjs';
import {createI1AssetManifest,writeI1AssetManifest,parseI1AssetManifestArgs} from './i1_asset_manifest.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const defaultOverlay=JSON.parse(fs.readFileSync(new URL('./i1_internal_manifest.json',import.meta.url),'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const BASE_REFUSALS_SHA256='5d1f3528a01db2d002afb631084657a720d46242a64dc5c9317ea41240ca2451';
const git=(repo,args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']});
const exists=file=>{try{fs.lstatSync(file);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}};

function validateOverlay(overlay){
  if(!overlay||overlay.version!==1||Object.keys(overlay).some(k=>!['version','include','required','baseRefusals'].includes(k))||
    !Array.isArray(overlay.include)||!Array.isArray(overlay.required))throw Error('i1_internal_overlay_invalid');
  for(const row of overlay.include){
    if(!row||typeof row.glob!=='string'||row.glob.includes('..')||row.glob.includes('\\')||
      !/^(?:content\/v2\/[^\s]+\.json|content\/gfx\/street_kit\.json|assets\/v2\/[^\s]+\.(?:svg|json)|assets\/v2\/[\w/.-]+\.png|css\/v2\/[^\s]+\.css|js\/[^\s]+\.mjs|lib\/[^\s]+\.wasm)$/.test(row.glob)||
      Object.keys(row).some(k=>!['glob','why','required'].includes(k)))throw Error('i1_internal_overlay_forbidden:'+row?.glob);
  }
  if(overlay.required.some(p=>typeof p!=='string'||p.includes('..')||!/^\w[\w/.-]*$/.test(p)))throw Error('i1_internal_overlay_required_invalid');
}

/** Exact messages, including line numbers and hit counts. No wildcard, prefix,
 * path-only exception, or newly computed baseline is used during planning. */
export function i1RefusalIdentity(message){
  if(typeof message!=='string')throw Error('i1_refusal_message_required');
  const file=message.match(/^(?:brand: )?([\w./-]+\.[\w]+)(?=[: ]|$)/)?.[1]??null;
  const kind=message.startsWith('ASSETS_SHA ')?'asset-pin':message.startsWith('brand: ')?'brand':
    message.includes('không có trong bản dựng')?'reference':message.includes('bare specifier')?'import':
    message.includes('còn chữ')?'provenance':message.includes('chữ MỚI')?'sign':'policy';
  return {class:kind,path:file,messageSha256:digest(message)};
}
export function makeI1BaseRefusals(errors,sourceHashes={}){
  const rows=errors.map(i1RefusalIdentity).sort((a,b)=>JSON.stringify(a).localeCompare(JSON.stringify(b),'en'));
  return {version:1,source:'public planBuild at dispatch; file-content anchors, no ancestry',sourceHashes,
    count:rows.length,sha256:digest(JSON.stringify(rows)),rows};
}
export function partitionI1Refusals(errors,baseline){
  if(!baseline)return {errors:[...errors],tolerated:[],sha256:digest('[]')};
  if(baseline.version!==1||!Array.isArray(baseline.rows)||baseline.count!==baseline.rows.length||
    baseline.sha256!==digest(JSON.stringify(baseline.rows)))throw Error('i1_base_refusals_hash_mismatch');
  const counts=new Map();
  for(const row of baseline.rows){
    if(Object.keys(row).sort().join()!=='class,messageSha256,path'||!/^[a-f0-9]{64}$/.test(row.messageSha256))throw Error('i1_base_refusals_invalid');
    const key=JSON.stringify(row);counts.set(key,(counts.get(key)??0)+1);
  }
  const blocked=[],tolerated=[];
  for(const message of errors){
    const row=i1RefusalIdentity(message),key=JSON.stringify(row),n=counts.get(key)??0;
    // Missing storage is resolved only by the independently verified fallback.
    if(n&&row.class!=='asset-pin'&&!message.startsWith('i1_')){counts.set(key,n-1);tolerated.push(row);}
    else blocked.push(message);
  }
  return {errors:blocked,tolerated,sha256:baseline.sha256};
}

function attachedAssets({repo,commit,manifestFile,manifestSha256,planned}){
  if(!manifestFile||!manifestSha256)return {errors:['i1_attached_asset_hash_manifest_required'],entries:[],receipt:null};
  const raw=fs.readFileSync(manifestFile);
  if(!/^[a-f0-9]{64}$/.test(manifestSha256)||digest(raw)!==manifestSha256)throw Error('i1_attached_asset_manifest_hash_mismatch');
  const data=JSON.parse(raw),pin=parseAssetsSha(git(repo,['show',commit+':js/assets.js']).toString());
  if(data.version!==1||data.assetsSha!==pin||!['lite','full'].includes(data.quality)||!Array.isArray(data.files))throw Error('i1_attached_asset_manifest_invalid');
  const expected=releaseGlbUrls(p=>git(repo,['show',commit+':'+p]).toString()).flatMap(p=>data.quality==='lite'?[liteOf(p)]:[p,liteOf(p)]);
  const rows=new Map(),entries=[],errors=[];
  for(const row of data.files){
    if(!/^(?:assets|assets_lite)\/[\w/.-]+\.glb$/.test(row.path)||row.path.split('/').includes('..')||rows.has(row.path)||
      !Number.isSafeInteger(row.bytes)||row.bytes<12||!/^[a-f0-9]{64}$/.test(row.sha256))throw Error('i1_attached_asset_row_invalid');
    rows.set(row.path,row);
  }
  for(const file of expected){
    const row=rows.get(file);if(!row){errors.push('i1_attached_asset_hash_missing:'+file);continue;}
    const source=path.join(repo,file);
    if(!exists(source)){errors.push('i1_attached_asset_missing:'+file);continue;}
    if(!fs.lstatSync(source).isFile()||!fs.realpathSync(source).startsWith(fs.realpathSync(repo)+path.sep))throw Error('i1_attached_asset_nonregular:'+file);
    const bytes=fs.readFileSync(source);
    if(bytes.length!==row.bytes||digest(bytes)!==row.sha256){errors.push('i1_attached_asset_hash_mismatch:'+file);continue;}
    if(bytes.readUInt32LE(0)!==0x46546c67||bytes.readUInt32LE(4)!==2||bytes.readUInt32LE(8)!==bytes.length){errors.push('i1_attached_glb_invalid:'+file);continue;}
    if(bytes.length>planned.rules.limits.maxFileBytes){errors.push('i1_attached_asset_oversize:'+file);continue;}
    entries.push({path:file,size:bytes.length,kind:'glb',attachedSource:source,sha256:row.sha256});
  }
  return {errors,entries,receipt:{mode:'attached-hashes',pinnedObjectUnavailable:true,assetsSha:pin,quality:data.quality,
    manifestSha256,verifiedFiles:entries.length,note:'Explicit attachment fallback; no pinned Git-object identity claimed.'}};
}

/** Uses the unchanged release planner and its provenance/deny/brand/QA-strip
 * checks. The private site is an overlay value, never a public manifest edit. */
export function planI1InternalBuild({repo=root,commit='HEAD',date=new Date(),overlay=defaultOverlay,assetHashes,assetHashesSha256}={}){
  if(overlay===defaultOverlay&&overlay.baseRefusals?.sha256!==BASE_REFUSALS_SHA256)throw Error('i1_dispatch_refusals_pin_mismatch');
  validateOverlay(overlay);repo=path.resolve(repo);
  const publicManifest=JSON.parse(git(repo,['show',commit+':tools/pages_manifest.json']).toString());
  const manifest={...publicManifest,include:[...publicManifest.include,...overlay.include],
    sites:[...(publicManifest.sites??[]),{project:'i1-internal-local',publicSolo:false,defaultServer:''}]};
  const planned=planBuild({repo,commit,date,manifest,targetProject:'i1-internal-local'});
  const rawErrors=[...planned.errors];
  let assetFallback=null;
  if(rawErrors.some(e=>e.startsWith('ASSETS_SHA '))){
    const fallback=attachedAssets({repo,commit,manifestFile:assetHashes,manifestSha256:assetHashesSha256,planned});
    assetFallback=fallback.receipt;
    if(!fallback.errors.length){
      planned.plan.push(...fallback.entries);planned.errors=planned.errors.filter(e=>!e.startsWith('ASSETS_SHA '));
    }else planned.errors.push(...fallback.errors);
  }
  const refusals=partitionI1Refusals(planned.errors,overlay.baseRefusals);
  planned.errors=refusals.errors;
  const selected=new Set(planned.plan.map(e=>e.path));
  for(const file of overlay.required)if(!selected.has(file))planned.errors.push('i1_internal_required_missing:'+file);
  return {...planned,internalOnly:true,rawErrors,assetFallback,
    tolerated_base_refusals:{count:refusals.tolerated.length,sha256:refusals.sha256},
    overlaySha256:digest(JSON.stringify(overlay)),publicManifestSha256:digest(JSON.stringify(publicManifest))};
}

const inside=(dir,file)=>{const rel=path.relative(dir,file);return rel===''||(!rel.startsWith('..')&&!path.isAbsolute(rel));};
const SITE_OUT=/(?:^|[\\/])(?:dist|public|docs|_site)(?:[\\/]|$)/;
/** Any absolute, fresh directory that is outside the source repos and not a
 * site output folder (box: /work/evidence/..., Windows host: any scratch dir).
 * Symlinked ancestors are resolved before the repo/site checks. */
export function assertI1EvidenceOut(out,{repos=[]}={}){
  if(typeof out!=='string'||!out)throw Error('i1_explicit_output_required');
  if(!path.isAbsolute(out))throw Error('i1_absolute_evidence_output_required');
  const resolved=path.resolve(out);
  if(resolved===path.parse(resolved).root)throw Error('i1_output_must_be_a_subdirectory');
  let p=path.dirname(resolved);
  while(!fs.existsSync(p))p=path.dirname(p);
  const real=path.join(fs.realpathSync(p),path.relative(p,path.dirname(resolved)),path.basename(resolved));
  for(const candidate of [resolved,real]){
    if(SITE_OUT.test(candidate))throw Error('i1_output_must_not_be_site_output');
    for(const repo of [root,...repos])for(const r of new Set([path.resolve(repo),exists(repo)?fs.realpathSync(repo):path.resolve(repo)]))
      if(inside(r,candidate))throw Error('i1_output_must_be_outside_repo');
  }
  if(exists(resolved)||exists(resolved+'.build.json'))throw Error('i1_output_must_be_fresh');
  return resolved;
}

export function buildI1Internal(options={}){
  const out=assertI1EvidenceOut(options.out,{repos:options.repo?[options.repo]:[]}),planned=planI1InternalBuild(options);
  if(planned.errors.length){const error=Error('i1_internal_build_refused');error.errors=planned.errors;error.plan=planned;throw error;}
  const hashes=[],tmp=out+'.tmp-'+process.pid;let receiptWritten=false;
  if(fs.existsSync(tmp))throw Error('i1_temporary_output_must_be_fresh');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.mkdirSync(tmp);
  try{
    for(const entry of planned.plan){
      if(path.isAbsolute(entry.path)||entry.path.split('/').includes('..'))throw Error('i1_plan_path_invalid');
      let bytes=entry.content!=null?Buffer.from(entry.content):entry.attachedSource?fs.readFileSync(entry.attachedSource):git(planned.repo,['cat-file','blob',entry.oid]);
      if(entry.range)bytes=bytes.subarray(...entry.range);
      if(bytes.length!==entry.size)throw Error('i1_plan_size_mismatch:'+entry.path);
      if(entry.attachedSource&&digest(bytes)!==entry.sha256)throw Error('i1_attached_asset_hash_mismatch:'+entry.path);
      const file=path.join(tmp,entry.path);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,bytes);
      hashes.push({path:entry.path,bytes:bytes.length,sha256:digest(bytes),sourceOid:entry.oid??null});
    }
    // The public planner owns GLB splitting; independently verify the emitted
    // ranges against the original blob before exposing the private tree.
    for(const split of planned.split){
      const original=planned.plan.find(e=>e.of===split.path),h=createHash('sha256');
      for(const [file]of split.parts)h.update(fs.readFileSync(path.join(tmp,file)));
      if(h.digest('hex')!==digest(git(planned.repo,['cat-file','blob',original.oid])))throw Error('i1_split_hash_mismatch:'+split.path);
    }
    const receipt={internalOnly:true,sha:planned.sha,assetsSha:planned.assetsSha,overlaySha256:planned.overlaySha256,
      publicManifestSha256:planned.publicManifestSha256,tolerated_base_refusals:planned.tolerated_base_refusals,
      assetFallback:planned.assetFallback,summary:summarize(planned.plan),files:hashes};
    assertI1EvidenceOut(out,{repos:[planned.repo]});
    fs.writeFileSync(out+'.build.json',JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});receiptWritten=true;
    fs.renameSync(tmp,out);
    return {...planned,out,receipt,summary:receipt.summary};
  }catch(error){fs.rmSync(tmp,{recursive:true,force:true});if(receiptWritten)fs.rmSync(out+'.build.json',{force:true});throw error;}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  if(process.argv.slice(2).some(arg=>arg==='--manifest-only'||arg.startsWith('--manifest-only='))){
    try{
      const options=parseI1AssetManifestArgs(process.argv.slice(2),{repo:root});
      const {repo,assetRoot}=options,assertOut=out=>assertI1EvidenceOut(out,{repos:[repo,assetRoot]});
      const out=assertOut(options.out),result=createI1AssetManifest(options);
      if(!result.ok){const error=Error(result.inventory.errors[0]??'i1_manifest_refused');error.inventory=result.inventory;throw error;}
      const summary=writeI1AssetManifest(result,{out,assertOut});
      console.log(JSON.stringify(summary,null,options.json?0:2));
    }catch(error){console.log(JSON.stringify({manifestOnly:true,pass:false,error:error.message,inventory:error.inventory??null}));process.exitCode=1;}
  }else{
  const args=process.argv.slice(2),get=k=>{const i=args.indexOf('--'+k);return i<0?undefined:args[i+1];};
  try{
    const result=buildI1Internal({out:get('out'),commit:get('commit')??'HEAD',assetHashes:get('asset-hashes'),assetHashesSha256:get('asset-hashes-sha256')});
    console.log(JSON.stringify(result.receipt,null,args.includes('--json')?0:2));
  }catch(error){console.log(JSON.stringify({internalOnly:true,pass:false,error:error.message,errors:error.errors??[],
    tolerated_base_refusals:error.plan?.tolerated_base_refusals??null,assetFallback:error.plan?.assetFallback??null},null,2));process.exitCode=1;}
  }
}
