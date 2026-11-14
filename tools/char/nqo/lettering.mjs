// CPU Canvas2D text rasterisation in Chrome. This does not render a 3D scene.
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { PW_URL } from '../../qa/pw.mjs';
import { sha256 } from './bundle.mjs';
const root=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
export async function renderNameTag(out){
  const fonts={};for(const subset of ['latin','latin-ext','vietnamese'])fonts[subset]=await fs.readFile(path.join(root,`assets/fonts/be-vietnam-pro-${subset}-700-normal.woff2`));
  const server=http.createServer((req,res)=>{const key=req.url.slice(1);if(fonts[key])res.writeHead(200,{'content-type':'font/woff2','access-control-allow-origin':'*'}).end(fonts[key]);else res.writeHead(200,{'content-type':'text/html'}).end('<!doctype html><html><body></body></html>');});
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});let browser;
  try{
    const{chromium}=await import(PW_URL);browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH??'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--disable-gpu','--disable-dev-shm-usage']});
    const page=await browser.newPage();await page.goto(`http://127.0.0.1:${server.address().port}`);
    const result=await page.evaluate(async()=>{
      const ranges={latin:'U+0000-00FF,U+0131,U+0152-0153,U+02BB-02BC,U+02C6,U+02DA,U+02DC,U+2000-206F,U+20AC,U+2122', 'latin-ext':'U+0100-02BA,U+02BD-02C5,U+02C7-02CC,U+02CE-02D7,U+02DD-02FF,U+0304,U+0308,U+0329,U+1D00-1DBF,U+1E00-1E9F,U+1EF2-1EFF,U+2020,U+20A0-20AB,U+20AD-20C0,U+2113,U+2C60-2C7F,U+A720-A7FF',vietnamese:'U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+0329,U+1EA0-1EF9,U+20AB'};
      for(const subset of Object.keys(ranges)){const face=new FontFace('NQOC',`url(/${subset})`,{weight:'700',unicodeRange:ranges[subset]});document.fonts.add(await face.load());}
      await document.fonts.load('700 54px NQOC','THPT NGÔ QUYỀN');await document.fonts.ready;
      const checks={O_circumflex:document.fonts.check('700 54px NQOC','Ô'),E_circumflex_grave:document.fonts.check('700 54px NQOC','Ề')};
      function glyph(char){const canvas=document.createElement('canvas');canvas.width=180;canvas.height=180;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.font='700 100px NQOC';ctx.fillStyle='#fff';ctx.fillText(char,35,140);return ctx.getImageData(0,0,180,180).data;}
      const bands={};for(const[a,b]of[['Ô','O'],['Ề','E']]){const x=glyph(a),y=glyph(b);let ink=0,different=0;for(let i=0;i<180*75;i++){if(x[i*4+3])ink++;if(Math.abs(x[i*4+3]-y[i*4+3])>32)different++;}bands[a]={ink,different,against:b};}
      const canvas=document.createElement('canvas');canvas.width=512;canvas.height=200;const ctx=canvas.getContext('2d');ctx.fillStyle='#1F2A55';ctx.fillRect(0,0,512,200);ctx.fillStyle='#F4F5F2';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 48px NQOC';ctx.fillText('THPT NGÔ QUYỀN',256,105);
      return{png:canvas.toDataURL('image/png').split(',')[1],checks,diacriticBands:bands,width:512,height:200,text:'THPT NGÔ QUYỀN',font:'Be Vietnam Pro 700',rasterizer:'Chrome Canvas2D CPU; no SVG text'};
    });
    if(Object.values(result.checks).some(v=>!v)||Object.values(result.diacriticBands).some(v=>v.ink<20||v.different<20))throw Error('NQOC Vietnamese font/diacritic gate');
    const png=Buffer.from(result.png,'base64');delete result.png;result.fonts=Object.entries(fonts).map(([subset,bytes])=>({subset,sha256:sha256(bytes)}));result.sha256=sha256(png);
    await fs.mkdir(out,{recursive:true});await fs.writeFile(path.join(out,'name_tag.png'),png);await fs.writeFile(path.join(out,'name_tag.json'),JSON.stringify(result,null,2)+'\n');return{png,metrics:result};
  }finally{await browser?.close();await new Promise(resolve=>server.close(resolve));}
}
