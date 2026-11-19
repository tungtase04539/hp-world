// ROADCLEAR2: CPU-only before|after contact sheets from captured JPEGs (no generated game pixels).
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
const {chromium}=await import(PW_URL);
const root='/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED',written=[],PER=8;
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu']});
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 for(const tier of [3,1]){
  const after=path.join(root,'ROADCLEAR2-final-after-t'+tier),befores=[path.join(root,'ROADCLEAR2-before-t'+tier+'-street'),path.join(root,'ROADCLEAR2-final-before-t'+tier)];
  const receipt=JSON.parse(fs.readFileSync(path.join(after,'receipt.json'),'utf8')),frames=receipt.frames.map(f=>f.name);
  for(let start=0;start<frames.length;start+=PER){
   let html='<style>*{box-sizing:border-box}body{margin:0;background:#edf1f5;font:14px Arial}header{height:40px;padding:12px}section{display:grid;grid-template-columns:640px 640px}h2{grid-column:span 2;margin:0;height:22px;padding:2px 12px;font-size:14px}img{width:640px;height:360px;display:block}</style><header>ROADCLEAR2 final — tier '+tier+' — before (base 7c4808185) | after ('+receipt.version.sha.slice(0,9)+') — '+receipt.renderer+'</header><section>';
   for(const name of frames.slice(start,start+PER)){
    const before=befores.map(d=>path.join(d,name+'.jpg')).find(f=>fs.existsSync(f));
    html+='<h2>'+name+'</h2>';
    for(const file of [before,path.join(after,name+'.jpg')])html+=file?'<img src="data:image/jpeg;base64,'+fs.readFileSync(file).toString('base64')+'">':'<div>missing</div>';
   }
   await page.setContent(html+'</section>',{waitUntil:'load'});
   const dest=path.join(root,'ROADCLEAR2-final-tier'+tier+'-sheet'+(start/PER+1)+'.jpg');
   await page.screenshot({path:dest,type:'jpeg',quality:80,fullPage:true});
   const bytes=fs.statSync(dest).size;if(bytes>2000000)throw Error('sheet exceeds 2 MB: '+dest);written.push({path:dest,bytes});
  }
 }
}finally{await browser.close();}
console.log(JSON.stringify(written));
