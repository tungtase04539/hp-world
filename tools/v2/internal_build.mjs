import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {planBuild,summarize} from '../build_pages.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const defaultOverlay=JSON.parse(fs.readFileSync(new URL('./i1_internal_manifest.json',import.meta.url),'utf8'));
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const git=(repo,args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:256*1024*1024,stdio:['ignore','pipe','pipe']});
const exists=file=>{try{fs.lstatSync(file);return true;}catch(error){if(error.code==='ENOENT')return false;throw error;}};

function validateOverlay(overlay){
  if(!overlay||overlay.version!==1||Object.keys(overlay).some(k=>!['version','include','required'].includes(k))||
    !Array.isArray(overlay.include)||!Array.isArray(overlay.required))throw Error('i1_internal_overlay_invalid');
  for(const row of overlay.include){
    if(!row||typeof row.glob!=='string'||row.glob.includes('..')||row.glob.includes('\\')||
      !/^(?:content\/v2\/[^\s]+\.json|content\/gfx\/street_kit\.json|assets\/v2\/[^\s]+\.(?:svg|json)|assets\/v2\/[\w/.-]+\.png|css\/v2\/[^\s]+\.css|js\/[^\s]+\.mjs|lib\/[^\s]+\.wasm)$/.test(row.glob)||
      Object.keys(row).some(k=>!['glob','why','required'].includes(k)))throw Error('i1_internal_overlay_forbidden:'+row?.glob);
  }
  if(overlay.required.some(p=>typeof p!=='string'||p.includes('..')||!/^\w[\w/.-]*$/.test(p)))throw Error('i1_internal_overlay_required_invalid');
}

/** Uses the unchanged release planner and its provenance/deny/brand/QA-strip
 * checks. The private site is an overlay value, never a public manifest edit. */
export function planI1InternalBuild({repo=root,commit='HEAD',date=new Date(),overlay=defaultOverlay}={}){
  validateOverlay(overlay);repo=path.resolve(repo);
  const publicManifest=JSON.parse(git(repo,['show',commit+':tools/pages_manifest.json']).toString());
  const manifest={...publicManifest,include:[...publicManifest.include,...overlay.include],
    sites:[...(publicManifest.sites??[]),{project:'i1-internal-local',publicSolo:false,defaultServer:''}]};
  const planned=planBuild({repo,commit,date,manifest,targetProject:'i1-internal-local'});
  const selected=new Set(planned.plan.map(e=>e.path));
  for(const file of overlay.required)if(!selected.has(file))planned.errors.push('i1_internal_required_missing:'+file);
  return {...planned,internalOnly:true,overlaySha256:digest(JSON.stringify(overlay)),publicManifestSha256:digest(JSON.stringify(publicManifest))};
}

export function assertI1EvidenceOut(out){
  if(typeof out!=='string'||!out)throw Error('i1_explicit_output_required');
  if(!path.isAbsolute(out))throw Error('i1_absolute_evidence_output_required');
  const resolved=path.resolve(out),evidence='/work/evidence';
  if(!resolved.startsWith(evidence+path.sep)||resolved===evidence)throw Error('i1_output_must_be_under_evidence');
  let p=path.dirname(resolved);
  while(!fs.existsSync(p))p=path.dirname(p);
  if(!fs.realpathSync(p).startsWith(evidence+path.sep)&&fs.realpathSync(p)!==evidence)throw Error('i1_output_evidence_symlink_escape');
  if(exists(resolved)||exists(resolved+'.build.json'))throw Error('i1_output_must_be_fresh');
  return resolved;
}

export function buildI1Internal(options={}){
  const out=assertI1EvidenceOut(options.out),planned=planI1InternalBuild(options);
  if(planned.errors.length){const error=Error('i1_internal_build_refused');error.errors=planned.errors;error.plan=planned;throw error;}
  const hashes=[],tmp=out+'.tmp-'+process.pid;let receiptWritten=false;
  if(fs.existsSync(tmp))throw Error('i1_temporary_output_must_be_fresh');
  fs.mkdirSync(path.dirname(out),{recursive:true});fs.mkdirSync(tmp);
  try{
    for(const entry of planned.plan){
      if(path.isAbsolute(entry.path)||entry.path.split('/').includes('..'))throw Error('i1_plan_path_invalid');
      let bytes=entry.content!=null?Buffer.from(entry.content):git(planned.repo,['cat-file','blob',entry.oid]);
      if(entry.range)bytes=bytes.subarray(...entry.range);
      if(bytes.length!==entry.size)throw Error('i1_plan_size_mismatch:'+entry.path);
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
      publicManifestSha256:planned.publicManifestSha256,summary:summarize(planned.plan),files:hashes};
    assertI1EvidenceOut(out);
    fs.writeFileSync(out+'.build.json',JSON.stringify(receipt,null,2)+'\n',{flag:'wx',mode:0o600});receiptWritten=true;
    fs.renameSync(tmp,out);
    return {...planned,out,receipt,summary:receipt.summary};
  }catch(error){fs.rmSync(tmp,{recursive:true,force:true});if(receiptWritten)fs.rmSync(out+'.build.json',{force:true});throw error;}
}

if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=k=>{const i=args.indexOf('--'+k);return i<0?undefined:args[i+1];};
  try{
    const result=buildI1Internal({out:get('out'),commit:get('commit')??'HEAD'});
    console.log(JSON.stringify(result.receipt,null,args.includes('--json')?0:2));
  }catch(error){console.log(JSON.stringify({internalOnly:true,pass:false,error:error.message,errors:error.errors??[]},null,2));process.exitCode=1;}
}
