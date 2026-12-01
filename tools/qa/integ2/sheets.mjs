// INTEG2: contact sheets assembled only from real packaged captures.
import fs from 'node:fs';import path from 'node:path';import {PW_URL} from '../pw.mjs';
const out='/Users/macstudio/hp-world-work/jobs-out/INTEG2_SHARED';const {chromium}=await import(PW_URL);
const actions=JSON.parse(fs.readFileSync(path.join(out,'actions.json')));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu']});const files=[];
try{const page=await browser.newPage();for(const tier of [1,3]){
 const names=['before','after'].map(phase=>path.join(out,`${phase}-T${tier}.json`));if(names.some(p=>!fs.existsSync(p)))continue;
 const [before,after]=names.map(p=>JSON.parse(fs.readFileSync(p)));if(!before.complete||!after.complete)throw Error('unfinished capture T'+tier);
 for(const [i,phase] of ['before','after'].entries()){
  const runs=actions.filter(r=>r.phase===phase&&r.tier===tier);
  if(runs.length!==4||runs.some(r=>!r.ok||r.errors.length))throw Error('unfinished day/night action proof '+phase+' T'+tier);
  for(const time of ['day','night'])if(runs.filter(r=>(r.time??'day')===time).length!==2)throw Error('missing action time '+time);
  const capture=[before,after][i];
  // Dedicated real-input action runs supersede the initial QA phase setup.
  capture.shots=[...capture.shots.filter(s=>s.item!==5),...runs.flatMap(r=>r.shots)];
 }
 for(const item of [1,2,3,4,5])for(const time of ['day','night']){
  const selected=after.shots.filter(s=>s.item===item&&s.time===time);
  for(let start=0;start<selected.length;start+=4){const rows=selected.slice(start,start+4).map(s=>({id:s.id,images:[before.shots.find(p=>p.id===s.id&&p.time===time),s].map(p=>p?'data:image/jpeg;base64,'+fs.readFileSync(path.join(out,p.file)).toString('base64'):null)}));
   const jpg=await page.evaluate(async({rows,tier,item,time})=>{const c=document.createElement('canvas');c.width=1280;c.height=60+rows.length*440;const g=c.getContext('2d');g.fillStyle='#eef0eb';g.fillRect(0,0,c.width,c.height);g.fillStyle='#17302a';g.font='22px sans-serif';g.fillText(`INTEG2 · T${tier} · Item ${item} · ${time} · Before / After`,16,35);g.font='17px sans-serif';for(let i=0;i<rows.length;i++)for(let j=0;j<2;j++){g.fillText(rows[i].id+' · '+(j?'After':'Before'),j*640+14,84+i*440);const src=rows[i].images[j];if(!src){g.fillText('Missing capture',j*640+16,120+i*440);continue;}const im=await new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=no;i.src=src;});const scale=Math.min(620/im.width,400/im.height),w=im.width*scale,h=im.height*scale;g.drawImage(im,j*640+(640-w)/2,96+i*440,w,h);}return c.toDataURL('image/jpeg',.86).split(',')[1];},{rows,tier,item,time});
   const file=`sheet-T${tier}-item${item}-${time}-${start/4+1}.jpg`,bytes=Buffer.from(jpg,'base64');if(bytes.length>2e6)throw Error('sheet > 2 MB');fs.writeFileSync(path.join(out,file),bytes);files.push(file);
  }
 }
}}finally{await browser.close();}
fs.writeFileSync(path.join(out,'sheets.json'),JSON.stringify(files,null,2)+'\n');
fs.writeFileSync(path.join(out,'INDEX.html'),'<!doctype html><meta charset="utf-8"><title>INTEG2 evidence</title><style>body{font:18px system-ui;max-width:1100px;margin:2rem auto;background:#eef0eb}img{width:100%}a{color:#17483b}</style><h1>INTEG2 — packaged Metal before / after</h1><p>Each sheet is at most 2 MB. Verdicts and limitations are in INTEG2_REPORT.md.</p>'+files.map(f=>`<p><a href="${f}">${f}</a></p><img loading="lazy" src="${f}">`).join(''));
console.log('INTEG2_SHEETS '+JSON.stringify({count:files.length,maxBytes:Math.max(...files.map(f=>fs.statSync(path.join(out,f)).size))}));
