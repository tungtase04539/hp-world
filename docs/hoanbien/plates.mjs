// Private reference | BASE | FINAL plates. No image is copied into the repo.
// node tools/qa/gpulock.mjs run -- node docs/hoanbien/plates.mjs E
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {PW_URL} from '../../tools/qa/pw.mjs';
import {gpuChromeArgs} from '../../tools/qa/gpulock.mjs';
const E=path.resolve(process.argv[2]),cameras=JSON.parse(fs.readFileSync(new URL('../../cameras.json',import.meta.url))),{chromium}=await import(PW_URL);
const browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:[...gpuChromeArgs(),'--use-angle=metal']});
try{
 const page=await browser.newPage();
 for(const v of cameras.views){
  const photo=path.join(process.env.MAC_ATTACH_DIR,'jobs-out/PHOTOREF_1411/ho_an_bien',v.photo),files=[photo,path.join(E,`base-T1-${v.id}.png`),path.join(E,`final-T1-${v.id}.png`),photo,path.join(E,`base-T3-${v.id}.png`),path.join(E,`final-T3-${v.id}.png`)];
  const inputs=files.map((f,i)=>'data:image/'+(i%3===0?'jpeg':'png')+';base64,'+fs.readFileSync(f).toString('base64'));
  const png=await page.evaluate(async inputs=>{
   const c=document.createElement('canvas');c.width=1800;c.height=900;const g=c.getContext('2d');
   for(let i=0;i<inputs.length;i++){const im=new Image();im.src=inputs[i];await im.decode();g.drawImage(im,i%3*600,Math.floor(i/3)*450,600,450);}return c.toDataURL('image/png');
  },inputs);
  fs.writeFileSync(path.join(E,`plate-${v.id}.png`),Buffer.from(png.split(',')[1],'base64'));
 }
}finally{await browser.close();}
