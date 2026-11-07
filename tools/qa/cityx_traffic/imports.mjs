import fs from 'node:fs';
import path from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const esbuild=require('esbuild');
export function importGraph(root){
 const visited=new Set(),edges=[],computed=[],workers=[];
 function walk(file){if(visited.has(file))return;visited.add(file);const source=fs.readFileSync(path.join(root,file),'utf8');
  const meta=esbuild.buildSync({stdin:{contents:source,sourcefile:file},write:false,metafile:true,format:'esm',platform:'browser',logLevel:'silent'}).metafile;
  for(const output of Object.values(meta.outputs))for(const e of output.imports){
   if(e.kind!=='import-statement')continue;edges.push([file,e.path,e.kind]);
   const resolved=e.path.startsWith('.')?path.posix.normalize(path.posix.join(path.posix.dirname(file),e.path)):null;
   if(resolved&&fs.existsSync(path.join(root,resolved)))walk(resolved);
  }
  const transformed=esbuild.transformSync(source,{format:'esm',loader:'js',legalComments:'none'}).code;
  for(const m of transformed.matchAll(/import\(([^\n]+?)\)/g))computed.push([file,m[1]]);
  for(const m of transformed.matchAll(/new\s+(?:SharedWorker|Worker)\(([^\n]+)/g))workers.push([file,m[1]]);
 }
 walk('js/main.js');return {files:[...visited].sort(),edges:edges.sort(),computed:computed.sort(),workers:workers.sort()};
}
