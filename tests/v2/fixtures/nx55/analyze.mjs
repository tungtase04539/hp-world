// Numeric analysis of raw, real-GPU captures. This file never launches a GPU.
import fs from 'node:fs';
import path from 'node:path';
import {deflateSync} from 'node:zlib';
import {fileURLToPath} from 'node:url';

function crc(bytes){let n=0xffffffff;for(const b of bytes){n^=b;for(let i=0;i<8;i++)n=(n>>>1)^((n&1)?0xedb88320:0);}return (n^0xffffffff)>>>0;}
function chunk(name,data){const type=Buffer.from(name),size=Buffer.alloc(4),sum=Buffer.alloc(4);size.writeUInt32BE(data.length);sum.writeUInt32BE(crc(Buffer.concat([type,data])));return Buffer.concat([size,type,data,sum]);}
function png(raw,width,height){
  const header=Buffer.alloc(13);header.writeUInt32BE(width);header.writeUInt32BE(height,4);header[8]=8;header[9]=6;
  const stride=width*4,scan=Buffer.alloc((stride+1)*height);
  for(let y=0;y<height;y++){const row=scan.subarray(y*(stride+1)+1,(y+1)*(stride+1));raw.copy(row,0,(height-1-y)*stride,(height-y)*stride);for(let i=0;i<row.length;i++)if(i%4!==3)row[i]=Math.min(255,row[i]*8);}
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(scan)),chunk('IEND',Buffer.alloc(0))]);
}
export function compareCapture(dir,a,b,{masked=true,excludeMasked=false,name='comparison',write=true}={}){
  if(a.image.width!==b.image.width||a.image.height!==b.image.height)throw Error('capture dimensions differ');
  const aa=fs.readFileSync(path.join(dir,a.image.rgba)),bb=fs.readFileSync(path.join(dir,b.image.rgba)),mask=fs.readFileSync(path.join(dir,a.mask.rgba));
  if(aa.length!==bb.length||aa.length!==mask.length||aa.length!==a.image.width*a.image.height*4)throw Error('incomplete raw capture');
  const difference=Buffer.alloc(aa.length),samples=[];let sum=0,max=0,changed=0;
  // Raw mask whites follow the renderer's current exposure (148 at night,
  // 188 in rain in T1). Black occluders remain zero. A 240 cutoff loses them.
  for(let i=0;i<aa.length;i+=4){difference[i+3]=255;const inside=Math.min(mask[i],mask[i+1],mask[i+2])>8;if(masked&&(excludeMasked?inside:!inside))continue;
    let d=0;for(let c=0;c<3;c++){const v=Math.abs(aa[i+c]-bb[i+c]);difference[i+c]=v;sum+=v;d+=v;max=Math.max(max,v);}samples.push(d/3);if(d)changed++;
  }
  samples.sort((a,b)=>a-b);
  if(write){fs.writeFileSync(path.join(dir,name+'.rgba'),difference);fs.writeFileSync(path.join(dir,name+'.png'),png(difference,a.image.width,a.image.height));}
  return {pixels:samples.length,meanAbs:samples.length?sum/(samples.length*3):null,p95:samples[Math.floor(samples.length*.95)]??null,max,changed,
    ...(write?{raw:name+'.rgba',visual:name+'.png',visualGain:8}:{})};
}
export function analyze(dir,result){
  const comparisons=[],problems=[];
  for(const tier of [1,3])for(const flags of ['materials','1']){
    const find=(tree,enabled)=>result.rows.find(r=>r.tree===tree&&r.tier===tier&&r.flags===flags&&r.enabled===enabled);
    const shared=find('candidate',true),local=find('candidate',false),base=find('base',false);
    for(const state of ['day','night','rain']){
      const s=shared?.captures.find(c=>c.id===state),l=local?.captures.find(c=>c.id===state),b=base?.captures.find(c=>c.id===state),name=`T${tier}-${flags}-${state}`;
      if(!s||!l||!b){problems.push(name+': missing actual capture');continue;}
      const converted=compareCapture(dir,s,l,{name:name+'-converted-diff'}),disabledFull=compareCapture(dir,l,b,{masked:false,name:name+'-disabled-diff'});
      // NXMbF removes outdoor prototype hooks from the local metal control too.
      // Retain its full diff, but require every pixel outside metal to stay exact.
      const disabledNonMetal=compareCapture(dir,l,b,{excludeMasked:true,name:name+'-disabled-nonmetal-diff'});
      const geometry=c=>c.state.meshes.map(({name,count,vertices,indices,matrix})=>({name,count,vertices,indices,matrix}));
      const geometryEqual=JSON.stringify(geometry(l))===JSON.stringify(geometry(b));
      const cameraEqual=JSON.stringify(s.state.camera)===JSON.stringify(l.state.camera)&&JSON.stringify(l.state.camera)===JSON.stringify(b.state.camera);
      comparisons.push({tier,flags,state,converted,disabledFull,disabledNonMetal,geometryEqual,cameraEqual});
      if(!converted.pixels||converted.meanAbs>1||converted.p95>3)problems.push(name+': converted metal differs from local');
      if(disabledNonMetal.meanAbs!==0||!geometryEqual)problems.push(name+': disabled BASE non-metal look/geometry differs');
      if(!cameraEqual)problems.push(name+': fixed camera differs');
    }
  }
  return {comparisons,problems,pass:problems.length===0,source:'raw GPU captures; exposure-aware metal mask; BASE exact outside corrected local metal, no pixel rebaseline'};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const i=process.argv.indexOf('--out'),out=process.argv[i+1],dir=path.join(out,'gpu'),result=JSON.parse(fs.readFileSync(path.join(dir,'results.json'),'utf8'));
  const analysis=analyze(dir,result);fs.writeFileSync(path.join(dir,'visual-analysis.json'),JSON.stringify(analysis,null,2)+'\n');console.log(JSON.stringify(analysis));process.exitCode=analysis.pass?0:1;
}
