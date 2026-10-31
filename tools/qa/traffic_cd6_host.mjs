// CD6 immutable JS overlay, with the same pinned-asset fallback as CD5 QA.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {GLB_PART_BYTES} from '../../js/glbparts.js';
export async function serveActivities({port,root,revision=null,overlayJs=process.env.CD6_BROWSER_SOURCE}={}){
 root=path.resolve(root);
 const gitFile=name=>execFileSync('git',['show',`${revision}:${name}`],{cwd:root,maxBuffer:256*1048576,stdio:['ignore','pipe','pipe']});
 const local=name=>path.join(overlayJs&&name.startsWith('js/')?overlayJs:root,name);
 const source=name=>revision?gitFile(name):fs.readFileSync(local(name));
 const assetSha=source('js/assets.js').toString().match(/ASSETS_SHA = '([^']+)'/)[1];
 const audioSha=JSON.parse(source('content/audio/manifest.json')).storageSha;
 const cache=new Map(),mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.json':'application/json','.svg':'image/svg+xml','.woff2':'font/woff2','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp'};
 const servedFiles={};
 const server=http.createServer((req,res)=>{
  const name=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,name);
  if(!file.startsWith(root+path.sep)){res.writeHead(403).end();return;}
  try{
   let bytes;
   if(revision){try{if(!cache.has('source:'+name))cache.set('source:'+name,gitFile(name));bytes=cache.get('source:'+name);}catch{}}
   else if(fs.existsSync(local(name)))bytes=fs.readFileSync(local(name));
   if(!bytes&&/^(assets|assets_lite)\//.test(name)){
    const part=name.match(/^(.*\.glb)\.part(\d+)$/),original=part?part[1]:name;
    if(!cache.has(original))cache.set(original,execFileSync('git',['show',`${name.includes('/audio/')?audioSha:assetSha}:${original}`],{cwd:root,maxBuffer:256*1048576,stdio:['ignore','pipe','pipe']}));bytes=cache.get(original);
    if(part)bytes=bytes.subarray(Number(part[2])*GLB_PART_BYTES,(Number(part[2])+1)*GLB_PART_BYTES);
   }
   if(!bytes)throw Error('missing');
   if(name.startsWith('js/')&&name.endsWith('.js'))servedFiles[name]=createHash('sha256').update(bytes).digest('hex');
   res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store'}).end(bytes);
  }catch{res.writeHead(404).end();}
 });
 server.servedFiles=servedFiles;
 await new Promise(resolve=>server.listen(port,'127.0.0.1',resolve));return server;
}
