import * as HPW from '../phaseD/env.mjs';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import os from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { acquireGpu } from './mac_gpulock.mjs';
import { run } from './process.mjs';
import { atomicJSON, safePath } from './protocol.mjs';

const kit = path.dirname(fileURLToPath(import.meta.url));
const pause = ms => new Promise(r => setTimeout(r, ms));
export function assertAppleGPU(info) {
  if (!info.webgl2 || !/apple/i.test(info.renderer || '') || /swiftshader|llvmpipe|softpipe|software|microsoft basic/i.test(info.renderer || ''))
    throw new Error(`Real Apple GPU required: ${JSON.stringify(info)}`);
  return info;
}
async function startServer(root) {
  const types = { '.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.wasm':'application/wasm','.glb':'model/gltf-binary','.ktx2':'image/ktx2','.css':'text/css','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2' };
  const server = http.createServer((req,res) => {
    try {
      const rel = decodeURIComponent(new URL(req.url, 'http://127.0.0.1').pathname).replace(/^\//,'') || 'index.html';
      const file = safePath(root, rel);
      if (!fs.statSync(file).isFile()) throw new Error('not a file');
      res.setHeader('Content-Type', types[path.extname(file)] || 'application/octet-stream');
      const stream = fs.createReadStream(file); stream.on('error', () => res.destroy()); stream.pipe(res);
    } catch { res.statusCode = 404; res.end('Not found'); }
  });
  await new Promise((resolve,reject) => { server.once('error',reject); server.listen(0,'127.0.0.1',resolve); });
  return { port: server.address().port, close: () => new Promise(resolve => { server.closeAllConnections(); server.close(resolve); }) };
}
export async function chromeSmoke({ cwd, out, game = true }) {
  const pw = await import(process.env.PW_PATH ? pathToFileURL(process.env.PW_PATH).href : new URL('./runtime/node_modules/playwright-core/index.mjs', import.meta.url).href);
  const release = await acquireGpu('Mac Chrome smoke', 60000);
  let browser, server;
  try {
    browser = await pw.chromium.launch({ executablePath: process.env.CHROME_PATH, headless: true,
      timeout: 30000, args: ['--use-angle=metal','--enable-gpu','--disable-background-timer-throttling'] });
    const page = await browser.newPage({ viewport:{width:960,height:540} });
    const errors = []; page.on('pageerror',e=>errors.push(e.message));
    await page.goto('about:blank');
    const info = assertAppleGPU(await page.evaluate(() => {
      const gl = document.createElement('canvas').getContext('webgl2');
      const ext = gl?.getExtension('WEBGL_debug_renderer_info');
      return { webgl2:!!gl, renderer:gl ? gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER) : null };
    }));
    let gameInfo = null;
    if (game) {
      server = await startServer(cwd);
      await page.goto(`http://127.0.0.1:${server.port}/index.html?quality=lite&qa=1`, { waitUntil:'domcontentloaded', timeout:60000 });
      await page.waitForFunction(() => !!(window.__hp?.teleport && window.__hp?.renderer), { timeout:120000 });
      gameInfo = await page.evaluate(() => {
        const hp=window.__hp, gl=hp.renderer.getContext(), ext=gl.getExtension('WEBGL_debug_renderer_info');
        document.getElementById('startBtn')?.click();
        return { tier:hp.tier, gpu:hp.gpu, webgl2:hp.renderer.capabilities.isWebGL2, renderer:gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER), calls:hp.renderer.info.render.calls };
      });
      assertAppleGPU(gameInfo);
      await page.waitForTimeout(1000);
      if (errors.length) throw new Error(`Game page errors: ${errors.slice(0,4).join('; ')}`);
    }
    if (out) await page.screenshot({ path:out.replace(/\.json$/,'.png') });
    const result = { ok:true, browser:'Chrome', ...info, game:gameInfo, errors, at:new Date().toISOString() };
    if (out) atomicJSON(out,result);
    return result;
  } finally { try { await browser?.close(); } finally { await server?.close(); release(); } }
}

export async function safariSmoke({ cwd, out }) {
  const release = await acquireGpu('Mac Safari WebDriver game smoke', 60000);
  let server, driver, session;
  // Reserve an ephemeral port before starting safaridriver; no fixed global port.
  const reservation = http.createServer();
  await new Promise(r=>reservation.listen(0,'127.0.0.1',r));
  const port=reservation.address().port;
  await new Promise(r=>reservation.close(r));
  const controller=new AbortController();
  // 10/11: mở phiên Safari mất > 15 s (khởi động Safari) ⇒ "operation was aborted due to timeout"; Safari đang mở sẵn chặn phiên tự động hoá.
  const call = async (method, suffix, body, ms = 15000) => {
    const r=await fetch(`http://127.0.0.1:${port}${suffix}`,{method,headers:{'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body),signal:AbortSignal.timeout(ms)});
    const json=await r.json(); if (!r.ok || json.value?.error) throw new Error(`Safari WebDriver ${suffix}: ${JSON.stringify(json.value)}`); return json.value;
  };
  try {
    driver=run('/usr/bin/safaridriver',['-p',String(port)],{timeoutMs:240000,signal:controller.signal});
    let ready=false;
    for(let n=0;n<80;n++){ try{await call('GET','/status');ready=true;break;}catch{} await pause(250); }
    if(!ready) throw new Error('Safari driver did not boot: check safaridriver --enable and the logged-in GUI session');
    await run('/usr/bin/osascript',['-e','if application "Safari" is running then tell application "Safari" to quit'],{timeoutMs:20000}).catch(()=>{});
    await pause(2000);
    session=await call('POST','/session',{capabilities:{alwaysMatch:{browserName:'safari','safari:automaticInspection':false,'safari:automaticProfiling':false}}},90000);
    const sid=session.sessionId; if(!sid) throw new Error('Safari returned no sessionId');
    server=await startServer(cwd);
    await call('POST',`/session/${sid}/timeouts`,{pageLoad:60000,script:10000,implicit:0});
    await call('POST',`/session/${sid}/url`,{url:`http://127.0.0.1:${server.port}/index.html?quality=lite&qa=1`});
    const script=`const hp=window.__hp; if(!hp?.teleport || !hp?.renderer) return null; const gl=hp.renderer.getContext(), e=gl.getExtension('WEBGL_debug_renderer_info'); document.getElementById('startBtn')?.click(); return {tier:hp.tier,gpu:hp.gpu,webgl2:hp.renderer.capabilities.isWebGL2,renderer:gl.getParameter(e?e.UNMASKED_RENDERER_WEBGL:gl.RENDERER),calls:hp.renderer.info.render.calls};`;
    let info;
    const deadline=Date.now()+120000;
    while(Date.now()<deadline){info=await call('POST',`/session/${sid}/execute/sync`,{script,args:[]});if(info)break;await pause(500);}
    if(!info || !info.webgl2 || !(info.calls>0)) throw new Error('Safari did not render the game with WebGL2');
    if(/swiftshader|llvmpipe|software/i.test(info.renderer||'')) throw new Error('Safari software renderer refused');
    if(out){const png=await call('GET',`/session/${sid}/screenshot`);fs.writeFileSync(out.replace(/\.json$/,'.png'),Buffer.from(png,'base64'));}
    const result={ok:true,browser:'Safari (system safaridriver)',...info,at:new Date().toISOString()};
    if(out)atomicJSON(out,result);return result;
  } finally {
    try{if(session?.sessionId)await call('DELETE',`/session/${session.sessionId}`);}catch{}
    controller.abort();try{await driver;}finally{await server?.close();release();}
  }
}
if(process.argv[1] && path.resolve(process.argv[1])===fileURLToPath(import.meta.url)) {
  const get=(k,d)=>{const i=process.argv.indexOf('--'+k);return i<0?d:process.argv[i+1];};
  const cwd=get('cwd',HPW.HPW_REPO);
  const mode=get('browser','chrome'),out=get('out',path.join(kit,`${mode}-smoke.json`));
  if(!process.argv.includes('--worker')){
    const controller=new AbortController(),abort=()=>controller.abort();process.once('SIGINT',abort);process.once('SIGTERM',abort);
    try{const r=await run(process.execPath,[fileURLToPath(import.meta.url),...process.argv.slice(2),'--worker'],{inherit:true,timeoutMs:240000,signal:controller.signal});process.exitCode=r.timedOut?124:r.code;}
    finally{process.removeListener('SIGINT',abort);process.removeListener('SIGTERM',abort);}
  }else{
    try { console.log(JSON.stringify(await (mode==='safari'?safariSmoke:chromeSmoke)({cwd,out,game:!process.argv.includes('--webgl-only')}))); }
    catch(e){console.error(e.message);process.exitCode=1;}
  }
}
