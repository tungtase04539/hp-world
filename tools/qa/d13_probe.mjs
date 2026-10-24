import fs from 'node:fs';
import {PW_URL} from './pw.mjs';
import {acquireGpu,gpuChromeArgs} from './gpulock.mjs';
const release=await acquireGpu('D13 isolated occlusion query validation');
let browser;
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--use-angle=d3d11',...gpuChromeArgs()]});
  const pg=await browser.newPage({viewport:{width:640,height:400}}),errors=[];pg.on('pageerror',e=>errors.push(e.message));
  await pg.goto(`http://127.0.0.1:${process.env.D13_PROBE_PORT||9665}/tools/qa/d13_occlusion.html?d13occ=1`);
  await pg.waitForFunction(()=>window.result?.done,{},{timeout:30000});
  const result=await pg.evaluate(()=>window.result);result.errors=errors;
  fs.writeFileSync(new URL('../../../d13-query-probe.json',import.meta.url),JSON.stringify(result,null,2));console.log(JSON.stringify(result));
  fs.writeFileSync(new URL(`../../../d13-query-probe-${process.env.HPW_GPU||'igpu'}.json`,import.meta.url),JSON.stringify(result,null,2));
  await pg.screenshot({path:new URL('../../../d13-query-probe.png',import.meta.url).pathname.replace(/^\/([A-Za-z]:)/,'$1')});
  if(!result.ok||errors.length)process.exitCode=1;
}finally{try{await browser?.close();}finally{release();}}
