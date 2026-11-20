// CPU-only layout of original Metal screenshots, with no reconstructed pixels.
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
const {chromium}=await import(PW_URL);
const root='/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED',written=[];
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu']});
try {
  const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
  for (const tier of [1,3]) for (const time of ['day','night']) {
    const before=path.join(root,'ROADCLEAR4-A-before-t'+tier),after=path.join(root,'ROADCLEAR4-A-final-t'+tier);
    const receipt=JSON.parse(fs.readFileSync(path.join(after,'receipt.json'),'utf8'));
    const base=JSON.parse(fs.readFileSync(path.join(before,'receipt.json'),'utf8'));
    const frames=receipt.frames.filter(f=>f.name.endsWith('_'+time));
    if (frames.length!==4) throw Error('four paired views expected');
    let html='<style>*{box-sizing:border-box}body{margin:0;background:#edf1f5;font:14px sans-serif}header{height:40px;padding:12px}section{display:grid;grid-template-columns:640px 640px}h2{grid-column:span 2;margin:0;height:22px;padding:2px 12px;font-size:14px}img{width:640px;height:360px;display:block}</style>';
    html+='<header>ROADCLEAR4 A | tier '+tier+' | base '+base.version.sha.slice(0,9)+' (left) / A '+receipt.version.sha.slice(0,9)+' (right) | original Metal captures</header><section>';
    for (const frame of frames) {
      html+='<h2>'+frame.name+'</h2>';
      for (const dir of [before,after]) html+='<img src="data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,frame.name+'.jpg')).toString('base64')+'">';
    }
    await page.setContent(html+'</section>',{waitUntil:'load'});
    const dest=path.join(root,'ROADCLEAR4-A-pairs-t'+tier+'-'+time+'.jpg');
    await page.screenshot({path:dest,type:'jpeg',quality:85,fullPage:true});
    written.push({path:dest,bytes:fs.statSync(dest).size});
  }
} finally { await browser.close(); }
console.log(JSON.stringify(written));
