// CAMKEYS1: compare existing failures with immutable dispatch source, without
// changing the shared worktree or copying any host configuration.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {register,syncBuiltinESMExports} from 'node:module';
const root=fileURLToPath(new URL('../../../',import.meta.url)),base='64498e7c743af6537978c7196cd4a4b5567064bb';
const files=execFileSync('git',['diff','--name-only',base,'--','js','tests','tools/qa/staircam/provenance.json'],{cwd:root,encoding:'utf8',timeout:30000}).trim().split('\n').filter(Boolean);
const entries=[];
for(const file of files){
  try{entries.push([path.resolve(root,file),execFileSync('git',['show',base+':'+file],{cwd:root,timeout:30000,stdio:['ignore','pipe','ignore']})]);}catch{/* New regressions intentionally have no baseline version. */}
}
const sources=new Map(entries),read=fs.readFileSync;
fs.readFileSync=function(file,options){
  const name=file instanceof URL?fileURLToPath(file):typeof file==='string'?path.resolve(file):null;
  const source=sources.get(name);if(!source)return read.apply(this,arguments);
  const encoding=typeof options==='string'?options:options?.encoding;
  return encoding?source.toString(encoding):Buffer.from(source);
};
syncBuiltinESMExports();
register('./base_snapshot_loader.mjs',import.meta.url,{data:entries.map(([file,source])=>[pathToFileURL(file).href,source.toString('utf8')])});
