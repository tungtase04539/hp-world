import fs from 'node:fs';
import path from 'node:path';
import {readBmp} from './bitmap.mjs';
const E=path.resolve(process.argv[2]),id=process.argv[3]??'N081',im=readBmp(path.join(E,'evidence',id+'.bmp'));
const W=im.width,H=im.height,luma=new Float32Array(W*H);
for(let y=0;y<H;y++)for(let x=0;x<W;x++){const p=im.get(x,y);luma[y*W+x]=p[0]*.2126+p[1]*.7152+p[2]*.0722;}
const lum=(x,y)=>luma[Math.round(y)*W+Math.round(x)]??0;
const mask=(x,y)=>id==='N081'?x>60&&x<W-5&&y>1320-.10*(x-56)&&y<H-4:x>300&&x<1050&&y>Math.max(1125-.55*x,750+.4*(x-714))&&y<H-4;
const best=[];
for(const [lo,hi]of (id==='N081'?[[-.22,-.04],[.2,1]]:[[-2.2,-.2],[.05,.7]])){
  const rows=[];
  for(let m=lo;m<hi;m+=.002)for(let b=id==='N081'?850:400;b<(id==='N081'?1610:2700);b+=1){
    let total=0,n=0;
    for(let x=65;x<W-5;x+=8){const y=m*x+b;if(!mask(x,y))continue;const mid=(lum(x,y-.5)+lum(x,y+.5))/2,side=(lum(x,y-3)+lum(x,y+3))/2;total+=Math.max(-3,Math.min(15,side-mid));n++;}
    if(n>=18)rows.push({m,b,score:total/n,n});
  }
  rows.sort((a,b)=>b.score-a.score);const picked=[];
  for(const row of rows){if(picked.some(a=>Math.abs(a.m*550+a.b-row.m*550-row.b)<14&&Math.abs(a.m*950+a.b-row.m*950-row.b)<14))continue;picked.push(row);if(picked.length>=8)break;}
  best.push(picked);
}
const colours=[[255,0,200],[0,255,100]];
best.forEach((rows,k)=>rows.forEach((l,i)=>{im.line([0,l.b],[W-1,l.m*(W-1)+l.b],colours[k]);im.label(i+1,400+i*70,l.m*(400+i*70)+l.b-12,colours[k]);}));
im.save(path.join(E,'evidence',id+'_lines.bmp'));fs.writeFileSync(path.join(E,'evidence',id+'_lines.json'),JSON.stringify(best,null,2)+'\n');console.log(JSON.stringify(best));
