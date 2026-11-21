// Only local GLBs explicitly in the handoff tree may be served to the capture page.
import fs from 'node:fs';
import path from 'node:path';
const rolesByKey={
  walk:'walk', nervous:'idle_nervous', startled:'look_around', whistle:'hand_to_mouth',
  sit:'sit_ledge', crouch:'crouch', wave:'wave', breath:'deep_breath',
  shout:'shout_cupped_seated', standing:'shout_standing',
};
export function glbClips(file) {
  const fd=fs.openSync(file,'r');
  try {
    const header=Buffer.alloc(20);
    if(fs.readSync(fd,header,0,20,0)!==20||header.toString('ascii',0,4)!=='glTF'||header.readUInt32LE(4)!==2||header.readUInt32LE(16)!==0x4e4f534a)throw Error('Invalid GLB '+path.basename(file));
    const size=header.readUInt32LE(12);
    if(size>32*1024*1024||size+20>fs.statSync(file).size)throw Error('Invalid glTF JSON size');
    const b=Buffer.alloc(size);if(fs.readSync(fd,b,0,size,20)!==size)throw Error('Truncated GLB');
    const g=JSON.parse(b.toString());
    if([...(g.buffers||[]),...(g.images||[])].some(v=>v.uri&&!v.uri.startsWith('data:')))throw Error('GLB contains an unpacked external resource: '+path.basename(file));
    return (g.animations??[]).map((clip,index)=>({name:clip.name??('animation_'+index),index}));
  }finally{fs.closeSync(fd);}
}
export function resolveHandoff(json,loadClips) {
  const model='hen_rigged.glb', files=new Map([[model,loadClips(model)]]), roles={};
  for(const [role,key] of Object.entries(rolesByKey)){
    const entry=json.clips?.[key],file=entry?.file;
    if(!file||!/^[-_a-zA-Z0-9]+\.glb$/.test(file)||!entry.plays_ok)
      throw Error('Invalid approved clip '+key);
    if(!files.has(file))files.set(file,loadClips(file));
    const clip=files.get(file).find(c=>c.name===entry.animation);
    if(!clip)throw Error('Animation outside declared GLB: '+entry.animation);
    roles[role]={file,...clip};
  }
  return {model,files:[...files.keys()],roles};
}
export function readHandoff(dir) {
  for(const file of ['READY','hen_rigged.glb','clips.json'])if(!fs.existsSync(path.join(dir,file)))throw Error('Missing '+file);
  const json=JSON.parse(fs.readFileSync(path.join(dir,'clips.json'),'utf8'));
  return resolveHandoff(json,file=>glbClips(path.join(dir,file)));
}
