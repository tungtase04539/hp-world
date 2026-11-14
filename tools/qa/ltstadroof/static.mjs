import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const options=Object.fromEntries(process.argv.slice(2).reduce((a,v,i,s)=>i%2?a:(a.push([v.replace(/^--/,''),s[i+1]]),a),[]));
export const root=path.resolve(options.repo||'.');
export const out=path.resolve(options.out||'.');
const assetSha=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(root+'/js/assets.js','utf8'))[1];
function cachedAsset(rel){
 if(!/^(assets|assets_lite)\/[a-zA-Z0-9_./-]+\.(glb|png|webp|jpe?g|ogg|mp3|wasm|bin)$/.test(rel)||rel.includes('..'))return null;
 const file=path.join(out,'asset-cache',rel);if(fs.existsSync(file))return file;
 // Read the already-present pinned Git blob; lazy fetching is disabled.
 const result=spawnSync('git',['show',assetSha+':'+rel],{cwd:root,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},timeout:20000,maxBuffer:64*1024*1024});
 if(result.status!==0)return null;
 fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,result.stdout);
 fs.appendFileSync(out+'/asset-cache.jsonl',JSON.stringify({path:rel,assetSha,bytes:result.stdout.length,sha256:createHash('sha256').update(result.stdout).digest('hex')})+'\n');
 return file;
}
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};
export async function staticServer(serveRoot=root){
 const server=http.createServer((req,res)=>{
  try{
   const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
   let file=path.resolve(serveRoot,rel);
   if(!file.startsWith(serveRoot+'/'))throw Error('outside');
   if(!fs.existsSync(file))file=cachedAsset(rel);
   if(!file||!fs.statSync(file).isFile())throw Error('missing');
   res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
   const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
  }catch{fs.appendFileSync(out+'/static-404.log',new URL(req.url,'http://localhost').pathname+'\n');res.writeHead(404);res.end('Not found');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {server,port:server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
