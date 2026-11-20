// NQEND1: labeled contact sheets from untouched real Metal captures; no synthetic scene pixels.
import fs from 'node:fs';import path from 'node:path';import {PW_URL} from '../pw.mjs';import {gpuChromeArgs} from '../gpulock.mjs';
const out=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/NQEND_SHARED');
const {chromium}=await import(PW_URL),sheets=[];
const add=(file,title,cols,images)=>{for(const i of images)if(!fs.existsSync(path.join(out,i.file)))throw Error('missing proof '+i.file);sheets.push({file,title,cols,images});};
for(const tier of [3,1]){
 add(`A-D4-entries-T${tier}.jpg`,`NQEND1 A | D4 offices | T${tier} | before, reachable prompt, entered, exited`,4,
  ['D4-4','D4-5','D4-6'].flatMap(id=>[
   {file:`entries-before/before_t${tier}_${id}_prompt.png`,label:`BEFORE ${id}`},
   ...['prompt','inside','back'].map(step=>({file:`entries-final/final_t${tier}_${id}_${step}.png`,label:`AFTER ${id} ${step}`}))]));
 add(`B-seven-doors-T${tier}.jpg`,`NQEND1 B | T${tier} | before card / after entry / after aperture`,3,
  ['gym','P24','P25','P26','P27','A2-1','A2-2'].flatMap(id=>[{file:`entries/before_t${tier}_${id}_prompt.png`,label:`BEFORE ${id} card`},{file:`entries-final/final_t${tier}_${id}_prompt.png`,label:`AFTER ${id} entry`},{file:`details/final-T${tier}-day-door-${id}.jpg`,label:`AFTER ${id} aperture`}]));
 add(`C-corridor-T${tier}.jpg`,`NQEND1 C | production camera, real ${tier===1?'touch':'keyboard'} route | T${tier} | before / after`,4,
  [false,true].flatMap(back=>[0,1,2].flatMap(i=>['before','accepted'].map(phase=>({file:`${phase}-T${tier}-day-walk-L2-${back}-${i}.jpg`,label:`${phase==='before'?'BEFORE':'AFTER'} ${back?'back':'forward'} #${i}`})))));
 add(`D-yard-pending-T${tier}.jpg`,`NQEND1 | yard 12:00 / 21:00 | T${tier} | D night closure NOT DONE`,2,
  ['before','final'].flatMap(phase=>['day','night'].map(time=>({file:`details/${phase}-T${tier}-${time}-yard.jpg`,label:`${phase} ${time==='day'?'12:00':'21:00'}`}))));
}
add('E-frame-colour-pending.jpg','NQEND1 | identical P11/P32 camera and daylight | E colour correction NOT DONE',2,
 ['P11','P32'].flatMap(id=>[3,1].map(t=>({file:`details/final-T${t}-day-door-${id}.jpg`,label:`${id} T${t} current paint`} ))));
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH,headless:true,args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist',...gpuChromeArgs()]});const files=[];
try{const page=await browser.newPage();
  for(const s of sheets){
    const images=s.images.map(i=>({label:i.label,src:'data:'+ (i.file.endsWith('.png')?'image/png':'image/jpeg')+';base64,'+fs.readFileSync(path.join(out,i.file)).toString('base64')}));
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
fs.writeFileSync(path.join(out,'INDEX.html'),'<!doctype html><meta charset="utf-8"><title>NQEND1 A–C evidence</title><style>body{font:18px system-ui;max-width:1500px;margin:2rem auto;background:#eef0eb}img{width:100%}a{color:#17483b}</style><h1>NQEND1 A–C — packaged Metal acceptance</h1><p>Each sheet is at most 2 MB. Verdicts and limitations are in docs/NQEND1_REPORT.md.</p>'+files.map(f=>`<p><a href="${f.file}">${f.file}</a></p><img loading="lazy" src="${f.file}">`).join(''));
console.log('NQEND1_SHEETS '+JSON.stringify({count:files.length,maxBytes:Math.max(...files.map(f=>f.bytes)),files:files.map(f=>f.file+':'+f.images)}));
