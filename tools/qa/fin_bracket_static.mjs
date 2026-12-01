// Private QA static host. Node binding is exclusive on Windows, avoiding the
// duplicate-bind behaviour of python http.server. Never part of Pages/server.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import os from 'node:os';
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {pipeline} from 'node:stream/promises';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const sha=/export const ASSETS_SHA = '([a-f0-9]{40})'/.exec(fs.readFileSync(path.join(root,'js/assets.js'),'utf8'))[1];
const scratch=fs.mkdtempSync(path.join(os.tmpdir(),'hp-hoi-assets-')),pending=new Map(),sources=[];
const manifest='C:/Users/Admin/hp-world-work/phaseD/qa/fin-bracket'+(['relay','diag'].includes(process.env.FIN_BRACKET_MODE)?'/'+process.env.FIN_BRACKET_MODE:'')+'/asset-source.json';
const record=(cleaned=false)=>fs.writeFileSync(manifest,JSON.stringify({sha,scratch,cleaned,method:'Missing GLB files read byte-for-byte from pinned local Git objects; no CDN or product changes.',files:sources},null,2));record();
async function assetFile(name,file){
 try{await fs.promises.access(file);return file;}catch{}
 const relative=name.slice(1);
 if(!/^(assets|assets_lite)\/[\w./-]+\.(glb|png|jpe?g|webp|ogg|mp3|bin|gz)$/.test(relative))return file;
 if(!pending.has(relative))pending.set(relative,(async()=>{
  const object=spawnSync('git',['rev-parse','--verify',`${sha}:${relative}`],{cwd:root,encoding:'utf8',windowsHide:true});
  if(object.status!==0)throw Error('Asset is absent from pinned tree');
  const cache=path.join(scratch,relative);await fs.promises.mkdir(path.dirname(cache),{recursive:true});
  const child=spawn('git',['cat-file','blob',object.stdout.trim()],{cwd:root,windowsHide:true,stdio:['ignore','pipe','ignore']});
  const done=new Promise((resolve,reject)=>{child.once('error',reject);child.once('exit',code=>code===0?resolve():reject(Error('Pinned asset extraction failed')));});
  await Promise.all([pipeline(child.stdout,fs.createWriteStream(cache)),done]);
  sources.push({name:relative,blob:object.stdout.trim(),bytes:(await fs.promises.stat(cache)).size});record();return cache;
 })());
 return pending.get(relative);
}
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.mjs':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.json':'application/json','.svg':'image/svg+xml','.webp':'image/webp','.png':'image/png','.jpg':'image/jpeg','.woff2':'font/woff2','.wasm':'application/wasm','.webmanifest':'application/manifest+json'};
const server=http.createServer(async(req,res)=>{
 res.on('error',()=>{});
 try{
  if(req.method==='POST'&&req.url==='/__hoi_qa_close'){res.end('closing');close();setTimeout(()=>server.closeAllConnections(),100).unref();return;}
  if(!['GET','HEAD'].includes(req.method)){res.writeHead(405);return res.end();}
  const name=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);let file=path.resolve(root,'.'+(name==='/'?'/index.html':name));
  if(!file.toLowerCase().startsWith(root.toLowerCase()+path.sep)||name.split(/[\\/]/).some(p=>p.startsWith('.'))||name.startsWith('/server/')){res.writeHead(403);return res.end();}
  file=await assetFile(name,file);const stat=await fs.promises.stat(file);if(!stat.isFile()){res.writeHead(404);return res.end();}
  const range=/^bytes=(\d+)-(\d*)$/.exec(req.headers.range||'');let start=0,end=stat.size-1;
  if(range){start=Number(range[1]);end=range[2]?Math.min(Number(range[2]),end):end;if(start>end){res.writeHead(416);return res.end();}}
  res.writeHead(range?206:200,{'content-type':mime[path.extname(file)]||'application/octet-stream','content-length':end-start+1,'cache-control':'no-store','accept-ranges':'bytes',...(range?{'content-range':`bytes ${start}-${end}/${stat.size}`}:{})});
  if(req.method==='HEAD')return res.end();fs.createReadStream(file,{start,end}).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent)res.writeHead(404);res.end();}
});
const port=Number(process.env.LD_CLOCK_PORT||9730);
server.listen({port,host:'127.0.0.1',exclusive:true},()=>console.log(`QA exclusive static ready ${port}`));
function clean(){assert.equal(path.dirname(scratch),os.tmpdir());assert.ok(path.basename(scratch).startsWith('hp-hoi-assets-'));fs.rmSync(scratch,{recursive:true,force:true});record(true);}
const close=()=>server.close(()=>process.exit());process.on('SIGTERM',close);process.on('SIGINT',close);process.on('exit',clean);
