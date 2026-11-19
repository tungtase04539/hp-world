// NQCOLLIDE7: link a packaged receipt to both committed sources and served bytes.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {compileRules,qaOnlySource,siteNetworkSource,siteEntrySource,releaseText} from '../../build_pages.mjs';
import {MERGE_RUNTIME_FILES} from './collision_manifest.mjs';

export function packagedManifest(root,dist,sourceSha) {
  const version=JSON.parse(fs.readFileSync(path.join(dist,'version.json'),'utf8'));
  if(!/^[a-f0-9]{40}$/.test(version.sha))throw Error('invalid packaged commit');
  const read=f=>execFileSync('git',['show',version.sha+':'+f],{cwd:root,encoding:'utf8',timeout:30000,maxBuffer:16<<20});
  const manifest=JSON.parse(read('tools/pages_manifest.json')),rules=compileRules(manifest),site=manifest.sites.find(s=>s.project==='phocang');
  const hash=v=>createHash('sha256').update(v).digest('hex'),files=[];
  for(const file of MERGE_RUNTIME_FILES){
    const raw=read(file),served=fs.readFileSync(path.join(dist,file),'utf8');
    const expected=releaseText(file,siteEntrySource(file,siteNetworkSource(file,qaOnlySource(file,raw,rules),site),{entryV2:true})).out;
    const sourceHash=hash(raw),servedHash=hash(served),pass=served===expected&&(!sourceSha[file]||sourceSha[file]===sourceHash);
    files.push({file,sourceHash,servedHash,pass});
  }
  return {sha:version.sha,dist:path.resolve(dist),files,pass:files.every(f=>f.pass)};
}
