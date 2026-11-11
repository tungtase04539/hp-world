// Deliberately small PNG codec: 8-bit, non-interlaced RGB and RGBA only.
import {deflateSync,inflateSync} from 'node:zlib';

const MAGIC=Buffer.from([137,80,78,71,13,10,26,10]);
const MAX_BYTES=128*1024*1024;
const TABLE=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=TABLE[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function chunk(type,data){const name=Buffer.from(type),size=Buffer.alloc(4),crc=Buffer.alloc(4);size.writeUInt32BE(data.length);crc.writeUInt32BE(crc32(Buffer.concat([name,data])));return Buffer.concat([size,name,data,crc]);}
function dimensions(width,height,channels){if(!Number.isInteger(width)||!Number.isInteger(height)||width<1||height<1||![3,4].includes(channels)||height*(width*channels+1)>MAX_BYTES)throw Error('Unsupported PNG dimensions/RGB channels or image too large');}
const paeth=(a,b,c)=>{const p=a+b-c,pa=Math.abs(p-a),pb=Math.abs(p-b),pc=Math.abs(p-c);return pa<=pb&&pa<=pc?a:pb<=pc?b:c;};

export function decodePNG(input){
  const bytes=Buffer.isBuffer(input)?input:Buffer.from(input);
  if(bytes.length>MAX_BYTES||!bytes.subarray(0,8).equals(MAGIC))throw Error('Invalid PNG signature or size');
  let offset=8,width,height,channels,ended=false,seenData=false,closedData=false;
  const compressed=[];
  while(offset<bytes.length){
    if(offset+12>bytes.length)throw Error('Truncated PNG chunk');
    const length=bytes.readUInt32BE(offset),end=offset+12+length;
    if(end>bytes.length)throw Error('Truncated PNG chunk data');
    const name=bytes.toString('ascii',offset+4,offset+8),data=bytes.subarray(offset+8,end-4);
    if(!/^[A-Za-z]{4}$/.test(name))throw Error('Invalid PNG chunk name');
    if(crc32(bytes.subarray(offset+4,end-4))!==bytes.readUInt32BE(end-4))throw Error('PNG CRC mismatch: '+name);
    if(!width&&name!=='IHDR')throw Error('PNG IHDR must be first');
    if(name==='IHDR'){
      if(width||length!==13)throw Error('Invalid duplicate PNG IHDR');
      width=data.readUInt32BE(0);height=data.readUInt32BE(4);
      if(data[8]!==8||![2,6].includes(data[9])||data[10]!==0||data[11]!==0||data[12]!==0)throw Error('Unsupported PNG: require 8-bit non-interlaced RGB/RGBA');
      channels=data[9]===2?3:4;dimensions(width,height,channels);
    }else if(name==='IDAT'){
      if(closedData)throw Error('PNG IDAT chunks must be consecutive');
      seenData=true;compressed.push(data);
    }else if(name==='IEND'){
      if(length||!seenData||end!==bytes.length)throw Error('Invalid PNG IEND or trailing data');
      ended=true;offset=end;break;
    }else{
      if(seenData)closedData=true;
      if(name==='tRNS'||name==='acTL'||name==='fcTL'||name==='fdAT')throw Error('Unsupported PNG transparency/animation chunk');
      if(name[0]===name[0].toUpperCase()&&name!=='PLTE')throw Error('Unsupported critical PNG chunk '+name);
      if(name==='PLTE'&&(seenData||length===0||length%3||length>768))throw Error('Invalid PNG palette');
    }
    offset=end;
  }
  if(!ended)throw Error('Truncated PNG: missing IEND');
  const stride=width*channels,expected=(stride+1)*height;
  const packed=inflateSync(Buffer.concat(compressed),{maxOutputLength:expected});
  if(packed.length!==expected)throw Error('Invalid PNG scanline length');
  const data=Buffer.alloc(stride*height);
  for(let y=0;y<height;y++){
    const filter=packed[y*(stride+1)];if(filter>4)throw Error('Unsupported PNG filter');
    for(let x=0;x<stride;x++){
      const i=y*stride+x,a=x>=channels?data[i-channels]:0,b=y?data[i-stride]:0,c=y&&x>=channels?data[i-stride-channels]:0;
      const predictor=filter===0?0:filter===1?a:filter===2?b:filter===3?Math.floor((a+b)/2):paeth(a,b,c);
      data[i]=(packed[y*(stride+1)+x+1]+predictor)&255;
    }
  }
  return {width,height,channels,data};
}

export function encodePNG({width,height,channels=4,data}){
  dimensions(width,height,channels);
  if(!(data instanceof Uint8Array)||data.length!==width*height*channels)throw Error('Invalid PNG pixel buffer');
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=channels===3?2:6;
  const stride=width*channels,packed=Buffer.alloc((stride+1)*height);
  for(let y=0;y<height;y++)packed.set(data.subarray(y*stride,(y+1)*stride),y*(stride+1)+1);
  return Buffer.concat([MAGIC,chunk('IHDR',header),chunk('IDAT',deflateSync(packed,{level:9})),chunk('IEND',Buffer.alloc(0))]);
}
