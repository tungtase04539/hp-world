// Preserve the PNG screenshots; only these labelled review sheets are resized.
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
const out=path.resolve(process.argv[2]||process.env.OUT||'jobs-out/TRSIG');
const {records}=JSON.parse(fs.readFileSync(path.join(out,'final-shots.json')));
const release=await acquireGpu('TRSIG contact sheets');let browser;
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,
    args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});
  const page=await browser.newPage({viewport:{width:1440,height:1000},deviceScaleFactor:1});
  for(const tier of [3,1])for(const time of [12,21]){
    const rows=records.filter(r=>r.tier===tier&&r.time===time&&r.file);
    const html='<!doctype html><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;background:#222;color:white;font:15px system-ui}main{display:grid;grid-template-columns:repeat(2,720px)}figure{margin:0}img{display:block;width:720px;height:450px}figcaption{height:26px;padding:3px}</style><main>'+
      rows.map(r=>`<figure><img src="data:image/png;base64,${fs.readFileSync(path.join(out,'shots',r.file)).toString('base64')}"><figcaption>${r.file}</figcaption></figure>`).join('')+'</main>';
    await page.setContent(html,{waitUntil:'load'});await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
    await page.screenshot({path:path.join(out,`contact-t${tier}-${time}.png`),fullPage:true});
  }
}finally{if(browser)await browser.close();release();}
console.log('TRSIG_CONTACT 4 sheets; originals unchanged');
