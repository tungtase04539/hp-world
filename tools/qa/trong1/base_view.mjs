import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
const E=path.resolve(process.argv[2]),port=JSON.parse(fs.readFileSync(path.join(E,'qa/server.json'))).port;
const fit=JSON.parse(fs.readFileSync(path.join(E,'fits.json'))).photos.N081;
const release=await acquireGpu('TRONG1 isolated BASE S9 comparison'),{chromium}=await import(PW_URL);let browser;
try{
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu']});
  const page=await browser.newPage({viewport:{width:fit.width,height:fit.height}});
  await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());
  await page.goto(`http://127.0.0.1:${port}/tools/qa/trong1/view.html?quality=full&base=1`);
  await page.waitForFunction(()=>window.trong1?.ready,null,{timeout:120000});
  await page.evaluate(q=>{trong1.setCamera(q);trong1.detailOnly(true);trong1.render();__hp.renderer.getContext().finish();},fit);
  await page.waitForTimeout(150);
  await page.screenshot({path:path.join(E,'evidence/renders/N081_BASE_detail.jpg'),type:'jpeg',quality:95});
}finally{await browser?.close();release();}
