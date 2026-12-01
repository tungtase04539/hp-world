// Local packaged evidence only; callers enter through the shared GPU lease.
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {openGame} from '../launch.mjs';
export async function serveDist(dist){
  const root=path.resolve(dist),mime={'.html':'text/html','.js':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.glb':'model/gltf-binary'};
  const server=http.createServer((req,res)=>{try{
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).slice(1)||'index.html',file=path.resolve(root,rel);
    if(!file.startsWith(root+path.sep)||!fs.statSync(file).isFile())throw Error('missing');
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');fs.createReadStream(file).pipe(res);
  }catch{res.writeHead(404);res.end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  return {port:server.address().port,close:async()=>{server.closeAllConnections();await new Promise(r=>server.close(r));}};
}
export async function launchDist(port,tier,time='day'){
  const game=await openGame({port,quality:tier===3?'full':'lite',viewport:tier===3?{width:1280,height:960}:{width:390,height:844},
    mobile:tier===1,deviceScaleFactor:1,seed:321,blockServiceWorkers:true,chromeArgs:['--use-angle=metal'],
    extra:'&server=off&assetsrc=pages&nq2011=1&time='+(time==='day'?12:21)+'&timefreeze=1&qaTier='+tier,
    beforeNavigate:pg=>pg.route('**/*',r=>{const u=new URL(r.request().url());return ['localhost','127.0.0.1'].includes(u.hostname)||['data:','blob:'].includes(u.protocol)?r.continue():r.abort();})});
  const pg=game.pg;await pg.waitForFunction(()=>window.__hp?.nq?.ready,null,{timeout:120000});
  await pg.evaluate(async()=>{await __hp.nq.ready;for(const d of document.querySelectorAll('dialog[open]'))d.close();__hp.traffic.setEnabled(false);});
  if(await pg.locator('#rotateDismiss').isVisible().catch(()=>false))await pg.locator('#rotateDismiss').click();
  return game;
}
