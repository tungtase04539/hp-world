// Lossless evidence packaging. Keep full initial/capture views; crop only probe
// images, recording the original device-pixel offset for independent replay.
import fs from 'node:fs';
import path from 'node:path';
import {cropPNG} from './fixtures/j13cF_png.mjs';
const root=process.argv[2]||'/work/evidence/j13cF';
for(const dir of ['baseline','trial']){
 const folder=path.join(root,dir);if(!fs.existsSync(folder))continue;
 for(const name of fs.readdirSync(folder).filter(f=>f.endsWith('-summary.json'))){
  const file=path.join(folder,name),s=JSON.parse(fs.readFileSync(file));
  for(const c of s.cases){
   for(const p of c.probes){
    if(p.name==='initial'||p.crop)continue;
    const bounds=p.pieces.map(p=>p.bounds),left=Math.floor(Math.min(...bounds.map(b=>b.minX))-8),top=Math.floor(Math.min(...bounds.map(b=>b.minY))-8),right=Math.ceil(Math.max(...bounds.map(b=>b.maxX))+8),bottom=Math.ceil(Math.max(...bounds.map(b=>b.maxY))+8);
    p.crop={x:left*s.config.dpr,y:top*s.config.dpr,width:(right-left)*s.config.dpr,height:(bottom-top)*s.config.dpr};
    const old=p.file;p.file=old.replace('.png','-crop.png');fs.writeFileSync(path.join(folder,p.file),cropPNG(fs.readFileSync(path.join(folder,old)),p.crop));fs.unlinkSync(path.join(folder,old));s.shots[s.shots.indexOf(old)]=p.file;
   }
   for(const a of c.ao||[]){
    if(a.crop)continue;
    // The PC experiment has identical camera for all three AO settings. Fixed
    // bounds include c3/d4 and their surrounding cells, never resize pixels.
    a.cropBounds={x:405,y:295,width:165,height:155};const old=a.file;a.crop=old.replace('.png','-crop.png');fs.writeFileSync(path.join(folder,a.crop),cropPNG(fs.readFileSync(path.join(folder,old)),a.cropBounds));fs.unlinkSync(path.join(folder,old));s.shots[s.shots.indexOf(old)]=a.crop;a.file=null;
   }
  }
  fs.writeFileSync(file,JSON.stringify(s,null,2)+'\n');
 }
}
