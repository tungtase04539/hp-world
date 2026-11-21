// Compose the captured, unretouched browser frames at their original proportions.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {withCityBrowser} from './city.mjs';

const [output]=process.argv.slice(2);
assert.ok(output,'sheet.mjs OUTPUT_DIRECTORY');
function frame(folder,file,caption){
  const bytes=fs.readFileSync(path.join(output,folder,file+'.png'));
  return '<figure><figcaption>'+caption+'</figcaption><img alt="" src="data:image/png;base64,'+bytes.toString('base64')+'"></figure>';
}
const css='<style>*{box-sizing:border-box}body{margin:0;padding:28px 32px;background:Canvas;color:CanvasText;font:16px system-ui,sans-serif}h1{font-size:28px;margin:0 0 18px}h2{margin:24px 0 6px;font-size:21px}section{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}.wide{grid-template-columns:repeat(2,minmax(0,1fr))}figure{margin:0}figcaption{font-weight:600;margin:0 0 6px}img{width:100%;display:block}</style>';
const grid=(title,items,wide=false)=>'<h2>'+title+'</h2><section class="'+(wide?'wide':'')+'">'+items.join('')+'</section>';
const overview=
  grid('Màn dọc',[
    frame('before','390x844-home-day','390 × 844 · Trước'),
    frame('after','390x844-home-day','390 × 844 · Nửa màn hình'),
    frame('after','360x780-day-quest','360 × 780 · Nhiệm vụ'),
    frame('after','390x844-toast-top','390 × 844 · Mở đầy và thông báo'),
  ])+
  grid('Màn ngang · 844 × 390',[
    frame('before','844x390-home-day','Trước'),frame('after','844x390-day-map','Sau'),
  ],true)+
  grid('Máy tính · 1366 × 768',[
    frame('before','1366x768-home-day','Trước'),frame('after','1366x768-home-day','Sau'),
  ],true);
const tabs=[['map','Bản đồ'],['quest','Nhiệm vụ'],['contact','Liên lạc'],['more','Thêm']];
const themes=[['day','Phượng Hạ'],['night','Cảng Đêm']].map(([key,label])=>grid(label,tabs.map(([id,name])=>frame('after','390x844-'+key+'-'+id,name)))).join('');
await withCityBrowser('contact sheets',async browser=>{
  for(const [file,title,content] of [['contact-sheet','Điện thoại trong phố',overview],['tabs-day-night','Bốn thẻ trên màn cảm ứng',themes]]){
    const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
    try{
      await page.setContent('<!doctype html><html lang="vi"><meta charset="utf-8">'+css+'<h1>'+title+'</h1>'+content+'</html>');
      await page.evaluate(()=>Promise.all([...document.images].map(i=>i.decode())));
      await page.screenshot({path:path.join(output,file+'.png'),fullPage:true});
    }finally{await page.close();}
  }
});
