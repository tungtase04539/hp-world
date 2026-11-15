// Private native-canvas evidence for immutable street artwork and night masks.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
const ROOT=path.resolve(fileURLToPath(new URL('../../../',import.meta.url)));
const E=path.resolve(process.argv[2]);
const source=fs.readFileSync(path.join(ROOT,'js/lm/thptnq.js'),'utf8');
const a=source.indexOf('  const W = lite ? 512'),b=source.indexOf('  paintCampusAtlas(g, W);',a);
const paintSource=fs.readFileSync(path.join(ROOT,'js/lm/thptnq_campus_materials.js'),'utf8').replace(/^import .*$/gm,'').replace(/\bexport /g,'');
const release=await acquireGpu('NQCAMPUS3FU atlas canvas',900000);let browser;
try{
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:[...gpuChromeArgs(),'--use-angle=metal']});
  const page=await browser.newPage();
  const result=await page.evaluate(({prefix,paintSource})=>{
    const rows=[];
    for(const cpu of [true,false])for(const tier of [1,3]){
      // Match both idle_build's CPU worker and the native main-thread fallback.
      // Finish all authoring before either readback; this avoids changing a
      // transparent GPU surface's backing store midway through the artwork.
      const authorDocument={createElement(name){const cv=document.createElement(name),get=cv.getContext.bind(cv);cv.getContext=(kind,options)=>get(kind,cpu&&kind==='2d'?{...options,willReadFrequently:true}:options);return cv;}};
      const make=new Function('document','lite',prefix+'return cv;'),W=tier===1?512:1024;
      const legacy=make(authorDocument,tier===1),cv=make(authorDocument,tier===1),g=cv.getContext('2d');
      const {paintCampusAtlas}=new Function('HI',paintSource+';return {paintCampusAtlas};')(tier===3);
      paintCampusAtlas(g,W);
      const before=legacy.getContext('2d').getImageData(0,0,W,W).data;
      const after=g.getImageData(0,0,W,W).data;let changedBytes=0,changedPixels=0,maxDifference=0;
      const examples=[];
      for(let i=0;i<after.length;i+=4){let changed=false;for(let c=0;c<4;c++){const d=Math.abs(after[i+c]-before[i+c]);if(d){changed=true;changedBytes++;maxDifference=Math.max(maxDifference,d);}}if(changed){changedPixels++;if(examples.length<8)examples.push({xy:[i/4%W,Math.floor(i/4/W)],before:[...before.slice(i,i+4)],after:[...after.slice(i,i+4)]});}}
      rows.push({authoring:cpu?'worker document shim':'main-thread document',tier,width:W,streetPixels:W*W,changedBytes,changedPixels,maxDifference,examples,pass:changedBytes===0});
    }
    return {method:'Two native canvases execute the same SHA-pinned legacy street drawing commands with worker-equivalent CPU backing; one additionally executes production paintCampusAtlas. Compare every street RGBA byte after authoring, including antialiased edges. Both worker-shim and main-thread document paths are tested.',rows,pass:rows.every(r=>r.pass)};
  },{prefix:source.slice(a,b),paintSource});
  fs.writeFileSync(path.join(E,'atlas-pixels.json'),JSON.stringify(result,null,2)+'\n');
  console.log('NQCAMPUS_STREET_PIXELS '+JSON.stringify(result));if(!result.pass)process.exitCode=1;
}finally{await browser?.close();release();}
