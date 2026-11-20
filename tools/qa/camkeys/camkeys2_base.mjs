// CAMKEYS2 negative control: immutable runtime only; keep the new assertions.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {register,syncBuiltinESMExports} from 'node:module';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const base='6b22fe9dba8e2d3771ddfea13ca3a5809c5bc233';
const files=process.env.CAMKEYS2_BASE_ALL==='1'?execFileSync('git',['diff','--name-only',base,'--','js','tests','tools'],{cwd:root,encoding:'utf8',timeout:30000}).trim().split('\n').filter(Boolean):['js/main.js','js/cam_stairs.js'];
const entries=[];
for(const file of files){try{entries.push([path.resolve(root,file),execFileSync('git',['show',base+':'+file],{cwd:root,encoding:'utf8',timeout:30000,stdio:['ignore','pipe','ignore']})]);}catch{/* New regression files keep their candidate assertions. */}}
const sources=new Map(entries),read=fs.readFileSync;
fs.readFileSync=function(file,options){
  const name=file instanceof URL?fileURLToPath(file):typeof file==='string'?path.resolve(file):null;
  if(!sources.has(name))return read.apply(this,arguments);
  const source=sources.get(name),encoding=typeof options==='string'?options:options?.encoding;
  return encoding?Buffer.from(source).toString(encoding):Buffer.from(source);
};
syncBuiltinESMExports();
register('./base_snapshot_loader.mjs',import.meta.url,{data:entries.map(([file,source])=>[pathToFileURL(file).href,source])});
