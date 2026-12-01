import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { LM } from '../../../js/mapdata.js';
import { resolveCamera } from './golden_lib.mjs';
export function planClip(scene,cond,{seconds=10,fps=30,radius=35,height=45}={}) {
  if(!scene.conditions[cond]||!(seconds>0&&seconds<=60&&fps>0&&fps<=60&&radius>0&&height>0))throw Error('Invalid clip');
  const c=resolveCamera(scene,'walk',LM),center=[c.eye[0],0,c.eye[2]],count=Math.round(seconds*fps);
  const clockStartMs=60200+(Number(/^C(\d+)$/.exec(scene.id)?.[1]||1)-1)*60000+(cond==='variant'?30000:0);
  return {schema:'hp-golden-clip/1',scene:scene.id,condition:cond,seconds,fps,radius,height,center,clockStartMs,
    frames:Array.from({length:count},(_,i)=>{const angle=i/count*Math.PI*2;return {index:i,time:i/fps,eye:[center[0]+radius*Math.sin(angle),height,center[2]+radius*Math.cos(angle)],target:[center[0],2.2,center[2]],fov:62};})};
}
export async function canvasScreenshot(page,file){
  const clip=await page.locator('#scene').boundingBox();if(!clip||!clip.width||!clip.height)throw Error('Scene canvas has no bounds');
  return page.screenshot({path:file,clip,timeout:180000});
}
export async function captureClip(page,plan,outDir,{ffmpeg='ffmpeg',framesOnly=false}={}) {
  fs.mkdirSync(outDir,{recursive:true});const manifest={...plan,frames:[],mp4:null,encoding:null};
  for(const frame of plan.frames){
    await page.evaluate(async({frame,fps,clockStartMs})=>{const h=window.__hp;h.golden.pause(true);h.golden.aim(frame);window.__goldenClock.visual(clockStartMs+frame.time*1000);await window.__goldenClock.step(1/fps);},{frame,fps:plan.fps,clockStartMs:plan.clockStartMs});
    const file=String(frame.index).padStart(5,'0')+'.png';await canvasScreenshot(page,path.join(outDir,file));manifest.frames.push({...frame,file});
    fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
  }
  if(!framesOnly){const probe=spawnSync(ffmpeg,['-version'],{stdio:'ignore'});
    if(!probe.error&&probe.status===0){const result=spawnSync(ffmpeg,['-y','-framerate',String(plan.fps),'-i',path.join(outDir,'%05d.png'),'-c:v','libx264','-pix_fmt','yuv420p',path.join(outDir,'clip.mp4')],{encoding:'utf8',timeout:120000});
      if(result.status===0){manifest.mp4='clip.mp4';manifest.encoding='H.264 yuv420p';}else manifest.encodingError=result.error?.message||result.stderr.slice(-1500);
    }
  }
  fs.writeFileSync(path.join(outDir,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');return manifest;
}
