// Small lossless crop utility for Chromium's non-interlaced, 8-bit RGB/RGBA PNGs.
// Authored here with node:zlib; no installed packages or vendored codec.
import {inflateSync,deflateSync} from 'node:zlib';
function crc32(b){let c=0xffffffff;for(const x of b){c^=x;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length,0);name.copy(out,4);data.copy(out,8);out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);return out;}
const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};
export function cropPNG(png,{x,y,width,height}){
  let header,compressed=[];for(let i=8;i<png.length;){const n=png.readUInt32BE(i),type=png.toString('ascii',i+4,i+8),data=png.subarray(i+8,i+8+n);if(type==='IHDR')header=Buffer.from(data);if(type==='IDAT')compressed.push(data);i+=12+n;}
  if(header[8]!==8||![2,6].includes(header[9])||header[12]!==0)throw new Error('Expected Chromium RGB/RGBA8 PNG');
  const w=header.readUInt32BE(0),h=header.readUInt32BE(4),bpp=header[9]===6?4:3,stride=w*bpp,raw=inflateSync(Buffer.concat(compressed)),pixels=Buffer.alloc(h*stride);
  for(let row=0;row<h;row++){
    const filter=raw[row*(stride+1)],start=row*stride;
    for(let col=0;col<stride;col++){
      const a=col>=bpp?pixels[start+col-bpp]:0,b=row?pixels[start+col-stride]:0,c=row&&col>=bpp?pixels[start+col-stride-bpp]:0;
      const predict=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):filter===4?paeth(a,b,c):NaN;
      if(!Number.isFinite(predict))throw new Error('Unsupported PNG filter');pixels[start+col]=(raw[row*(stride+1)+1+col]+predict)&255;
    }
  }
  x=Math.max(0,Math.floor(x));y=Math.max(0,Math.floor(y));width=Math.min(w-x,Math.ceil(width));height=Math.min(h-y,Math.ceil(height));
  const rows=Buffer.alloc(height*(width*bpp+1));for(let row=0;row<height;row++)pixels.copy(rows,row*(width*bpp+1)+1,((row+y)*w+x)*bpp,((row+y)*w+x+width)*bpp);
  header.writeUInt32BE(width,0);header.writeUInt32BE(height,4);
  return Buffer.concat([png.subarray(0,8),chunk('IHDR',header),chunk('IDAT',deflateSync(rows,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
