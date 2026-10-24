// Read-only preview with automatic server/Chrome teardown, through gpulock.
import fs from 'node:fs';
import { spawn } from 'node:child_process';
import { PW_URL } from '../../qa/pw.mjs';
import { acquireGpu, gpuChromeArgs } from '../../qa/gpulock.mjs';
const { chromium } = await import(PW_URL);
const root = 'C:/Users/Admin/hp-world-work/char/h3d';
const variant = process.argv.includes('--hybrid') ? 'hybrid' : 'paint';
const release = await acquireGpu(`${variant} preview`,180000,'dgpu');
let browser, server;
const result = {errors:[],shots:{}};
try {
  server = spawn(`${root}/venv/Scripts/python.exe`, ['-u',new URL('serve.py',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1'),'9540',variant], { windowsHide:true, stdio:['ignore','pipe','ignore'] });
  const port = await new Promise((resolve,reject) => {
    let output = '';
    const timer = setTimeout(()=>reject(new Error('Preview server readiness timeout')),10000);
    server.once('error',e=>{clearTimeout(timer);reject(e);});
    server.once('exit',code=>{clearTimeout(timer);reject(new Error(`Preview server exited: ${code}`));});
    server.stdout.on('data',data=>{
      output += data;
      const match = output.match(/READY (95[45]\d)/);
      if (match) {clearTimeout(timer);resolve(Number(match[1]));}
    });
  });
  result.port = port;
  result.serverPid = server.pid;
  browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11','--enable-gpu',...gpuChromeArgs('dgpu')]});
  const page = await browser.newPage({viewport:{width:1280,height:900}});
  let activeQuality = 'full';
  await page.route('**/out_h3d/*.glb', route => route.continue({url: `${route.request().url()}?tier=${activeQuality}`}));
  page.on('pageerror',e=>result.errors.push(e.message));
  for (const quality of ['full','lite']) {
    activeQuality = quality;
    for (const [view,clip] of [['line','Idle'],['line','Walk'],['face','Idle']]) {
      const name = `${quality}_${view}_${clip}`;
      await page.goto(`http://127.0.0.1:${port}/tools/char/preview.html?v=h3d&quality=${quality}&view=${view}&clip=${clip}`);
      await page.waitForFunction(()=>window.__n1?.ready,null,{timeout:60000});
      await page.waitForTimeout(2500);
      result.shots[name] = await page.evaluate(()=>({stats:window.__n1.stats(),info:window.__n1.info}));
      await page.screenshot({path:`${root}/out/${variant}_preview_${name}.png`});
      for (const clips of [result.shots[name].info.clips,result.shots[name].info.femaleClips]) {
        if (!['Idle','Walk'].every(n=>clips.some(c=>c.startsWith(n+' ')))) throw new Error('Missing animation');
      }
    }
  }
  fs.writeFileSync(`${root}/out/${variant}_preview_stats.json`,JSON.stringify(result,null,2));
  console.log(JSON.stringify(result));
  if (result.errors.length) throw new Error('Preview errors');
} finally {
  try { await browser?.close(); }
  finally {
    try {
      if (server && server.exitCode === null) { server.kill(); await new Promise(resolve=>server.once('exit',resolve)); }
    } finally {
      result.teardown = {browserClosed: !browser?.isConnected(), serverStopped: !server || server.exitCode !== null || server.signalCode !== null};
      fs.writeFileSync(`${root}/out/${variant}_preview_stats.json`,JSON.stringify(result,null,2));
      release();
    }
  }
}
