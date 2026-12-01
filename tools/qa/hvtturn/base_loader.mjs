// Replay only the owned runtime seams from the immutable hotfix commit.
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const files=new Set(['js/hvt_turnaround.js','js/footprints.js','js/bridges.js','js/lm/cau_hoang_van_thu_turnaround.js','content/traffic/hvt_turnaround.json']);
const cache=new Map();
export async function load(url,context,next){const result=await next(url,context);if(url.startsWith('file:')){const rel=path.relative(root,fileURLToPath(url)).replaceAll('\\','/');if(files.has(rel)){if(!cache.has(rel))cache.set(rel,execFileSync('git',['show','32ef7417e4f04e4e05337fb98557b674cb937056:'+rel],{cwd:root,timeout:30000,maxBuffer:4<<20}));return {...result,source:cache.get(rel)};}}return result;}
