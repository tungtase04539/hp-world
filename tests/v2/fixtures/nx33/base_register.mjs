import {registerHooks} from 'node:module';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const repo=new URL('../../../../',import.meta.url),base='d3dba111c0e439c9604e94d81b1c25e3db48df93';
const paths=new Map(['js/dot3q.js','js/ui/photo4.js','js/jobs4/service/photo_host.js'].map(file=>[new URL(file,repo).href,file]));
// Evaluate complete pinned modules at their original URLs, preserving imports
// and private state. All other tracked inputs are unchanged in this worktree.
registerHooks({load(url,context,next){
  const result=next(url,context),file=paths.get(url);
  return file?{...result,source:execFileSync('git',['show',`${base}:${file}`],{
    cwd:fileURLToPath(repo),encoding:'utf8',timeout:10000,maxBuffer:1<<20,stdio:['ignore','pipe','pipe']})}:result;
}});
