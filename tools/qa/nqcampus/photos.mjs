// Private evidence only: exact MAC_ATTACH allowlist; never used by runtime.
import fs from 'node:fs';
import path from 'node:path';
import {acquireGpu,gpuChromeArgs} from '../gpulock.mjs';
import {PW_URL} from '../pw.mjs';
const E=path.resolve(process.argv[2]);
const root=path.join(process.env.MAC_ATTACH_DIR,'jobs-out/PHOTOREF_1411');
const originals=['N037','N038','N039','N040','N041','N042','N062','N065','N066','N070','N083','N104','N106','N116','N124','N187'].map(n=>n+'.jpg');
const cleaned=['4_hanh_lang_lop_hoc/N043_20261114_130855_aiclean.jpg','4_hanh_lang_lop_hoc/N049_20261114_130949_aiclean.jpg','4_hanh_lang_lop_hoc/N050_20261114_131000_aiclean.jpg','5_cau_thang_va_trong/N081_20261114_131709_aiclean.jpg','5_cau_thang_va_trong/N086_20261114_131821_aiclean.jpg','5_cau_thang_va_trong/N087_20261114_131852_aiclean.jpg','6_cong_phu_va_pho_quanh/N135_20261114_132700_aiclean.jpg'].map(n=>'truong_nq/'+n);
const photos=[...originals,...cleaned], survey=JSON.parse(fs.readFileSync(path.join(E,'survey.json')));
const release=await acquireGpu('NQCAMPUS3 private photo canvas',1200000);
let browser;
try {
  const {chromium}=await import(PW_URL);
  browser=await chromium.launch({headless:true,executablePath:process.env.CHROME_PATH,args:[...gpuChromeArgs(),'--use-angle=metal']});
  const page=await browser.newPage();
  const data=photos.map(name=>({name,url:'data:image/jpeg;base64,'+fs.readFileSync(path.join(root,name)).toString('base64')}));
  const result=await page.evaluate(async ({data,patches})=>{
    const images=new Map();for(const d of data){const im=new Image();im.src=d.url;await im.decode();images.set(d.name,im);}
    const lab=rgb=>{const c=rgb.map(v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;});
      const xyz=[(.4124564*c[0]+.3575761*c[1]+.1804375*c[2])/.95047,.2126729*c[0]+.7151522*c[1]+.072175*c[2],(.0193339*c[0]+.119192*c[1]+.9503041*c[2])/1.08883].map(v=>v>.008856?Math.cbrt(v):7.787*v+16/116);
      return [116*xyz[1]-16,500*(xyz[0]-xyz[1]),200*(xyz[1]-xyz[2])];};
    const palette={};
    for(const [name,s]of Object.entries(patches)){
      const im=images.get(s.photo),cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d',{willReadFrequently:true});g.drawImage(im,0,0);
      palette[name]={photo:s.photo,patches:s.xy.map(([x,y])=>{const px=g.getImageData(x-2,y-2,5,5).data,rgb=[0,1,2].map(c=>Array.from({length:25},(_,i)=>px[i*4+c]).sort((a,b)=>a-b)[12]);return {xy:[x,y],rgb,lab:lab(rgb),size:[5,5]};})};
    }
    const sheets=[];
    {
      const entries=Object.entries(patches),cv=document.createElement('canvas');cv.width=900;cv.height=entries.length*180;const g=cv.getContext('2d');g.fillStyle='white';g.fillRect(0,0,cv.width,cv.height);g.font='16px sans-serif';
      entries.forEach(([name,s],row)=>s.xy.forEach(([x,y],col)=>{const im=images.get(s.photo),xx=col*300,yy=row*180;g.drawImage(im,x-65,y-65,130,130,xx,yy+25,150,150);g.fillStyle='black';g.fillText(name+' '+x+','+y,xx+3,yy+19);g.strokeStyle='magenta';g.strokeRect(xx+72,yy+97,6,6);}));
      sheets.push({name:'palette-original-crops.png',url:cv.toDataURL()});
    }
    for(const [kind,names]of [['original',data.filter(d=>!d.name.includes('aiclean'))],['cleaned',data.filter(d=>d.name.includes('aiclean'))]]){
      const cv=document.createElement('canvas');cv.width=2000;cv.height=Math.ceil(names.length/4)*410;const g=cv.getContext('2d');g.fillStyle='white';g.fillRect(0,0,cv.width,cv.height);g.font='16px sans-serif';
      names.forEach((d,i)=>{const im=images.get(d.name),x=i%4*500,y=Math.floor(i/4)*410,scale=Math.min(500/im.width,375/im.height);g.drawImage(im,x,y+30,im.width*scale,im.height*scale);g.fillStyle='black';g.fillText(d.name.split('/').at(-1).slice(0,20)+(kind==='cleaned'?' AI-cleaned (small details may differ)':''),x+4,y+20);});
      sheets.push({name:kind+'-contact.png',url:cv.toDataURL()});
    }
    for(const name of ['N041.jpg','N037.jpg','N116.jpg','N124.jpg']){
      const im=images.get(name),cv=document.createElement('canvas');cv.width=im.width;cv.height=im.height;const g=cv.getContext('2d');g.drawImage(im,0,0);g.font='18px sans-serif';
      for(let x=0;x<im.width;x+=100)for(let y=0;y<im.height;y+=100){g.strokeStyle='rgba(255,0,255,.5)';g.strokeRect(x,y,100,100);g.fillStyle='#fff';g.fillRect(x,y,88,23);g.fillStyle='#000';g.fillText(x+','+y,x+2,y+18);}
      sheets.push({name:'grid-'+name.replace('.jpg','.png'),url:cv.toDataURL()});
    }
    return {palette,sheets};
  },{data,patches:survey.paletteOracles});
  fs.writeFileSync(path.join(E,'palette-original.json'),JSON.stringify({frozenBeforeBuild:true,method:'5x5 original JPEG medians; D65 CIELAB; no cleaned colour samples',classes:result.palette},null,2)+'\n');
  for(const s of result.sheets)fs.writeFileSync(path.join(E,s.name),Buffer.from(s.url.split(',')[1],'base64'));
  console.log('NQCAMPUS3_PHOTOS originals='+originals.length+' cleaned='+cleaned.length+' paletteClasses='+Object.keys(result.palette).length);
} finally {await browser?.close();release();}
