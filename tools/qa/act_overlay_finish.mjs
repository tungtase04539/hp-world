// Sequential final visual/diagnostic evidence, under one gpulock reservation.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {serveActivities} from './act_overlay_host.mjs';
const out='C:/Users/Admin/hp-world-work/phaseD/ui3/act-overlay';
async function run(file,args=[],env={},log){
 console.log('Final evidence:',file);
 const result=await new Promise((resolve,reject)=>{
  const child=spawn(process.execPath,[file,...args],{windowsHide:true,env:{...process.env,...env},stdio:['ignore','pipe','pipe']});let output='';
  for(const stream of [child.stdout,child.stderr])stream.on('data',data=>{output+=data;process.stdout.write(data);});child.on('error',reject);child.on('exit',code=>resolve({code,output}));
 });
 if(log)fs.writeFileSync(path.join(out,log),result.output);assert.equal(result.code,0,file+' failed');
}
await run('tools/qa/act_overlay.mjs');
const host=await serveActivities({port:16904});
try{
 await run('tools/diag.mjs',['--port','16904','--quality','lite'],{HPW_QA_EXTRA:'&assetsrc=pages'},'diag-lite.txt');
 await run('tools/qa/life_capture.mjs',['lite'],{LIFE_CAPTURE_PORT:'16904',LIFE_CAPTURE_OUT:out+'/legacy',HPW_QA_EXTRA:'&assetsrc=pages',HPW_FUNCTIONAL_ONLY:'1'},'legacy-life.txt');
}finally{await new Promise(r=>host.close(r));}
await run('tools/gen_photo_labels.mjs',[],{UI3_PHOTO_LABEL_PORT:'16905'},'photo-labels.txt');
const {default:sharp}=await import('../../server/node_modules/sharp/dist/index.mjs');
for(const device of ['pc','phone'])for(const mode of ['day','night']){
 const actual=path.join(out,`${device}-${mode}-last.png`),reference=path.join(out,`${device}-${mode}-reference.png`);
 const actualWidth=device==='phone'?390:1280,refWidth=device==='phone'?390:1440;
 const a=await sharp(actual).resize({width:actualWidth}).png().toBuffer(),r=await sharp(reference).resize({width:refWidth}).png().toBuffer();
 const am=await sharp(a).metadata(),rm=await sharp(r).metadata();
 await sharp({create:{width:am.width+rm.width,height:Math.max(am.height,rm.height),channels:4,background:'transparent'}}).composite([{input:a,left:0,top:0},{input:r,left:am.width,top:0}]).png().toFile(path.join(out,`${device}-${mode}-comparison.png`));
}
const modes=['pc-day','pc-night','phone-day','phone-night'];
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><meta charset="utf-8"><title>ACT-OVERLAY · Đối chiếu</title><style>body{font:16px sans-serif;margin:24px}img{max-width:100%}figure{margin:0 0 36px}.shots{display:flex;flex-wrap:wrap;gap:16px}.shots figure{max-width:440px}</style><h1>ACT-OVERLAY · Game thật / thiết kế gốc</h1><p>Ảnh trái: game thật; ảnh phải: HTML/JS nguyên bản của thiết kế (renderer QA riêng, không có trong game). Khác vị trí quân do ván chơi thật. PC 1280×720 đối chiếu canvas gốc 1440×900; điện thoại cùng 390×844 CSS px.</p>${modes.map(n=>`<figure><h2>${n}</h2><a href="${n}-comparison.png"><img src="${n}-comparison.png"></a></figure><div class="shots">${['board','selected','last','capture','check'].map(state=>`<figure><a href="${n}-${state}.png"><img src="${n}-${state}.png"></a><figcaption>${state}</figcaption></figure>`).join('')}</div>`).join('')}<h2>Hoạt động khác</h2><div class="shots">${['pc','phone'].flatMap(d=>['opera-tea','exercise-lake','shuttle-opera','fish','kite','photo'].map(a=>`<figure><a href="${d}-${a}.png"><img src="${d}-${a}.png"></a><figcaption>${d} · ${a}</figcaption></figure>`)).join('')}</div><h2>Online thật</h2><div class="shots">${['two-players-last','rejected-rollback','late-spectator','npc'].map(n=>`<figure><img src="online-${n}.png"><figcaption>${n}</figcaption></figure>`).join('')}</div>`);
