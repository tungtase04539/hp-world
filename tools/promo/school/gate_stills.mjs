import fs from 'node:fs';
import path from 'node:path';

export async function gateStills(page, shot, size, out, side) {
  const results=[];
  for (const night of [false,true]) for (const view of ['main060','main200','side']) {
    const capture=structuredClone(shot);
    capture.time=night?21:11;delete capture.timeRel;
    if(view==='side') capture.camera={move:'push',y:'abs',from:[-231,4.4,208],to:[-231,4.4,208],look:[-227.81,6.05,222.45],lens:{mm:35}};
    const t=view==='main060'?1:view==='main200'?200/60:0;
    await page.evaluate(async({capture,size})=>{
      await window.__promo.begin(capture,{pixelRatio:1,seed:20261120,fps:60,duration:capture.duration,maxQuality:true,expectCanvas:size});
      window.__promo.engage(60);
    },{capture,size});
    for(let i=0;i<60;i++)await page.evaluate(({i,t})=>window.__school.frame('warm',i,false,t),{i,t});
    const frame=await page.evaluate(t=>window.__school.frame('warm',60,true,t),t);
    if(frame.lost||!frame.rendered)throw Error('Gate still render failed');
    const name=`gatesign_${view}_${night?'night':'day'}.png`;
    fs.writeFileSync(path.join(out,name),Buffer.from(frame.png,'base64'));delete frame.png;
    results.push({file:name,t,night,frame});
  }
  const meta={status:'done',tier:side.tier,gpu:side.gpu,canvas:size,quality:side.quality,build:side.build,day:0.42,night:0.30,results};
  fs.writeFileSync(path.join(out,'gatesign.json'),JSON.stringify(meta,null,2)+'\n');
  return meta;
}
