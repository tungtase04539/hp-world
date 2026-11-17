// Real Canvas2D raster check; launch only under the native GPU lease.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';

const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const target=path.resolve(process.env.TEST_TARGET_ROOT||ROOT);
const server=http.createServer((req,res)=>{
  const rel=new URL(req.url,'http://localhost').pathname.slice(1);
  if(!rel){res.setHeader('Content-Type','text/html');res.end('<!doctype html><link rel="stylesheet" href="/css/ui3/fonts.css"><script type="importmap">{"imports":{"three":"/lib/three.module.js"}}</script>');return;}
  if(rel.split('/').some(s=>s.startsWith('.')||s==='E')){res.writeHead(403);res.end();return;}
  const candidate=path.resolve(target,rel),file=fs.existsSync(candidate)?candidate:path.resolve(ROOT,rel);
  if(!file.startsWith(target+path.sep)&&!file.startsWith(ROOT+path.sep)){res.writeHead(403);res.end();return;}
  const types={'.js':'text/javascript','.json':'application/json','.css':'text/css','.woff2':'font/woff2'};
  res.setHeader('Content-Type',types[path.extname(file)]||'application/octet-stream');
  fs.createReadStream(file).on('error',()=>res.destroy()).pipe(res);
});
let browser;
try{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,timeout:120000,args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']:[])]});
  const page=await browser.newPage();
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.goto(origin,{waitUntil:'load',timeout:30000});
  const result=await page.evaluate(async()=>{
    const {paintGateName}=await import('/js/lm/thptnq_detail.js');
    await document.fonts.load('700 32px "Be Vietnam Pro"');await document.fonts.ready;
    const rows=[];
    for(const W of [512,1024])for(const inheritedSpacing of ['0px','2px']){
      const H=W/4,cv=document.createElement('canvas');cv.width=W;cv.height=3*W;
      const g=cv.getContext('2d',{willReadFrequently:true});g.letterSpacing=inheritedSpacing;paintGateName(g,W,H);
      // Maroon ink only: exclude teal border/top/address and include accents.
      const px=g.getImageData(0,0,W,H).data,columns=[];
      for(let x=0;x<W;x++){
        let ink=0;for(let y=Math.floor(.32*H);y<Math.floor(.75*H);y++){
          const i=(y*W+x)*4;if(px[i]>px[i+1]*1.35&&px[i+2]>px[i+1]*1.10&&px[i]<180)ink++;
        }columns.push(ink>=2);
      }
      const runs=[];for(let x=0;x<W;x++)if(columns[x]){const a=x;while(columns[x+1])x++;runs.push([a,x]);}
      const gaps=runs.slice(1).map((r,i)=>r[0]-runs[i][1]-1);
      rows.push({W,inheritedSpacing,runs,gaps,finalGap:gaps.at(-1)});
    }
    return rows;
  });
  console.log('NQGATE1_SIGN_PIXELS '+JSON.stringify(result));
  if(!process.argv.includes('--measure'))for(const row of result){
    assert.ok(row.runs.length>=6&&row.runs.length<=8,'all name letters remain in the atlas, including the complete Ề: '+JSON.stringify(row));
    assert.ok(row.finalGap<=Math.ceil(row.W*.002),'Ề–N gap must stay within three atlas texels per 1024: '+JSON.stringify(row));
  }
  if(!process.argv.includes('--measure'))for(const W of [512,1024])assert.deepEqual(result.filter(r=>r.W===W).map(r=>r.runs)[0],result.filter(r=>r.W===W).map(r=>r.runs)[1],'name spacing is independent of inherited canvas tracking');
}finally{
  await browser?.close();await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
}
