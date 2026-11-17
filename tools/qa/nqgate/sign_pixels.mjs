// Real Canvas2D raster check; launch only under the native GPU lease.
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';

// Connected ink components distinguish uppercase bodies from their marks.
// Projected run count cannot tell whether the grave sits above the E.
export function measureNamePixels(px,W,H){
  const mask=new Uint8Array(W*H),columns=new Uint16Array(W),components=[];
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){
    const i=(y*W+x)*4;
    if(px[i]>px[i+1]*1.35&&px[i+2]>px[i+1]*1.10&&px[i]<180&&px[i+3]>127){mask[y*W+x]=1;columns[x]++;}
  }
  // Teal text of the line above vs the topmost maroon ink (the stacked marks).
  let tealBottom=-1,maroonTop=H;
  for(let y=Math.floor(H*.12);y<H*.9;y++)for(let x=Math.floor(H*.13);x<W-H*.13;x++){
    const i=(y*W+x)*4;
    if(y<H*.45&&px[i+1]>px[i]*1.4&&px[i+1]>px[i+2]*.95&&px[i]<120&&px[i+3]>127)tealBottom=Math.max(tealBottom,y);
    if(px[i]>px[i+1]*1.35&&px[i+2]>px[i+1]*1.10&&px[i]<180&&px[i+3]>127)maroonTop=Math.min(maroonTop,y);
  }
  // Same check against the address line below, column by column (Q tail alone does not count).
  let addressClearance=H;
  for(let x=Math.floor(H*.13);x<W-H*.13;x++){
    let mb=-1,tt=-1;
    for(let y=Math.floor(H*.45);y<H*.87;y++){
      const i=(y*W+x)*4;
      if(px[i]>px[i+1]*1.35&&px[i+2]>px[i+1]*1.10&&px[i]<180&&px[i+3]>127)mb=y;
      else if(tt<0&&y>H*.6&&px[i+1]>px[i]*1.4&&px[i+1]>px[i+2]*.95&&px[i]<120&&px[i+3]>127)tt=y;
    }
    if(mb>=0&&tt>=0)addressClearance=Math.min(addressClearance,tt-mb-1);
  }
  const runs=[];
  for(let x=0;x<W;x++)if(columns[x]>=2){const a=x;while(columns[x+1]>=2)x++;runs.push([a,x]);}
  for(let i=0;i<mask.length;i++)if(mask[i]){
    const stack=[i],c={left:W,right:0,top:H,bottom:0,pixels:0};mask[i]=0;
    while(stack.length){
      const at=stack.pop(),x=at%W,y=Math.floor(at/W);
      c.left=Math.min(c.left,x);c.right=Math.max(c.right,x);c.top=Math.min(c.top,y);c.bottom=Math.max(c.bottom,y);c.pixels++;
      for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
        const xx=x+dx,yy=y+dy,j=yy*W+xx;
        if(xx>=0&&xx<W&&yy>=0&&yy<H&&mask[j]){mask[j]=0;stack.push(j);}
      }
    }
    if(c.pixels>=2)components.push(c);
  }
  const bodies=components.filter(c=>c.bottom-c.top+1>=H*.20).sort((a,b)=>a.left-b.left);
  const e=bodies.at(-2),n=bodies.at(-1),previous=bodies.at(-3);
  const accents=e&&n?components.filter(c=>c!==e&&c!==n&&c.bottom<e.top&&c.left>(previous?.right??0)):[];
  return {runs,eRun:e?[e.left,e.right]:null,nRun:n?[n.left,n.right]:null,
    accentRuns:accents.sort((a,b)=>a.top-b.top).map(c=>[c.left,c.right]),
    attached:accents.length>0&&accents.every(c=>c.left<=e.right&&c.right>=e.left),
    finalGap:e&&n?n.left-e.right-1:null,lineClearance:maroonTop-tealBottom-1,addressClearance,tealBottom,maroonTop};
}

export function assertNamePixels(row){
  assert.ok(row.attached,'the grave and circumflex must overlap the E body x-range: '+JSON.stringify(row));
  assert.ok(Number.isFinite(row.finalGap)&&row.finalGap>=0&&row.finalGap<=Math.max(5,Math.ceil(row.W*.005)),'Ề–N gap must stay within the existing atlas limit: '+JSON.stringify(row));
  assert.ok(row.lineClearance>=Math.ceil(row.W*.003),'name marks must not touch the line above: '+JSON.stringify(row));
  assert.ok(row.addressClearance>=Math.ceil(row.W*.003),'name must not touch the address line: '+JSON.stringify(row));
}

async function main(){
  const unavailable=error=>error.code==='ERR_MODULE_NOT_FOUND'||error.code==='MODULE_NOT_FOUND'||/Executable doesn't exist|spawn [^\n]*ENOENT|browser executable.*(?:missing|not found)/i.test(error.message);
  const skip=error=>console.log('NQGATE1_SIGN_PIXELS SKIP: Playwright/Chrome unavailable ('+error.message.split('\n')[0]+')');
  let chromium;
  try{({chromium}=await import(PW_URL));}catch(error){if(!unavailable(error))throw error;skip(error);return;}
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
    try{
      browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,timeout:120000,args:[...gpuChromeArgs(),...(process.platform==='darwin'?['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']:[])]});
    }catch(error){if(!unavailable(error))throw error;skip(error);return;}
    await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
    const origin='http://127.0.0.1:'+server.address().port;
    const page=await browser.newPage();
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    await page.goto(origin,{waitUntil:'load',timeout:30000});
    // Inject only the pure analyser: the CLI module imports Node APIs.
    await page.addScriptTag({content:'window.measureNamePixels = '+measureNamePixels.toString()});
    const {rows:result,png,fonts}=await page.evaluate(async()=>{
      const {paintGateName}=await import('/js/lm/thptnq_detail.js');
      // FontFaceSet.load without text can request only the Latin space glyph.
      // Match the production worker: load every 700 subset, including U+1EC0.
      const faces=[...document.fonts].filter(f=>f.family.includes('Be Vietnam Pro')&&f.weight==='700');
      if(!faces.length)throw Error('bundled Be Vietnam Pro 700 faces unavailable');
      await Promise.all(faces.map(f=>f.load()));await document.fonts.ready;
      const rows=[];let png;
      for(const W of [512,1024])for(const inheritedSpacing of ['0px','2px']){
        const H=W/4,cv=document.createElement('canvas');cv.width=W;cv.height=H;
        const g=cv.getContext('2d',{willReadFrequently:true});g.letterSpacing=inheritedSpacing;paintGateName(g,W,H);
        const px=g.getImageData(0,0,W,H).data;
        const rasterHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',px)),b=>b.toString(16).padStart(2,'0')).join('');
        rows.push({W,inheritedSpacing,...window.measureNamePixels(px,W,H),rasterHash});
        if(W===1024&&inheritedSpacing==='0px')png=cv.toDataURL('image/png');
      }
      return {rows,png,fonts:faces.map(f=>({family:f.family,weight:f.weight,status:f.status,unicodeRange:f.unicodeRange}))};
    });
    console.log('NQGATE1_SIGN_FONTS '+JSON.stringify(fonts));
    console.log('NQGATE1_SIGN_PIXELS '+JSON.stringify(result));
    if(!process.argv.includes('--measure')){
      for(const row of result)assertNamePixels(row);
      for(const W of [512,1024]){
        const [a,b]=result.filter(r=>r.W===W);
        assert.deepEqual(a.runs,b.runs,'name spacing is independent of inherited canvas tracking');
        assert.equal(a.rasterHash,b.rasterHash,'all sign pixels are independent of inherited canvas tracking');
      }
    }
    const outIndex=process.argv.indexOf('--out');
    if(outIndex>=0)fs.writeFileSync(process.argv[outIndex+1],Buffer.from(png.split(',')[1],'base64'));
  }finally{
    await browser?.close();
    if(server.listening)await new Promise(resolve=>{server.close(resolve);server.closeAllConnections();});
  }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)await main();
