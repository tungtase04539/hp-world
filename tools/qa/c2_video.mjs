import fs from 'node:fs';
import {openGame} from './launch.mjs';
const out='C:/Users/Admin/hp-world-work/phaseC/c2';
const g=await openGame({port:9950,quality:'lite',viewport:{width:1280,height:720}});
try {
  if(!g.hpReadyMs)throw Error(g.errors.join(' | '));
  await g.pg.evaluate(async()=>{const ui=await import('./js/ui.js');for(let i=0;i<5&&ui.isAnyModalOpen();i++)ui.closeTopModal();
    const stream=__hp.renderer.domElement.captureStream(15),parts=[];
    const recorder=new MediaRecorder(stream,{mimeType:'video/webm;codecs=vp8',videoBitsPerSecond:1800000});
    window.__c2Clip=new Promise(resolve=>{recorder.ondataavailable=e=>parts.push(e.data);recorder.onstop=()=>{stream.getTracks().forEach(t=>t.stop());const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.readAsDataURL(new Blob(parts,{type:'video/webm'}));};});
    recorder.start();setTimeout(()=>recorder.stop(),18000);
  });
  await g.pg.keyboard.down('w');await g.pg.waitForTimeout(8000);await g.pg.keyboard.up('w');
  const data=await g.pg.evaluate(()=>window.__c2Clip);
  fs.writeFileSync(out+'/walkthrough.webm',Buffer.from(data.split(',')[1],'base64'));
  fs.writeFileSync(out+'/video.json',JSON.stringify({tier:g.tier,gpu:g.gpu,errors:g.errors,seconds:18,source:'real renderer canvas, actual W input'},null,2));
}finally{await g.close();}
