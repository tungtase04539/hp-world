import http from 'node:http';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

export const repository = fileURLToPath(new URL('../../../', import.meta.url));

/** Native captures keep the GPU lease; native:false runs functional CI GLSL on SwiftShader. */
export async function nativeProbe({tree=repository,assetsTree,device={},visit,native=true}={}) {
  const { acquireGpu, gpuChromeArgs } = await import(pathToFileURL(path.join(repository,'tools/qa/gpulock.mjs')));
  const { PW_URL } = await import(pathToFileURL(path.join(repository,'tools/qa/pw.mjs')));
  const { chromium } = await import(PW_URL);
  const release=native?await acquireGpu('GFX2FIXb production shaders',1200000):()=>{};
  const requests=[],errors=[],warnings=[],sourceHashes={};
  const watched=new Set(['js/gfx/flags.js','js/gfx/sky/clouds.js','js/gfx/sky/sky2.js','js/gfx/sky/tod.js','js/gfx/sky/sky_data.js','js/gfx/weather/fog2.js','js/gfx/weather/weather_data.js','js/daynight.js','js/gfx/xb4_install.js','js/gfx/budget.js','js/assets.js','lib/three.module.js','lib/three.core.js']);
  const server=http.createServer(async(req,res)=>{
    try {
      if(new URL(req.url,'http://local').pathname==='/favicon.ico'){res.writeHead(204).end();return;}
      const relative=decodeURIComponent(new URL(req.url,'http://local').pathname).replace(/^\/+/,''),file=path.resolve(tree,relative);
      if(!file.startsWith(path.resolve(tree)+path.sep))throw Error('outside fixture tree');
      // Optional exact pinned local asset tree, shared by BASE and candidate.
      // This never substitutes full/lite variants or changes repository assets.
      const assetFile=assetsTree&&/^(assets|assets_lite)\//.test(relative)?path.resolve(assetsTree,relative):file;
      const data=await fs.readFile(assetFile);
      if(watched.has(relative)){const digest=createHash('sha256').update(data).digest('hex');if(sourceHashes[relative]&&sourceHashes[relative]!==digest)throw Error('Source changed during capture: '+relative);sourceHashes[relative]=digest;}
      res.writeHead(200,{'Content-Type':({'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.css':'text/css','.wasm':'application/wasm','.ktx2':'application/octet-stream','.glb':'model/gltf-binary','.png':'image/png','.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.woff2':'font/woff2','.ogg':'audio/ogg','.mp3':'audio/mpeg'})[path.extname(file)]??'application/octet-stream','Cache-Control':'no-store'}).end(data);
    } catch {res.writeHead(404).end();}
  });
  let browser;
  try {
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    const executablePath=process.env.CHROME_PATH??(process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'/usr/bin/chromium');
    const rendererArgs=native?[...gpuChromeArgs(),'--enable-gpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader'];
    browser=await chromium.launch({executablePath,headless:true,timeout:120000,args:[...rendererArgs,'--no-sandbox','--disable-background-networking','--disable-component-update','--no-first-run','--disable-sync']});
    const context=await browser.newContext({serviceWorkers:'block',viewport:{width:1280,height:720},deviceScaleFactor:1,reducedMotion:'reduce',...device});
    const page=await context.newPage();
    page.on('console',m=>{if(m.type()==='error')errors.push(m.text());if(m.type()==='warning')warnings.push(m.text());});
    page.on('pageerror',e=>errors.push(e.message));
    await context.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.hostname!=='127.0.0.1'&&!['blob:','data:'].includes(url.protocol)){errors.push('external request: '+url.pathname);return route.abort();}
      if(url.protocol==='http:')requests.push(url.pathname);
      return route.continue();
    });
    const origin='http://127.0.0.1:'+server.address().port;
    await page.goto(origin+'/tests/fixtures/gfx2fixb/probe.html',{waitUntil:'load',timeout:120000});
    await page.waitForFunction(()=>!!globalThis.gfx2fixb,null,{timeout:120000});
    const identity=await page.evaluate(()=>gfx2fixb.identity());
    if(typeof identity.renderer!=='string'||!identity.renderer.trim())throw Error('GFX2FIXb renderer identity required');
    if(native&&/swiftshader|llvmpipe|software/i.test(identity.renderer))throw Error('Native GPU required: '+identity.renderer);
    if(!native&&!/swiftshader/i.test(identity.renderer))throw Error('SwiftShader required for CI shader probe: '+identity.renderer);
    const result=visit?await visit({page,context,origin,identity,requests}):await page.evaluate(()=>gfx2fixb.run());
    return {backend:native?'native':'swiftshader',chromium:browser.version(),identity,result,requests,errors,warnings,sourceHashes};
  } finally {
    await browser?.close();
    server.closeAllConnections();
    await new Promise(resolve=>server.close(resolve));
    release();
  }
}
