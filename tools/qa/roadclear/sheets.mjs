// CPU-only layout of captured JPEGs; no generated or reconstructed game pixels.
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true,args:['--disable-gpu']});
const root='/Users/macstudio/hp-world-work/jobs-out/ROAD_SHARED',written=[];
try{
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 for(const tier of [3,1]){
  const before=path.join(root,'ROADCLEAR1-before-t'+tier+'-survey'),after=path.join(root,'ROADCLEAR1-after-t'+tier+'-survey');
  const frames=JSON.parse(fs.readFileSync(path.join(before,'receipt.json'),'utf8')).frames;
  for(let start=0;start<frames.length;start+=7){
   let html='<style>*{box-sizing:border-box}body{margin:0;background:#edf1f5;font:14px Arial}header{height:40px;padding:12px}section{display:grid;grid-template-columns:640px 640px}h2{grid-column:span 2;margin:0;height:22px;padding:2px 12px;font-size:13px;font-weight:normal}img{display:block;width:640px;height:360px}</style><header>ROADCLEAR1 | tier '+tier+' | BASE (left) / BRANCH (right) | Original Apple Metal captures</header><section>';
   for(const frame of frames.slice(start,start+7)){
    html+='<h2>'+frame.name+'</h2>';
    for(const dir of [before,after])html+='<img src="data:image/jpeg;base64,'+fs.readFileSync(path.join(dir,frame.name+'.jpg')).toString('base64')+'">';
   }
   await page.setContent(html+'</section>',{waitUntil:'load'});
   const dest=path.join(root,'ROADCLEAR1-tier'+tier+'-sheet'+(start/7+1)+'.jpg');
   await page.screenshot({path:dest,type:'jpeg',quality:82,fullPage:true});
   const bytes=fs.statSync(dest).size;if(bytes>2000000)throw Error('sheet exceeds 2 MB');written.push({path:dest,bytes});
  }
 }
}finally{await browser.close();}
console.log(JSON.stringify(written));
