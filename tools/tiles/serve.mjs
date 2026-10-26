// Local-only mount for the uncommitted EXP-DATA output. Does not launch a browser.
import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
const run=promisify(execFile);
const codeRoot=fileURLToPath(new URL('../../',import.meta.url));
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.json':'application/json','.css':'text/css','.bin':'application/octet-stream','.gz':'application/octet-stream','.png':'image/png','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.glb':'model/gltf-binary','.txt':'text/plain; charset=utf-8','.wasm':'application/wasm','.jpg':'image/jpeg','.woff2':'font/woff2','.mp3':'audio/mpeg','.ogg':'audio/ogg'};
export function createTileServer(dataRoot,{assetSHA=null}={}){
 if(assetSHA&&!/^[a-f0-9]{40}$/.test(assetSHA))throw Error('Invalid asset SHA');
 return http.createServer(async(req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);res.end();return;}
   const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
   const external=/^\/(assets_tiles\/-?\d+_-?\d+\.bin|tiles\/(index\.json|manifest\.json|LICENSE\.txt))$/.test(pathname);
   const root=external?path.resolve(dataRoot):path.resolve(codeRoot);
   const relative=pathname.endsWith('/')?pathname+'index.html':pathname;
   if(relative.split('/').some(p=>p.startsWith('.')||['node_modules','audit','server','tools'].includes(p)))throw Error('Not public');
   const file=path.resolve(root,'.'+relative),extension=path.extname(file);
   if(!file.startsWith(root+path.sep)||!mime[extension])throw Error('Not public');
   let bytes;
   // Optional local QA mount from the immutable pinned Git tree; never changes
   // the working tree, fetches remote content, or serves arbitrary Git paths.
   if(assetSHA&&/^\/(assets|assets_lite)\/[a-zA-Z0-9_/-]+\.glb$/.test(pathname)){
    bytes=(await run('git',['show',`${assetSHA}:${pathname.slice(1)}`],{cwd:codeRoot,encoding:'buffer',maxBuffer:200*1048576})).stdout;
   }else{
    try{bytes=await fs.readFile(file);}
    catch(error){
     if(!assetSHA||!/^\/(assets|assets_lite)\/[a-zA-Z0-9_./-]+\.(png|jpg|webp|avif|bin\.gz)$/.test(pathname))throw error;
     bytes=(await run('git',['show',`${assetSHA}:${pathname.slice(1)}`],{cwd:codeRoot,encoding:'buffer',maxBuffer:200*1048576})).stdout;
    }
   }
   res.writeHead(200,{'Content-Type':mime[extension],'Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(req.method==='HEAD'?undefined:bytes);
  }catch{console.warn('EXP local 404',req.url);res.writeHead(404);res.end('Not found');}
 });
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href){
 if(!process.argv[2])throw Error('Usage: node tools/tiles/serve.mjs EXTERNAL_DATA_ROOT [PORT=10420]');
 const server=createTileServer(process.argv[2],{assetSHA:process.argv[4]||null});server.listen(Number(process.argv[3]||10420),'127.0.0.1',()=>console.log(`Local EXP data mounted at http://127.0.0.1:${server.address().port}/?tiles=1 (no browser launched)`));
}
