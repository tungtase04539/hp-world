// Private owner preview only. Product files and reference photographs are never
// written here; Vietnamese captions are HTML with the existing local font.
// Run through tools/qa/gpulock.mjs run -- node ...
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {PW_URL} from '../pw.mjs';
const ROOT=fileURLToPath(new URL('../../../',import.meta.url));
const args=process.argv.slice(2),opt=(key,fallback)=>{const i=args.indexOf('--'+key);return i<0?fallback:args[i+1];};
const E=path.resolve(opt('out')),tag=opt('tag','gfu'),owner=path.join(E,'owner');
const escape=s=>s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const baseLabel=escape(opt('base-label','BASE ghim')),candidateLabel=escape(opt('candidate-label','CVHKHU2GFUFU'));
const names=['Mặt tiền Cung Việt–Tiệp','Quảng trường và tượng đài','Tháp Cung thanh thiếu nhi','Nhà tròn và cột phù điêu','Cổng hoa','Nhà chờ','Bệ phố đêm','Mặt phố và hàng cây'];
const sources=[];
function img(file){
  const bytes=fs.readFileSync(path.join(E,file));sources.push({file,sha256:createHash('sha256').update(bytes).digest('hex')});
  return '<img src="data:image/png;base64,'+bytes.toString('base64')+'">';
}
const style='<style>*{box-sizing:border-box}body{margin:0;width:1800px;padding:24px;background:#edf0ee;color:#192c38;font:22px "Be Vietnam Pro",sans-serif}h1{margin:0 0 12px;font-size:36px}p{margin:8px 0 20px}section{margin:0 0 20px;background:white;padding:14px;border-radius:8px}h2{margin:0 0 12px;font-size:24px}.pair{display:grid;grid-template-columns:1fr 1fr;gap:12px}figure{margin:0}figcaption{padding:8px 0;font-weight:700}img{display:block;width:100%;height:auto}</style>';
const pair=(before,after)=>'<div class="pair"><figure><figcaption>TRƯỚC — '+baseLabel+'</figcaption>'+img(before)+'</figure><figure><figcaption>SAU — '+candidateLabel+'</figcaption>'+img(after)+'</figure></div>';
const day='<h1>Hai Cung văn hóa — ban ngày</h1><p>Bản xem trước riêng B3. Khung máy kế thừa CVHKHU2FB; thiếu ảnh gốc và bộ máy CVHKHU2G. Chưa chấm A4 mới; chưa đủ điều kiện phê duyệt.</p>'+names.map((name,i)=>[3,1].map(tier=>'<section><h2>V'+(i+1)+' · '+name+' · T'+tier+'</h2>'+pair(`${tag}-BASE-T${tier}-CVH_V${i+1}.png`,`${tag}-final-T${tier}-CVH_V${i+1}.png`)+'</section>').join('')).join('');
const night='<h1>Hai Cung văn hóa — biển phố đêm lúc 21:00</h1><p>Khung bổ sung kiểm tra chữ, cùng máy TRƯỚC/SAU; không thay thế máy đối chiếu ảnh A4. Điện thoại ngang 844×390, DPR thiết bị 3; PC 1280×720.</p>'+[['PC · T3','PC-T3'],['Điện thoại ngang · T1','phone-T1']].map(([name,key])=>'<section><h2>'+name+'</h2>'+pair(`${tag}-BASE-night-${key}.png`,`${tag}-final-night-${key}.png`)+'</section>').join('');
const server=http.createServer((req,res)=>{
  const pathname=decodeURIComponent(new URL(req.url,'http://localhost').pathname);
  if(pathname==='/'){res.setHeader('Content-Type','text/html; charset=utf-8');res.end('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="/css/ui3/fonts.css">');return;}
  if(!/^\/css\/ui3\/fonts\.css$/.test(pathname)&&!/^\/assets\/fonts\/[\w.-]+\.woff2$/.test(pathname)){res.writeHead(404);res.end();return;}
  const file=path.join(ROOT,pathname);fs.readFile(file,(error,bytes)=>{if(error){res.writeHead(404);res.end();return;}res.setHeader('Content-Type',pathname.endsWith('.css')?'text/css':'font/woff2');res.end(bytes);});
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port,{chromium}=await import(PW_URL);
let browser;
try{
  browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--use-angle=metal','--ignore-gpu-blocklist']});
  const page=await browser.newPage({viewport:{width:1800,height:900},deviceScaleFactor:1});
  await page.route('**/*',r=>{const u=new URL(r.request().url());return u.protocol==='data:'||u.origin===origin?r.continue():r.abort('blockedbyclient');});
  await page.goto(origin);
  fs.mkdirSync(owner,{recursive:true});const outputs=[];
  for(const [file,html]of [['B3_cung_vh_ngay.jpg',day],['B3_cung_vh_dem.jpg',night]]){
    await page.setContent('<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="'+origin+'/css/ui3/fonts.css">'+style+html);
    await page.evaluate(async()=>{await document.fonts.load('700 24px "Be Vietnam Pro"');await document.fonts.ready;await Promise.all([...document.images].map(i=>i.decode()));});
    const size=await page.evaluate(()=>({width:document.documentElement.scrollWidth,height:document.documentElement.scrollHeight,fontLoaded:document.fonts.check('700 24px "Be Vietnam Pro"')}));
    if(size.width>2000||!size.fontLoaded)throw Error('sheet width/font check failed');
    const bytes=await page.screenshot({path:path.join(owner,file),type:'jpeg',quality:88,fullPage:true});
    outputs.push({file,...size,sha256:createHash('sha256').update(bytes).digest('hex')});
  }
  fs.writeFileSync(path.join(E,'owner-sheets.json'),JSON.stringify({generatedAt:new Date().toISOString(),captions:'HTML, existing Be Vietnam Pro font; no SVG text',missingReferences:true,sources,outputs},null,2)+'\n');
  console.log('CVHKHU2GFU_B3 '+JSON.stringify(outputs));
}finally{await browser?.close();await new Promise(r=>server.close(r));}
