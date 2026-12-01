import fs from 'node:fs';
import path from 'node:path';
// sharp 0.35 ships its ESM entry under dist/ (older installs used lib/).
// Resolve the package entry directly so a clean `npm ci --prefix server`
// works across both lockfile layouts.
import sharp from '../../server/node_modules/sharp/dist/index.mjs';

export async function compareScreen(page,out,stem,reference){
 await page.evaluate(()=>document.fonts.ready);
 const actual=path.join(out,stem+'-game.png');await page.screenshot({path:actual});
 const ref=await page.context().newPage();
 try{
  await ref.setViewportSize({width:390,height:844});
  let html=fs.readFileSync(`C:/Users/Admin/hp-world-work/design/v3/canvas/${reference}.dc.html`,'utf8');
  html=html.replace(/<script src="\.\/support.js"><\/script>/,'<meta name="viewport" content="width=device-width,initial-scale=1">')
   .replace(/<link[^>]*fonts.googleapis.com[^>]*>/,`<link rel="stylesheet" href="${new URL('/css/ui3/fonts.css',page.url())}">`);
  const blobs={'171743c52d0161ca24e857f9787992e9':'wallA.jpg','9c804c54595eb9dea64b834a3f4fbc8e':'wallB.jpg'};
  for(const [id,name] of Object.entries(blobs))html=html.replaceAll('/_blob/'+id,'data:image/jpeg;base64,'+fs.readFileSync('C:/Users/Admin/hp-world-work/design/v3/img/'+name).toString('base64'));
  await ref.setContent(html,{waitUntil:'networkidle'});await ref.evaluate(()=>document.fonts.ready);
  const referenceFile=path.join(out,stem+'-reference.png');await ref.screenshot({path:referenceFile});
  const {width,height}=await sharp(actual).metadata();
  await sharp({create:{width:width+390,height:Math.max(height,844),channels:4,background:{r:255,g:255,b:255,alpha:1}}})
   .composite([{input:actual,left:0,top:0},{input:referenceFile,left:width,top:0}]).png().toFile(path.join(out,stem+'-comparison.png'));
 }finally{await ref.close();}
}
