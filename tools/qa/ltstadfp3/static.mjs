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
      // Identical read-only inventory observer for both BASE and HEAD roots.
      if(['tools/qa/ltstadfp3/inventory.mjs','tools/qa/ltstadfp3/ui.mjs','tools/qa/ltstadfp3/readback.mjs'].includes(rel)){
        res.setHeader('Content-Type','text/javascript');res.end(fs.readFileSync(new URL('./'+path.basename(rel),import.meta.url)));return;
      }
      if (!fs.existsSync(file) && /^(assets|assets_lite)\//.test(rel)) file=path.resolve(assetRoot,rel);
      if(!file.startsWith(root+'/')&&!file.startsWith(assetRoot+'/'))throw Error('outside asset root');
      if(!fs.existsSync(file)){
        const b=localBlob(rel);if(!b)throw Error('missing');
        res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');res.end(b);return;
      }
      if(!fs.statSync(file).isFile())throw Error('missing');
      res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
      if(rel==='js/ui/stand_seat.js'){
        const source=fs.readFileSync(file,'utf8').replace('export function init(ctx) {','function __fpOriginalInit(ctx) {');
        res.end(source+'\nexport function init(ctx) { const dispose=__fpOriginalInit(ctx); window.__fpSeatLifecycle={ctx,dispose,init:__fpOriginalInit}; return dispose; }\n');return;
      }
      if(rel==='js/main.js'){
        // Read-only diagnostics of otherwise private chase state. No changed
        // loop order, input, camera answer, pose, clock or QA runtime branch.
        const source=fs.readFileSync(file,'utf8');
        res.end(source+'\nwindow.__ltstadfp3ReadInternal = () => ({tgt:_tgt.toArray(),tgtS:_tgtS.toArray(),des:_des.toArray(),pinch:_pinch0,ptrs:[..._ptrs],poseActive:_poseActive,poseOwnY:_poseOwnY});\n');return;
      }
      if(rel==='js/gamehooks.js'){
        res.end(fs.readFileSync(file,'utf8')+'\nwindow.__ltstadfp3ReadHooks = () => ({hooks:[...hooks].map(([name,set])=>[name,set.size]).sort(),interactions:providers.length,poses:posePrio.length});\n');return;
      }
      if(rel==='js/npc4.js'){
        // Observe pending resident sources as well as completed GL uploads.
        // This getter does not start, suppress or replace an asset request.
        const source=fs.readFileSync(file,'utf8').replace('const controller = { update,',
          `const controller = { ltstadfp3ReadPending: () => ({fetching,pending:[...npc4PendingTemplates.keys()].sort(),
            templates:sortedInventory([...templates].map(([key,value])=>({key,memory:value.npcMemory,meshes:inventoryRows(value.scene)}))),
            residents:sortedInventory([...npc4People(),...npc4People(true)].map(a=>({id:a.id,lod:a.lod,source:a.modelSourceKey??null,
              requested:a.npc4RequestedKey??null,model:!!a.model,rig:!!a.rig,useLite:a.useLite??null}))),
            residentBytes:resident(),deferred:[...memoryDeferred].sort()}), update,`);
        if(!source.includes('ltstadfp3ReadPending:'))throw Error('NPC inventory observer anchor missing');
        res.end("import { inventoryRows, sortedInventory } from '/tools/qa/ltstadfp3/inventory.mjs';\n"+source);return;
      }
      const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());res.on('close',()=>stream.destroy());stream.pipe(res);
    } catch {fs.appendFileSync(out+'/static-404.log',rel+'\n');res.writeHead(404);res.end('Not found');}
  });
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  return {port:server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
