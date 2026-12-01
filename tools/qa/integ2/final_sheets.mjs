// INTEG2 final acceptance: contact sheets assembled only from real packaged captures
// (tools/qa/integ2/capture.mjs, tools/qa/staircam/capture.mjs, tools/qa/nqroof/capture.mjs,
// tools/qa/integ2/actions.mjs). Usage: node tools/qa/gpulock.mjs run -- node tools/qa/integ2/final_sheets.mjs [dir]
import fs from 'node:fs';import path from 'node:path';import {PW_URL} from '../pw.mjs';
const out=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/INTEG2_SHARED/final');
const {chromium}=await import(PW_URL);
const has=f=>fs.existsSync(path.join(out,f));
const sheets=[];
const add=(file,title,cols,images)=>{images=images.filter(i=>has(i.file));if(images.length)sheets.push({file,title,cols,images});};
for(const [tier,times] of [[3,['day','night']],[1,['day','night']]])for(const time of times){
  for(const side of ['inside','street'])add(`sheet-1-perimeter-T${tier}-${time}-${side}.jpg`,`INTEG2 final · item 1 perimeter · T${tier} · ${time} · ${side==='inside'?'from inside the yard':'from the street'} · edge 0-5, both directions`,4,
    [0,1,2,3,4,5].flatMap(e=>[-1,1].map(d=>({file:`final-T${tier}-${time}-boundary-${e}-${side}-${d}.jpg`,label:`edge ${e} ${side} dir ${d}`}))));
  for(const floor of [1,2])add(`sheet-2-D6-T${tier}-${time}-L${floor}.jpg`,`INTEG2 final · item 2 clock building D6 inside · T${tier} · ${time} · floor ${floor} · 3 points x 4 directions`,4,
    [.06,.5,.94].flatMap(f=>[0,1,2,3].map(d=>({file:`final-T${tier}-${time}-D6-L${floor}-${f}-${d}.jpg`,label:`D6 L${floor} at ${f} dir ${d*90} deg`}))));
}
for(const [tier,times] of [[3,['day','night']],[1,['day','night']]])for(const time of times){
  for(const id of ['D7','D8'])for(const floor of [1,2])add(`sheet-6-veranda-${id}-T${tier}-${time}-L${floor}.jpg`,`INTEG2 final · windows · inside the ${id} veranda · T${tier} · ${time} · floor ${floor} · 3 points x 4 directions`,4,
    [.2,.5,.8].flatMap(f=>[0,1,2,3].map(d=>({file:`final-T${tier}-${time}-${id}-L${floor}-${f}-${d}.jpg`,label:`${id} L${floor} at ${f} dir ${d*90} deg`}))));
  for(const h of [1.7,6.5])add(`sheet-7-yard-facades-T${tier}-${time}-h${h}.jpg`,`INTEG2 final · windows · yard facades from the yard centre, eye ${h} m · T${tier} · ${time} · 8 directions`,4,
    [0,1,2,3,4,5,6,7].map(d=>({file:`final-T${tier}-${time}-yard-${h}-${d}.jpg`,label:`yard ${d*45} deg`})));
}
for(const [tier,times] of [[3,['day','night']],[1,['day','night']]])for(const time of times){
  add(`sheet-8-facades-yard-T${tier}-${time}.jpg`,`INTEG2 final · windows · yard facades seen frontally (D1, D4, D6, D7, D8) · T${tier} · ${time}`,3,['D1','D4','D6','D7','D8'].map(id=>({file:`final-T${tier}-${time}-facade-yard-${id}.jpg`,label:id+' from the yard side'})));
  add(`sheet-9-facades-street-T${tier}-${time}.jpg`,`INTEG2 final · windows · street sides (D1, D2, D3, D4) · T${tier} · ${time}`,4,['D1','D2','D3','D4'].flatMap(id=>[-1,1].map(s=>({file:`final-T${tier}-${time}-facade-street-${id}-${s}.jpg`,label:`${id} street side ${s}`}))));
  add(`sheet-10-room-out-T${tier}-${time}.jpg`,`INTEG2 final · windows · camera inside a room shell looking out through the veranda wall · T${tier} · ${time}`,4,['D7','D8'].flatMap(id=>[1,2].map(l=>({file:`final-T${tier}-${time}-room-out-${id}-L${l}.jpg`,label:`${id} floor ${l} room looking out`}))));
}
add('sheet-3-roofs-obliques.jpg','INTEG2 final · item 3 roofs · two high obliques · T3 day, T1 day, T3 night',2,
  [[3,'day'],[1,'day'],[3,'night']].flatMap(([t,time])=>[-1,1].map(s=>({file:`final-T${t}-${time}-roofs-${s}.jpg`,label:`T${t} ${time} oblique ${s}`}))));
for(const tier of [3,1]){
  add(`sheet-3-roofs-top-T${tier}.jpg`,`INTEG2 final · item 3 every roof from above · T${tier} day (NQROOF1 cameras)`,4,
    ['campus','D1','D2','D3','D4','D6','D7','D8','D9','J1','J2','N1'].map(id=>({file:`roof/final_T${tier}_day_${id}_top.jpg`,label:id+' top'})));
  add(`sheet-3-roofs-oblique-T${tier}.jpg`,`INTEG2 final · item 3 roofs, oblique · T${tier} day (NQROOF1 cameras)`,4,
    ['D1_NE','D1_SW','D2_NE','D2_SW','D4_NE','D4_SW','D6_NE','D6_SW','J1_NE','J1_SW','D7_NE','D8_SW'].map(id=>({file:`roof/final_T${tier}_day_${id}.jpg`,label:id})));
  add(`sheet-3-roofs-small-T${tier}.jpg`,`INTEG2 final · item 3 small roofs and stair halls from above · T${tier} day`,4,
    ['H1','H2','H3','H4','G1','G2','G1a','G1b','S2','S8','S9','D6_stage_canopy'].map(id=>({file:`roof/final_T${tier}_day_${id}_top.jpg`,label:id+' top'})));
  add(`sheet-4-corridor-walk-T${tier}.jpg`,`INTEG2 final · third-person walk D7-J1-D6 corridors (production camera) · T${tier} day`,4,
    [1,2].flatMap(l=>[false,true].flatMap(r=>[0,1,2].map(i=>({file:`final-T${tier}-day-walk-L${l}-${r}-${i}.jpg`,label:`floor ${l} ${r?'back':'forward'} #${i}`})))));
  add(`sheet-4-stairs-T${tier}.jpg`,`INTEG2 final · item 4 stairs S9/S8/S2 up and down in third person · T${tier} · each cell = 12 real-input frames`,2,
    ['S9','S8','S2'].flatMap(s=>['up','down'].flatMap(d=>['lower','upper'].map(p=>({file:`stair-T${tier}/${s}_${d}_${p}_strip.jpg`,label:`${s} ${d} ${p} flight`})))));
}
add('sheet-5-actions.jpg','INTEG2 final · item 5 drum, flowers, flag (real E/J keys and buttons) · T3 and T1',4,
  [...[3,1].flatMap(t=>['drum-ready','drum-strike','flowers-give','flowers-receive','flowers-bow','flag-ready','flag-salute'].map(id=>({file:`after-T${t}-day-action-${id}.jpg`,label:`T${t} ${id}`}))),
   {file:'stair-T3/drum-world.jpg',label:'T3 drum world view'},{file:'stair-T1/drum-world.jpg',label:'T1 drum world view'}]);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--disable-gpu']});const files=[];
try{const page=await browser.newPage();
  for(const s of sheets){
    const images=s.images.map(i=>({label:i.label,src:'data:image/jpeg;base64,'+fs.readFileSync(path.join(out,i.file)).toString('base64')}));
    let quality=.84,bytes;
    for(;;){
      const jpg=await page.evaluate(async({images,title,cols,quality})=>{
        const loaded=await Promise.all(images.map(i=>new Promise((ok,no)=>{const im=new Image();im.onload=()=>ok(im);im.onerror=no;im.src=i.src;})));
        const cell=Math.floor(1760/cols),ratio=Math.max(...loaded.map(im=>im.height/im.width)),h=Math.round(cell*Math.min(ratio,2.2)),rows=Math.ceil(images.length/cols);
        const c=document.createElement('canvas');c.width=cols*cell;c.height=48+rows*(h+26);const g=c.getContext('2d');g.fillStyle='#eef0eb';g.fillRect(0,0,c.width,c.height);
        g.fillStyle='#17302a';g.font='20px sans-serif';g.fillText(title,12,31);g.font='15px sans-serif';
        loaded.forEach((im,i)=>{const x=i%cols*cell,y=48+Math.floor(i/cols)*(h+26),scale=Math.min((cell-6)/im.width,h/im.height),w=im.width*scale,hh=im.height*scale;g.fillStyle='#17302a';g.fillText(images[i].label,x+6,y+17);g.drawImage(im,x+(cell-w)/2,y+24,w,hh);});
        return c.toDataURL('image/jpeg',quality).split(',')[1];},{images,title:s.title,cols:s.cols,quality});
      bytes=Buffer.from(jpg,'base64');if(bytes.length<=2e6||quality<.5)break;quality-=.08;
    }
    if(bytes.length>2e6)throw Error('sheet > 2 MB '+s.file);
    fs.writeFileSync(path.join(out,s.file),bytes);files.push({file:s.file,bytes:bytes.length,images:s.images.length});
  }
}finally{await browser.close();}
fs.writeFileSync(path.join(out,'sheets.json'),JSON.stringify(files,null,2)+'\n');
fs.writeFileSync(path.join(out,'INDEX.html'),'<!doctype html><meta charset="utf-8"><title>INTEG2 final evidence</title><style>body{font:18px system-ui;max-width:1500px;margin:2rem auto;background:#eef0eb}img{width:100%}a{color:#17483b}</style><h1>INTEG2 final — packaged Metal acceptance</h1><p>Each sheet is at most 2 MB. Verdicts and limitations are in docs/INTEG2_REPORT.md.</p>'+files.map(f=>`<p><a href="${f.file}">${f.file}</a></p><img loading="lazy" src="${f.file}">`).join(''));
console.log('INTEG2_FINAL_SHEETS '+JSON.stringify({count:files.length,maxBytes:Math.max(...files.map(f=>f.bytes)),files:files.map(f=>f.file+':'+f.images)}));
