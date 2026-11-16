import {inflateSync} from 'node:zlib';
// Screenshot PNG reader (8-bit RGB/RGBA, standard row filters), no image package.
export function readPng(buffer) {
  let at=8,width,height,channels;const chunks=[];
  while(at<buffer.length){const n=buffer.readUInt32BE(at),kind=buffer.toString('ascii',at+4,at+8),data=buffer.subarray(at+8,at+8+n);at+=12+n;
    if(kind==='IHDR'){width=data.readUInt32BE(0);height=data.readUInt32BE(4);if(data[8]!==8||![2,6].includes(data[9]))throw Error('Unsupported PNG');channels=data[9]===6?4:3;}
    if(kind==='IDAT')chunks.push(data);if(kind==='IEND')break;
  }
  const raw=inflateSync(Buffer.concat(chunks)),stride=width*channels,pixels=new Uint8Array(width*height*channels);let p=0;
  const paeth=(a,b,c)=>{const v=a+b-c,A=Math.abs(v-a),B=Math.abs(v-b),C=Math.abs(v-c);return A<=B&&A<=C?a:B<=C?b:c;};
  for(let y=0;y<height;y++){const filter=raw[p++];for(let x=0;x<stride;x++){const i=y*stride+x,a=x>=channels?pixels[i-channels]:0,b=y?pixels[i-stride]:0,c=y&&x>=channels?pixels[i-stride-channels]:0;pixels[i]=(raw[p++]+(filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c)))&255;}}
  return {width,height,channels,pixels};
}
export function rgb(image,x,y) {x=Math.max(0,Math.min(image.width-1,Math.round(x)));y=Math.max(0,Math.min(image.height-1,Math.round(y)));const i=(y*image.width+x)*image.channels;return [...image.pixels.subarray(i,i+3)];}
export function project(matrix,p,width,height) {const [x,y,z]=p,w=matrix[3]*x+matrix[7]*y+matrix[11]*z+matrix[15];return [(1+(matrix[0]*x+matrix[4]*y+matrix[8]*z+matrix[12])/w)*width/2,(1-(matrix[1]*x+matrix[5]*y+matrix[9]*z+matrix[13])/w)*height/2];}
export function compareImages(a,b) {if(a.width!==b.width||a.height!==b.height)throw Error('frame size mismatch');let sum=0,max=0,n=0;for(let y=0;y<a.height;y++)for(let x=0;x<a.width;x++)for(let k=0;k<3;k++){const d=Math.abs(a.pixels[(y*a.width+x)*a.channels+k]-b.pixels[(y*b.width+x)*b.channels+k]);sum+=d;max=Math.max(max,d);n++;}return {mean:sum/n,max,pass:sum/n<=.5&&max<=2};}
