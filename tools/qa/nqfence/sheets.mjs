import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
import {gpuChromeArgs} from '../gpulock.mjs';
const dir='/Users/macstudio/hp-world-work/jobs-out/FENCE_SHARED',quick=process.argv.includes('--quick');
const {chromium}=await import(PW_URL),browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:[...gpuChromeArgs(),'--use-angle=metal','--enable-gpu']});
try{const page=await browser.newPage({viewport:{width:1200,height:850},deviceScaleFactor:1});
 for(const tier of quick?[3]:[3,1])for(const time of quick?['day']:['day','night']){
  const poses=quick?['owner-N1']:['owner-N1','owner-N1-west','corner-0','corner-1','corner-2','corner-3','corner-4','corner-5','street-0','street-1','street-2','street-3','street-4','street-5'];
  for(let at=0;at<poses.length;at+=3){const chunk=poses.slice(at,at+3),h=tier===1?650:375;await page.setViewportSize({width:1200,height:60+chunk.length*(h+30)});
   const html='<meta charset="utf-8"><style>body{margin:0;background:#eee9dd;font:18px system-ui}header{padding:12px}section{display:grid;grid-template-columns:1fr 1fr}figure{margin:0}figcaption{height:22px;padding:4px 10px}img{width:600px;height:'+h+'px;object-fit:contain;display:block}</style><header>NQFENCE1 · '+tier+' · '+time+' · Trước / Before → Sau / After · ANGLE Metal</header>'+chunk.map(p=>'<section>'+['before','after'].map(s=>{const f=path.join(dir,`${s}-T${tier}-${time}-${p}.jpg`);return '<figure><figcaption>'+s+' · '+p+'</figcaption><img src="data:image/jpeg;base64,'+fs.readFileSync(f).toString('base64')+'"></figure>';}).join('')+'</section>').join('');
   await page.setContent(html);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));const f=path.join(dir,quick?'FIRST_PAIR.jpg':`sheet-T${tier}-${time}-${at/3}.jpg`);await page.screenshot({path:f,type:'jpeg',quality:78});if(fs.statSync(f).size>2*1024*1024)throw Error('sheet exceeds 2 MB');console.log(f);
  }
 }
 if(!quick)for(const tier of [3,1]){
  await page.setViewportSize({width:1200,height:tier===1?1340:810});
  const html='<style>body{margin:0;background:#eee9dd;font:18px system-ui}header{padding:12px}section{display:flex}img{width:600px;height:'+(tier===1?1280:750)+'px;object-fit:contain}</style><header>NQFENCE1 · T'+tier+' · Toàn bộ ranh giới / Whole boundary · Trước / Before → Sau / After</header><section>'+['before','after'].map(s=>'<img src="data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,`${s}-T${tier}-top.jpg`)).toString('base64')+'">').join('')+'</section>';
  await page.setContent(html);await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
  const f=path.join(dir,`sheet-T${tier}-top.jpg`);await page.screenshot({path:f,type:'jpeg',quality:78});if(fs.statSync(f).size>2*1024*1024)throw Error('sheet exceeds 2 MB');console.log(f);
 }
}finally{await browser.close();}
