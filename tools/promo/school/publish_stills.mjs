import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
const [input,id,prefix=id]=process.argv.slice(2),shared='/Users/macstudio/hp-world-work/jobs-out/PROMO_SHARED';
const out=path.join(shared,'stills_E'),side=JSON.parse(fs.readFileSync(path.join(input,id+'.json')));
if(side.status!=='done')throw Error('Cannot publish incomplete stills');
fs.mkdirSync(out,{recursive:true});
const selected=(id==='f03_trong'?[0,20,60,69,120,149]:Array.from({length:6},(_,i)=>Math.round(i*(side.expectedFrames-1)/5))).map(i=>id+'.'+String(i).padStart(5,'0')+'.png');
const files=selected.map(file=>{
  const frame=file.split('.').at(-2),name=prefix+'_'+frame+'.png',dest=path.join(out,name);
  fs.copyFileSync(path.join(input,file),dest);return dest;
});
const list=path.join(input,prefix+'-contact.txt');fs.writeFileSync(list,files.map(f=>`file '${f}'`).join('\n')+'\n');
execFileSync(shared+'/bin/ffmpeg',['-hide_banner','-loglevel','error','-y','-threads','2','-f','concat','-safe','0','-i',list,'-filter_threads','2','-vf','scale=270:360:flags=lanczos,tile=3x2:padding=4:margin=4:color=0x1c2557','-frames:v','1',path.join(out,prefix+'_contact.png')],{timeout:120000});
fs.writeFileSync(path.join(out,prefix+'.json'),JSON.stringify(side,null,2)+'\n');
const stamp=new Date().toLocaleString('sv-SE',{timeZone:'Asia/Ho_Chi_Minh'});
const errors=side.gestures?.filter(g=>(g.k===undefined||g.k===0)&&Number.isFinite(g.error)).map(g=>g.error)??[];
const exchange=side.gestures?.find(g=>g.filmTime===1&&g.giver&&g.receiver);
const note=`${stamp} +07 | STILLS ${prefix}: 6 PNG native + contact + sidecar; source ${input}; `+
  (errors.length?`max sampled contact error ${Math.max(...errors)*100} cm`:exchange?`flower handover frame 810, centre gap ${100*Math.hypot(...exchange.giver.centre.map((x,i)=>x-exchange.receiver.centre[i]))} cm`:'TIER3, fixed native resolution')+'\n';
fs.appendFileSync(path.join(shared,'PROMOE_NOTE.txt'),note);fs.appendFileSync('E/PROGRESS.txt',note);console.log(note);
