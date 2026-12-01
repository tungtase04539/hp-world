import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {offGraph,checkOffIsolation,OFF_GRAPH_ALLOWED_EDITS} from './i1_offgraph.mjs';

const args=process.argv.slice(2),option=(name,fallback)=>args.includes(name)?args[args.indexOf(name)+1]:fallback;
const root=path.resolve(option('--root',process.cwd())),base=option('--base');
if(!base)throw Error('--base is required');
const git=(...args)=>execFileSync('git',['-C',root,...args],{maxBuffer:16*1024*1024});
const changed=[...new Set([...git('diff','--name-only','-z',base).toString().split('\0'),...git('ls-files','--others','--exclude-standard','-z').toString().split('\0')].filter(Boolean))].sort();
const graph=offGraph(root),baseline=offGraph(root,{readFile:file=>git('show',base+':'+file).toString()});
const isolation=checkOffIsolation(graph,changed),hash=b=>createHash('sha256').update(b).digest('hex');
const changedBytes=graph.files.filter(file=>hash(fs.readFileSync(path.join(root,file)))!==hash(git('show',base+':'+file)));
const result={base,changed,allowed:OFF_GRAPH_ALLOWED_EDITS,files:graph.files,edges:graph.edges.length,
  gates:graph.gated,frozen:graph.frozen,unknown:graph.unknown,missing:graph.missing,isolation,
  sameDefaultGraph:JSON.stringify(graph.files)===JSON.stringify(baseline.files),changedDefaultBytes:changedBytes};
result.ok=isolation.ok&&result.sameDefaultGraph&&changedBytes.length===0&&!graph.unknown.length&&!graph.missing.length&&graph.gated.every(row=>row.ok);
const out=option('--out');if(out){fs.mkdirSync(path.dirname(out),{recursive:true});fs.writeFileSync(out,JSON.stringify(result,null,2)+'\n');}
console.log(JSON.stringify({ok:result.ok,files:graph.files.length,edges:graph.edges.length,changed:changed.length,intersection:graph.changedIntersection(changed),unknown:graph.unknown.length,changedDefaultBytes:changedBytes}));
process.exitCode=result.ok?0:1;
