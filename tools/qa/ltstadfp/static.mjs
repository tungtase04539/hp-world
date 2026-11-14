// Adapted from the attached LTSTADbFUF static server; all assets are local Git blobs.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};
export async function staticServer(repo,out){
 const pin=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(path.join(repo,'js/assets.js'),'utf8'))?.[1];
 if(!pin)throw Error('current asset pin absent');
 function asset(rel){
  if(!/^(assets|assets_lite)\/[a-zA-Z0-9_./-]+\.(glb|png|webp|jpe?g|ogg|mp3|wasm|bin)$/.test(rel)||rel.includes('..'))return null;
  const file=path.join(out,'asset-cache',pin,rel);if(fs.existsSync(file))return file;
  const r=spawnSync('git',['show',pin+':'+rel],{cwd:repo,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},timeout:20000,maxBuffer:64*1024*1024});
  if(r.status!==0)return null;
  fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,r.stdout);
  fs.appendFileSync(path.join(out,'asset-cache.jsonl'),JSON.stringify({path:rel,pin,bytes:r.stdout.length,sha256:createHash('sha256').update(r.stdout).digest('hex')})+'\n');return file;
 }
 const server=http.createServer((req,res)=>{try{
  const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
  let file=path.resolve(repo,rel);if(!file.startsWith(repo+'/'))throw Error('outside');
  if(!fs.existsSync(file))file=asset(rel);if(!file||!fs.statSync(file).isFile())throw Error('missing');
  res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.setHeader('Cache-Control','no-store');
  const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
 }catch{fs.appendFileSync(path.join(out,'static-404.log'),new URL(req.url,'http://localhost').pathname+'\n');res.writeHead(404);res.end('Not found');}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {server,port:server.address().port,pin,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
