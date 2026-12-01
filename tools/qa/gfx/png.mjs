import { inflateSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
const signature=Buffer.from([137,80,78,71,13,10,26,10]);
const bytes=input=>typeof input==='string'||input instanceof URL?readFileSync(input):Buffer.from(input);
const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
export function decodePng(input) {
  const b=bytes(input);if(!b.subarray(0,8).equals(signature))throw Error('Invalid PNG signature');
  let width,height,channels,ended=false;const parts=[];
  for(let off=8;off+12<=b.length;){const len=b.readUInt32BE(off),type=b.toString('ascii',off+4,off+8),start=off+8,end=start+len;if(end+4>b.length)throw Error('Truncated PNG');
    if(type==='IHDR'){if(len!==13)throw Error('Invalid IHDR');width=b.readUInt32BE(start);height=b.readUInt32BE(start+4);channels=b[start+9]===2?3:b[start+9]===6?4:0;
      if(!width||!height||width*height>64e6||b[start+8]!==8||!channels||b[start+10]||b[start+11]||b[start+12])throw Error('PNG requires non-interlaced 8-bit RGB/RGBA');}
    if(type==='IDAT')parts.push(b.subarray(start,end));if(type==='IEND'){ended=true;break;}off=end+4;
  }
  if(!width||!ended||!parts.length)throw Error('Incomplete PNG');
  const stride=width*channels,raw=inflateSync(Buffer.concat(parts),{maxOutputLength:(stride+1)*height});if(raw.length!==(stride+1)*height)throw Error('Invalid scanline length');
  const data=Buffer.alloc(width*height*4),rows=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++){const filter=raw[y*(stride+1)];if(filter>4)throw Error('Invalid PNG filter');
    for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?rows[i-channels]:0,b=y?rows[i-stride]:0,c=y&&x>=channels?rows[i-stride-channels]:0;
      rows[i]=(raw[y*(stride+1)+1+x]+[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][filter])&255;}
    for(let x=0;x<width;x++){const from=y*stride+x*channels,to=(y*width+x)*4;rows.copy(data,to,from,from+3);data[to+3]=channels===4?rows[from+3]:255;}
  }
  return {width,height,channels,data};
}
export function pixelStats(input) {
  const {width:w,height:h,data:d}=input.data?input:decodePng(input);let n=0,s=0,s2=0;const cols=new Set();
  // Same stride, luma, quantization and rounding as /opt/box/game-shot.mjs.
  for(let i=0;i<d.length;i+=12){const y=.299*d[i]+.587*d[i+1]+.114*d[i+2];s+=y;s2+=y*y;n++;if(cols.size<20000)cols.add(((d[i]>>3)<<10)|((d[i+1]>>3)<<5)|(d[i+2]>>3));}
  const m=s/n;return {w,h,mean:+m.toFixed(1),std:+Math.sqrt(Math.max(0,s2/n-m*m)).toFixed(1),colors:cols.size};
}
export function comparePng(a,b) {
  const A=decodePng(a),B=decodePng(b);if(A.width!==B.width||A.height!==B.height)throw Error('PNG dimensions differ');
  let diffPixels=0,maxDelta=0,x0=Infinity,y0=Infinity,x1=-1,y1=-1;
  for(let i=0;i<A.data.length;i+=4){let changed=false;for(let c=0;c<4;c++){const d=Math.abs(A.data[i+c]-B.data[i+c]);maxDelta=Math.max(maxDelta,d);changed||=d>0;}
    if(changed){diffPixels++;const p=i/4,x=p%A.width,y=Math.floor(p/A.width);x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);}}
  return {identical:diffPixels===0,diffPixels,maxDelta,bbox:diffPixels?{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1}:null};
}
