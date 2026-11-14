// Adapted from the supplied LTSTADbFUF static server; local files only.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
export async function staticServer(root, out, assetRoot = root) {
  const assetSha=/export const ASSETS_SHA = '([a-f0-9]+)'/.exec(fs.readFileSync(path.join(root,'js/assets.js'),'utf8'))?.[1];
  const blobs=new Map();
  function localBlob(rel){
    if(!assetSha||! /^(assets|assets_lite)\/[a-zA-Z0-9_./-]+\.(glb|png|webp|jpe?g|ogg|mp3|wasm|bin|gz)$/.test(rel)||rel.includes('..'))return null;
    if(blobs.has(rel))return blobs.get(rel);
    // Serve the already-present pinned Git object in memory. No network,
    // installation, filesystem asset extraction or fallback asset substitution.
    const r=spawnSync('git',['show',assetSha+':'+rel],{cwd:root,env:{...process.env,GIT_NO_LAZY_FETCH:'1'},timeout:20000,maxBuffer:128*1024*1024});
    const b=r.status===0?r.stdout:null;blobs.set(rel,b);
    if(b)fs.appendFileSync(out+'/asset-blobs.jsonl',JSON.stringify({path:rel,assetSha,bytes:b.length,sha256:createHash('sha256').update(b).digest('hex')})+'\n');
    return b;
  }
  const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg','.gz':'application/gzip'};
  const server=http.createServer((req,res)=>{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
    try {
      let file=path.resolve(root,rel);
      if(!file.startsWith(root+'/')) throw Error('outside');
      if (!fs.existsSync(file) && /^(assets|assets_lite)\//.test(rel)) file=path.resolve(assetRoot,rel);
      if(!file.startsWith(root+'/')&&!file.startsWith(assetRoot+'/'))throw Error('outside asset root');
      if(!fs.existsSync(file)){
        const b=localBlob(rel);if(!b)throw Error('missing');
        res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(b);return;
      }
      if(!fs.statSync(file).isFile())throw Error('missing');
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      if(rel==='js/ui/stand_seat.js'&&process.env.LIFECYCLE==='1'){
        const source=fs.readFileSync(file,'utf8').replace('export function init(ctx) {','function __fpOriginalInit(ctx) {');
        res.end(source+'\nexport function init(ctx) { const dispose=__fpOriginalInit(ctx); window.__fpSeatLifecycle={ctx,dispose,init:__fpOriginalInit}; return dispose; }\n');return;
      }
      if(rel==='js/main.js'&&process.env.MEASURE==='1'){
        let source=fs.readFileSync(file,'utf8');
        const begin='function updateCamera(dt) {',end="gamehooks.emit('camera', camera, pState.mounted, dt);";
        if(!source.includes(begin)||!source.includes(end))throw Error('camera timing anchors changed');
        source=source.replace(begin,begin+'\n  const __fpCameraStart = window.__fpClock?.now();').replace(end,end+'\n  if (window.__fpClock) window.__fpCameraMs = window.__fpClock.now() - __fpCameraStart;');
        source=source.replace('function animate(ts) {','function animate(ts) {\n  const __fpFrameStart = window.__fpClock?.now();');
        const frameEnd='if (!_firstFrameAt) { _firstFrameAt = performance.now(); _T.firstRenderMs = Math.round(_firstFrameAt - _f0); }';
        if(!source.includes(frameEnd))throw Error('frame timing anchor changed');
        source=source.replace(frameEnd,frameEnd+'\n  if (window.__fpClock) window.__fpFrameMs = window.__fpClock.now() - __fpFrameStart;');
        res.end(source);return;
      }
      const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    } catch {fs.appendFileSync(out+'/static-404.log',rel+'\n');res.writeHead(404);res.end('Not found');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
