// Decode Chromium's PNG output without image processing dependencies.
import fs from 'node:fs';import path from 'node:path';import {inflateSync} from 'node:zlib';
const root='/Users/macstudio/hp-world-work/jobs-out/LAMP_SHARED',prefix=process.argv.includes('--photometry')?'photo-':'';
function png(file){
 const b=fs.readFileSync(file),parts=[];let w,h,channels;
 for(let p=8;p<b.length;){const n=b.readUInt32BE(p),type=b.toString('ascii',p+4,p+8),d=b.subarray(p+8,p+8+n);if(type==='IHDR'){w=d.readUInt32BE(0);h=d.readUInt32BE(4);if(d[8]!==8||![2,6].includes(d[9]))throw Error('PNG format');channels=d[9]===6?4:3;}if(type==='IDAT')parts.push(d);p+=12+n;}
 const bytes=inflateSync(Buffer.concat(parts)),stride=w*channels,pixels=Buffer.alloc(w*h*channels);
 for(let y=0;y<h;y++){const f=bytes[y*(stride+1)];for(let x=0;x<stride;x++){const a=x>=channels?pixels[y*stride+x-channels]:0,b=y?pixels[(y-1)*stride+x]:0,c=y&&x>=channels?pixels[(y-1)*stride+x-channels]:0;let predictor=0;if(f===1)predictor=a;if(f===2)predictor=b;if(f===3)predictor=Math.floor((a+b)/2);if(f===4){const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);predictor=pa<=pb&&pa<=pc?a:pb<=pc?b:c;}pixels[y*stride+x]=(bytes[y*(stride+1)+1+x]+predictor)&255;}}
 return {w,h,channels,pixels};
}
const lin=c=>{const v=c/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
function mean(file){const p=png(file);let total=0,n=0;for(let y=Math.floor(p.h*.68);y<Math.floor(p.h*.94);y++)for(let x=Math.floor(p.w*.3);x<Math.floor(p.w*.7);x++){const i=(y*p.w+x)*p.channels;total+=.2126*lin(p.pixels[i])+.7152*lin(p.pixels[i+1])+.0722*lin(p.pixels[i+2]);n++;}return total/n;}
const rows=[];
for(const name of fs.readdirSync(root).filter(n=>new RegExp('^'+prefix+'after-t[13]-21-.*\\.png$').test(n))){
 const before=name.replace('after-',!prefix&&name.endsWith('-owner.png')?'before-owner-':'before-');if(!fs.existsSync(path.join(root,before)))continue;
 const a=mean(path.join(root,before)),b=mean(path.join(root,name));rows.push({pose:name,before:a,after:b,ratio:b/a});
}
const summary=[1,3].map(tier=>{const r=rows.filter(r=>r.pose.includes('t'+tier+'-')&&!r.pose.includes('interchange'));return {tier,poses:r.length,meanRatio:r.reduce((s,r)=>s+r.ratio,0)/r.length,minRatio:Math.min(...r.map(r=>r.ratio))};});
fs.writeFileSync(path.join(root,'night-luminance.json'),JSON.stringify({roi:'x=30..70%, y=68..94%; linear sRGB Rec.709; identical cameras',rows,summary},null,2));console.log(summary);
