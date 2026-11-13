// Explicit native acceptance runner; the selector's Node test lane does not launch it.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root=fileURLToPath(new URL('../../',import.meta.url));
const out=process.argv[2];
assert.ok(out,'usage: node tests/nq/nq13_native_smoke.mjs <evidence-directory>');
const gpuWaitMs=Number(process.argv[3]??180000);
assert.ok(Number.isFinite(gpuWaitMs)&&gpuWaitMs>0&&gpuWaitMs<=900000,'GPU admission wait must be 1..900000 ms');
fs.mkdirSync(out,{recursive:true});
process.env.TMPDIR=path.join(path.resolve(out),'tmp');
fs.mkdirSync(process.env.TMPDIR,{recursive:true});
const save=()=>fs.writeFileSync(path.join(out,'boot.json'),JSON.stringify(result,null,2)+'\n');
const result={at:new Date().toISOString(),platform:process.platform,arch:process.arch,gpuWaitMs,admission:'waiting',runs:[],ok:false};
save();
const mime={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.glb':'model/gltf-binary','.woff2':'font/woff2','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml','.ogg':'audio/ogg','.mp3':'audio/mpeg'};
const server=http.createServer((req,res)=>{
  try {
    const rel=decodeURIComponent(new URL(req.url,'http://localhost').pathname).replace(/^\//,'')||'index.html';
    const file=path.resolve(root,rel);
    if(!file.startsWith(root)||!fs.statSync(file).isFile())throw Error('missing');
    res.setHeader('Content-Type',mime[path.extname(file)]||'application/octet-stream');
    const stream=fs.createReadStream(file);stream.on('error',()=>res.destroy());stream.pipe(res);
  } catch {res.writeHead(404);res.end('Not found');}
});
let browser,release;
const deadline=setTimeout(()=>{console.error('NQ13 native smoke exceeded its deadline');process.exitCode=1;void browser?.close();server.closeAllConnections();server.close();},gpuWaitMs+900000);
try {
  const {acquireGpu,gpuChromeArgs}=await import('../../tools/qa/gpulock.mjs');
  const {PW_URL}=await import('../../tools/qa/pw.mjs');
  const {chromium}=await import(PW_URL);
  release=await acquireGpu('NQ13FU native A3',gpuWaitMs);
  result.admission='acquired';save();
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,timeout:30000,
    args:[...gpuChromeArgs(),'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows']});
  for(const enabled of [true,false])for(const tier of [1,3]) {
    const row={enabled,requestedTier:tier,errors:[],failedResponses:[],nqRequests:[],rooms:[]};result.runs.push(row);save();
    const context=await browser.newContext({viewport:{width:960,height:540},serviceWorkers:'block'});
    const page=await context.newPage();page.setDefaultTimeout(120000);
    page.on('pageerror',error=>row.errors.push({type:'pageerror',message:error.message}));
    page.on('console',message=>{if(message.type()==='error')row.errors.push({type:'console',message:message.text()});});
    page.on('response',response=>{if(response.status()>=400)row.failedResponses.push({path:new URL(response.url()).pathname,status:response.status()});});
    page.on('request',request=>{const p=new URL(request.url()).pathname;if(p.startsWith('/js/nq/')||p.startsWith('/content/nq/'))row.nqRequests.push(p);});
    try {
      row.query=`?qa=1&qaTier=${tier}&nq2011=${enabled?1:0}&nq2011date=2026-11-20T07:31`;
      const started=Date.now();
      await page.goto(`http://127.0.0.1:${server.address().port}/index.html${row.query}`,{waitUntil:'domcontentloaded',timeout:120000});
      await page.waitForFunction(()=>window.__hp?.renderer&&window.__hp?.teleport,null,{timeout:Math.max(1,120000-(Date.now()-started))});
      if(enabled)await page.waitForFunction(async()=>{if(!window.__hp?.nq)return false;await window.__hp.nq.ready;return true;},null,{timeout:Math.max(1,120000-(Date.now()-started))});
      row.readyMs=Date.now()-started;
      Object.assign(row,await page.evaluate(()=>{
        const hp=window.__hp,gl=hp.renderer.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
        hp.pinQuality?.(true);
        return {tier:hp.tier,gpu:hp.gpu,renderer:gl.getParameter(ext?ext.UNMASKED_RENDERER_WEBGL:gl.RENDERER)};
      }));save();
      assert.ok(row.readyMs<=120000,'ready within 120 seconds');assert.equal(row.tier,tier);
      assert.doesNotMatch(row.renderer,/SwiftShader|llvmpipe|software/i);
      await page.evaluate(()=>{
        for(const dialog of document.querySelectorAll('dialog[open]'))dialog.close();
        document.querySelector('#appearanceChoice [data-gender="male"]')?.click();document.querySelector('#startBtn')?.click();
      });
      if(enabled) {
        // Ready exposes QA before Start; the ceremony phase needs the first game tick.
        await page.waitForFunction(()=>window.__hp?.nq?.state().phase==='flag',null,{timeout:30000});
        row.phase=await page.evaluate(()=>window.__hp.nq.state().phase);save();
        assert.equal(row.phase,'flag');
        for(const cell of ['nq_hanh_lang','nq_lop_hoc','nq_truyen_thong','nq_hoi_truong']) {
          const room=await page.evaluate(async cell=>{
            const hp=window.__hp,{ROOM_BUDGETS}=await import('/js/shared/interior.js');
            const entered=await hp.nq.qa.enter(cell),calls=[];
            // Sample the adopted room scene, excluding outdoor and auxiliary render passes.
            const original=hp.renderer.render;
            try {
              await new Promise((resolve,reject)=>{
                const timer=setTimeout(()=>reject(Error('30 indoor renders timed out')),30000);
                hp.renderer.render=function(scene,camera){
                  const value=original.call(this,scene,camera);
                  if(hp.nq.state().cell===cell&&scene.children.some(child=>child.name==='nq-player')) {
                    calls.push(this.info.render.calls);
                    if(calls.length===30){clearTimeout(timer);this.render=original;resolve();}
                  }
                  return value;
                };
              });
            } finally {hp.renderer.render=original;}
            return {cell,entered,calls,maxCalls:Math.max(...calls),budget:ROOM_BUDGETS[hp.tier].calls,phase:hp.nq.state().phase};
          },cell);
          row.rooms.push(room);save();console.log('NQ13_NATIVE_ROOM '+JSON.stringify({tier,...room}));
          assert.equal(room.entered,true);assert.equal(room.calls.length,30);assert.equal(room.phase,'flag');assert.ok(room.maxCalls<=room.budget);
          await page.screenshot({path:path.join(out,`T${tier}-${cell}.png`),timeout:30000});
          await page.evaluate(()=>window.__hp.nq.qa.leave());
        }
      } else {
        await page.evaluate(()=>new Promise(resolve=>{let n=0;function tick(){if(++n===30)resolve();else requestAnimationFrame(tick);}requestAnimationFrame(tick);}));
        assert.equal(await page.evaluate(()=>!!window.__hp.nq),false);
        assert.deepEqual([...new Set(row.nqRequests)],['/js/nq/flag.js']);
      }
      assert.deepEqual(row.errors,[],'zero console/page errors');row.ok=true;
    } catch(error) {row.failure=error.stack;console.error(error.stack);}
    finally {save();await context.close();}
  }
  result.ok=result.runs.length===4&&result.runs.every(row=>row.ok);
} catch(error) {result.failure=error.stack;console.error(error.stack);}
finally {
  clearTimeout(deadline);await browser?.close();server.closeAllConnections();
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  release?.();save();
}
console.log('NQ13_NATIVE '+JSON.stringify({ok:result.ok,runs:result.runs.map(({enabled,tier,readyMs,gpu,ok})=>({enabled,tier,readyMs,gpu,ok}))}));
if(!result.ok)process.exitCode=1;
