// Ghép pixel PNG Chromium, không thư viện ngoài; zoom nearest-neighbour, trái base/phải final.
import fs from 'node:fs';
import path from 'node:path';
import {inflateSync,deflateSync} from 'node:zlib';
const evidence=process.argv[2]||'/work/evidence/e3b',out=process.argv[3]||'/work/evidence/quality/e3b';fs.mkdirSync(out,{recursive:true});
function read(file){
  const buf=fs.readFileSync(file),parts=[];let w,h,bpp;
  for(let o=8;o<buf.length;){const n=buf.readUInt32BE(o),type=buf.toString('ascii',o+4,o+8),data=buf.subarray(o+8,o+8+n);if(type==='IHDR'){w=data.readUInt32BE(0);h=data.readUInt32BE(4);bpp=data[9]===6?4:3;if(data[8]!==8||![2,6].includes(data[9])||data[12])throw new Error('PNG format');}if(type==='IDAT')parts.push(data);o+=n+12;}
  const raw=inflateSync(Buffer.concat(parts)),bytes=Buffer.alloc(w*h*bpp),stride=w*bpp;
  const paeth=(a,b,c)=>{const p=a+b-c,da=Math.abs(p-a),db=Math.abs(p-b),dc=Math.abs(p-c);return da<=db&&da<=dc?a:db<=dc?b:c;};
  for(let y=0;y<h;y++)for(let x=0;x<stride;x++){const f=raw[y*(stride+1)],i=y*stride+x,a=x>=bpp?bytes[i-bpp]:0,b=y?bytes[i-stride]:0,c=y&&x>=bpp?bytes[i-stride-bpp]:0,p=[0,a,b,Math.floor((a+b)/2),paeth(a,b,c)][f];if(p===undefined)throw new Error('PNG filter');bytes[i]=(raw[y*(stride+1)+1+x]+p)&255;}
  const rgb=Buffer.alloc(w*h*3);for(let i=0;i<w*h;i++)for(let c=0;c<3;c++)rgb[i*3+c]=bytes[i*bpp+c];return {w,h,rgb};
}
function crc(buf){let c=0xffffffff;for(const b of buf){c^=b;for(let i=0;i<8;i++)c=(c>>>1)^((c&1)?0xedb88320:0);}return(c^0xffffffff)>>>0;}
function chunk(name,data){const out=Buffer.alloc(data.length+12);out.writeUInt32BE(data.length);out.write(name,4,4,'ascii');data.copy(out,8);out.writeUInt32BE(crc(out.subarray(4,-4)),out.length-4);return out;}
function write(file,w,h,rgb){const hdr=Buffer.alloc(13);hdr.writeUInt32BE(w);hdr.writeUInt32BE(h,4);hdr[8]=8;hdr[9]=2;const scan=Buffer.alloc(h*(w*3+1));for(let y=0;y<h;y++)rgb.copy(scan,y*(w*3+1)+1,y*w*3,(y+1)*w*3);fs.writeFileSync(file,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',hdr),chunk('IDAT',deflateSync(scan,{level:9})),chunk('IEND',Buffer.alloc(0))]));}
const crops=[];
function pair(a,b,rect,scale,file,meta){
  const A=read(a),B=read(b),[x0,y0,cw,ch]=rect,w=cw*scale*2,h=ch*scale,rgb=Buffer.alloc(w*h*3);
  for(const [n,im]of [[0,A],[1,B]])for(let y=0;y<h;y++)for(let x=0;x<cw*scale;x++){const src=((y0+Math.floor(y/scale))*im.w+x0+Math.floor(x/scale))*3,dst=(y*w+x+n*cw*scale)*3;im.rgb.copy(rgb,dst,src,src+3);}
  write(path.join(out,file),w,h,rgb);crops.push({...meta,base:a,final:b,rect,scale,interpolation:'nearest',file,left:'base',right:'final'});
}
for(const [folder,tier,hour]of [['t1',1,10],['t3',3,10],['night',3,21]]){
  const baseDir=path.join(evidence,'base-'+folder),finalDir=path.join(evidence,'final-'+folder);
  if(!fs.existsSync(path.join(finalDir,'shots.json')))continue;
  const A=JSON.parse(fs.readFileSync(path.join(baseDir,'shots.json'))),B=JSON.parse(fs.readFileSync(path.join(finalDir,'shots.json')));
  for(const after of B.shots){const before=A.shots.find(s=>s.spot===after.spot);if(!before)continue;
    if(JSON.stringify(before.teleport)!==JSON.stringify(after.teleport))throw new Error('Camera mismatch '+after.spot);
    const a=path.join(baseDir,before.file),b=path.join(finalDir,after.file),stem=`${folder}-${after.spot}`,meta={spot:after.spot,tier,hour,teleport:after.teleport};
    pair(a,b,[0,0,640,360],1,stem+'-pair.png',meta);
    if(['hospital','gate','hd-016-h000','tranphu-h180'].includes(after.spot)){
      const rect=after.spot==='hospital'?[200,35,360,260]:after.spot==='gate'?[150,170,350,150]:[160,170,320,160];
      pair(a,b,rect,2,stem+'-crop2x.png',meta);
    }
  }
}
fs.writeFileSync(path.join(out,'crops.json'),JSON.stringify(crops,null,2)+'\n');console.log(JSON.stringify({pairs:crops.filter(c=>c.scale===1).length,crops:crops.filter(c=>c.scale===2).length,out}));
