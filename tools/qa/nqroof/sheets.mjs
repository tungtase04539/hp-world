// Game renders only. Run after capture.mjs; Canvas2D assembly uses no GPU.
import fs from 'node:fs';
import path from 'node:path';
import {PW_URL} from '../pw.mjs';
const out=path.resolve(process.argv[2]||'/Users/macstudio/hp-world-work/jobs-out/ROOF_SHARED'),label=process.argv[3]||'after',priorLabel=process.argv[4]||'before';
const before=JSON.parse(fs.readFileSync(path.join(out,'capture_'+priorLabel+'.json'))),after=JSON.parse(fs.readFileSync(path.join(out,'capture_'+label+'.json')));
const {chromium}=await import(PW_URL);
const browser=await chromium.launch({executablePath:process.env.CHROME_PATH||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',headless:true,args:['--disable-gpu']});
const files=[];
try{
  const page=await browser.newPage();
  for(const run of after.runs){
    const prior=before.runs.find(r=>r.tier===run.tier&&r.time===run.time);
    if(!run.ok||!prior?.ok)throw Error('Only clean capture pairs can form a sheet');
    for(let i=0;i<run.shots.length;i+=4){
      const rows=run.shots.slice(i,i+4).map(s=>({id:s.camera,images:[prior.shots.find(p=>p.camera===s.camera),s].map(p=>'data:image/jpeg;base64,'+fs.readFileSync(path.join(out,p.file)).toString('base64'))}));
      const image=await page.evaluate(async rows=>{
        const c=document.createElement('canvas');c.width=1280;c.height=rows.length*500;const g=c.getContext('2d');g.fillStyle='#efe9db';g.fillRect(0,0,c.width,c.height);g.fillStyle='#182d25';g.font='18px Georgia';
        for(const [i,row]of rows.entries())for(let j=0;j<2;j++){
          const im=await new Promise((resolve,reject)=>{const im=new Image();im.onload=()=>resolve(im);im.onerror=reject;im.src=row.images[j];});
          const scale=Math.min(630/im.width,460/im.height),w=im.width*scale,h=im.height*scale,x=j*640+(640-w)/2,y=i*500+33;
          g.fillText(row.id+' - '+(j?'Sau / After':'Truoc / Before'),j*640+12,i*500+24);g.drawImage(im,x,y,w,h);
        }return c.toDataURL('image/jpeg',.84).split(',')[1];
      },rows);
      const file=label+'_sheet_T'+run.tier+'_'+run.time+'_'+String(i/4+1).padStart(2,'0')+'.jpg',bytes=Buffer.from(image,'base64');
      if(bytes.length>2e6)throw Error('sheet exceeds 2 MB');fs.writeFileSync(path.join(out,file),bytes);files.push(file);
    }
  }
}finally{await browser.close();}
const old=fs.existsSync(path.join(out,'sheets.json'))?JSON.parse(fs.readFileSync(path.join(out,'sheets.json'))):{};old[label]=files;
fs.writeFileSync(path.join(out,'sheets.json'),JSON.stringify(old,null,2)+'\n');
fs.writeFileSync(path.join(out,'INDEX.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>NQROOF1 - Truoc / Sau</title><style>body{font:18px Georgia;background:#efe9db;color:#182d25;max-width:1000px;margin:3rem auto;padding:1rem}a{color:#275947}img{width:100%;height:auto}li{margin:.6rem 0}</style><h1>NQROOF1 - Truoc / Sau</h1><p>Game renders only. Apple Metal. PC T3 / phone T1, day / night. No owner photographs.</p>'+Object.entries(old).map(([stage,names])=>'<h2>'+stage+'</h2><ul>'+names.map(n=>'<li><a href="'+n+'">'+n+'</a></li>').join('')+'</ul>').join(''));
console.log('NQROOF1_SHEETS '+JSON.stringify({label,count:files.length,maxBytes:Math.max(...files.map(f=>fs.statSync(path.join(out,f)).size))}));

process.exit(0);
