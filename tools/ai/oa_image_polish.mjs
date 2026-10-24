// Dedicated two-image edit job. Keys stay in a file; outputs/usage stay outside Git.
import fs from 'node:fs';
import path from 'node:path';
const root='C:/Users/Admin/hp-world-work/meshy/polish_faces';
const prompt='Enhance this original fictional adult character face reference for a 3D texture projection. Preserve exactly the same facial identity, feature positions, hairstyle, head angle, eye gaze, subtle expression, clothing, framing, background and composition. Refine only facial detail: crisply defined natural eyelids and eyelashes, clear brown irises, realistic fine skin, clean nose and lip edges. Preserve natural smooth semi-realistic rendering. No makeup change, no added features, no text, no logos, no extra objects. The output must align precisely to the input facial landmarks; do not move the head or change its proportions.';
let total=0;
for(const cid of ['Nam','Nu']){
 const dest=path.join(root,cid+'_detail.png'),receipt=path.join(root,cid+'_usage.json');
 if(fs.existsSync(dest)&&fs.existsSync(receipt)){total+=JSON.parse(fs.readFileSync(receipt)).costUsd;continue;}
 if(fs.existsSync(dest)||fs.existsSync(receipt)||fs.existsSync(dest+'.pending'))throw Error('Orphan/pending image request; reconcile without another paid POST');
 if(total+0.9>2)throw Error('Local image budget exhausted');
 const form=new FormData();form.append('model','gpt-image-2.5-sunburst');form.append('prompt',prompt);form.append('size','1024x1024');form.append('quality','high');form.append('n','1');form.append('image',new Blob([fs.readFileSync(path.join(root,cid+'_input.png'))],{type:'image/png'}),cid+'.png');
 const key=fs.readFileSync('C:/Users/Admin/.openai/key','utf8').trim();
 fs.writeFileSync(dest+'.pending',JSON.stringify({at:new Date().toISOString(),model:'gpt-image-2.5-sunburst',quality:'high',size:'1024x1024',prompt}),{flag:'wx'});
 const r=await fetch('https://api.openai.com/v1/images/edits',{method:'POST',headers:{authorization:'Bearer '+key},body:form});
 const d=await r.json();if(!r.ok||!d.data?.[0]?.b64_json)throw Error('Image edit failed '+r.status+' '+JSON.stringify(d.error?.message));
 const u=d.usage??{};const costUsd=((u.output_tokens??0)*30+(u.input_tokens??0)*10)/1e6;
 total+=costUsd;fs.writeFileSync(dest,Buffer.from(d.data[0].b64_json,'base64'));
 const log={at:new Date().toISOString(),tag:'A1-polish-face-'+cid,model:'gpt-image-2.5-sunburst',usage:u,costUsd,prompt,source:cid+'_input.png',output:dest};fs.writeFileSync(receipt,JSON.stringify(log,null,2));fs.appendFileSync('C:/Users/Admin/hp-world-work/openai/spend.jsonl',JSON.stringify({...log,n:1,status:r.status})+'\n');
 fs.unlinkSync(dest+'.pending');
 console.log(JSON.stringify({cid,file:dest,costUsd,totalUsd:total}));if(total>2)throw Error('Image budget exceeded');
}
