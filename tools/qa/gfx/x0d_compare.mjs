import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

let sharpMod;
// Only the PNG helpers need the optional native dependency. Pure colour,
// raw-RGBA and shader tests can import this module in a dependency-free tree.
async function loadSharp(){
  if(sharpMod)return sharpMod;
  const {createRequire}=await import('node:module');
  try{sharpMod=createRequire(import.meta.url)('sharp');}
  catch{sharpMod=createRequire(new URL('../../../server/package.json',import.meta.url))('sharp');}
  return sharpMod;
}
export async function pngPixels(input){const sharp=await loadSharp();const {data,info}=await sharp(input).ensureAlpha().raw().toBuffer({resolveWithObject:true});return {data,width:info.width,height:info.height};}
export async function edgeCrop(A,B,file,size=128){
  const cell=16,cols=Math.ceil(A.width/cell),energy=new Float64Array(cols*Math.ceil(A.height/cell));
  for(let y=0;y<A.height;y++)for(let x=0;x<A.width;x++){
    const i=(y*A.width+x)*4;energy[Math.floor(y/cell)*cols+Math.floor(x/cell)]+=Math.abs(A.data[i]-B.data[i])+Math.abs(A.data[i+1]-B.data[i+1])+Math.abs(A.data[i+2]-B.data[i+2]);
  }
  let best=0;for(let i=1;i<energy.length;i++)if(energy[i]>energy[best])best=i;
  const width=Math.min(size,A.width),height=Math.min(size,A.height),left=Math.max(0,Math.min(A.width-width,(best%cols)*cell-width/2)),top=Math.max(0,Math.min(A.height-height,Math.floor(best/cols)*cell-height/2));
  const sharp=await loadSharp();
  const inputs=[];for(const [i,image] of [A,B].entries())inputs.push({input:await sharp(image.data,{raw:{width:image.width,height:image.height,channels:4}}).extract({left,top,width,height}).png().toBuffer(),left:i*width,top:0});
  await sharp({create:{width:width*2,height,channels:4,background:{r:0,g:0,b:0,alpha:1}}}).composite(inputs).png().toFile(file);
  return {left,top,width,height,leftPanel:'FXAA on',rightPanel:'FXAA off'};
}
const rad=Math.PI/180,deg=180/Math.PI,pow7=x=>Math.pow(x,7),hue=(b,a)=>((Math.atan2(b,a)*deg)+360)%360;
const linear=Array.from({length:256},(_,v)=>v/255<=.04045?v/255/12.92:Math.pow((v/255+.055)/1.055,2.4));
export function rgbLab(r,g,b){
  const R=linear[r],G=linear[g],B=linear[b];
  const f=x=>x>216/24389?Math.cbrt(x):(24389/27*x+16)/116;
  const x=f((.4124564*R+.3575761*G+.1804375*B)/.95047),y=f(.2126729*R+.7151522*G+.0721750*B),z=f((.0193339*R+.1191920*G+.9503041*B)/1.08883);
  return [116*y-16,500*(x-y),200*(y-z)];
}
/** CIEDE2000, unit parametric weights. Implementation follows the equations. */
export function deltaE2000(A,B){
  const [L1,a1,b1]=A,[L2,a2,b2]=B,C1=Math.hypot(a1,b1),C2=Math.hypot(a2,b2),C=(C1+C2)/2;
  const G=.5*(1-Math.sqrt(pow7(C)/(pow7(C)+pow7(25)))),ap1=(1+G)*a1,ap2=(1+G)*a2;
  const cp1=Math.hypot(ap1,b1),cp2=Math.hypot(ap2,b2),h1=cp1?hue(b1,ap1):0,h2=cp2?hue(b2,ap2):0;
  const dL=L2-L1,dC=cp2-cp1;let dh=h2-h1;
  if(!cp1||!cp2)dh=0;else if(dh>180)dh-=360;else if(dh< -180)dh+=360;
  const dH=2*Math.sqrt(cp1*cp2)*Math.sin(dh*rad/2),Lp=(L1+L2)/2,Cp=(cp1+cp2)/2;
  let hp=h1+h2;
  if(cp1&&cp2)hp=Math.abs(h1-h2)<=180?hp/2:(hp<360?(hp+360)/2:(hp-360)/2);
  const T=1-.17*Math.cos((hp-30)*rad)+.24*Math.cos(2*hp*rad)+.32*Math.cos((3*hp+6)*rad)-.20*Math.cos((4*hp-63)*rad);
  const SL=1+.015*(Lp-50)*(Lp-50)/Math.sqrt(20+(Lp-50)*(Lp-50)),SC=1+.045*Cp,SH=1+.015*Cp*T;
  const theta=30*Math.exp(-Math.pow((hp-275)/25,2)),RC=2*Math.sqrt(pow7(Cp)/(pow7(Cp)+pow7(25))),RT=-Math.sin(2*theta*rad)*RC;
  const x=dL/SL,y=dC/SC,z=dH/SH;
  return Math.sqrt(Math.max(0,x*x+y*y+z*z+RT*y*z));
}
export function comparePixels(A,B){
  if(A.width!==B.width||A.height!==B.height||A.data.length!==B.data.length)throw Error('Capture sizes differ');
  const n=A.width*A.height,errors=new Float32Array(n);let diffPixels=0,maxDelta=0,sumAbs=0,sum=0;
  for(let p=0,i=0;p<n;p++,i+=4){let changed=false;
    for(let c=0;c<4;c++){const d=Math.abs(A.data[i+c]-B.data[i+c]);changed||=d>0;maxDelta=Math.max(maxDelta,d);if(c<3)sumAbs+=d;}
    if(changed)diffPixels++;
    const e=changed?deltaE2000(rgbLab(A.data[i],A.data[i+1],A.data[i+2]),rgbLab(B.data[i],B.data[i+1],B.data[i+2])):0;errors[p]=e;sum+=e;
  }
  errors.sort();return {identical:diffPixels===0,diffPixels,pixels:n,maxDelta,meanAbs:sumAbs/(n*3),mean:sum/n,p95:errors[Math.ceil(n*.95)-1],maxDE:errors[n-1]};
}
function capture(dir,row){return {width:row.width,height:row.height,data:gunzipSync(readFileSync(join(dir,row.raw)))};}
export function compareRuns(a,b,{kind='identity'}={}){
  const A=JSON.parse(readFileSync(join(a,'summary.json'))),B=JSON.parse(readFileSync(join(b,'summary.json')));
  // Each tree has its own A/A pair. Use only measured noise, taking the
  // larger value in each metric; a quieter baseline cannot erase its peer's A/A.
  const floor=Object.fromEntries(['diffPixels','maxDelta','meanAbs','p95'].map(k=>[k,Math.max(A.aa?.[k]??0,B.aa?.[k]??0)])),rows=[];
  const shots=run=>run.shots.filter(x=>['day','night'].includes(x.kind)),key=row=>`${row.kind}/${row.id}`;
  const aShots=shots(A),bShots=shots(B),aKeys=new Set(aShots.map(key)),bKeys=new Set(bShots.map(key));
  const duplicates=list=>list.map(key).filter((k,i,all)=>all.indexOf(k)!==i);
  const coverage={missingInA:[...bKeys].filter(k=>!aKeys.has(k)),missingInB:kind==='identity'?[...aKeys].filter(k=>!bKeys.has(k)):[],
    duplicatesInA:duplicates(aShots),duplicatesInB:duplicates(bShots)};
  const complete=Object.values(coverage).every(list=>list.length===0);
  for(const row of bShots){
    const ref=A.shots.find(x=>x.id===row.id&&x.kind===row.kind);if(!ref)continue;
    const result=comparePixels(capture(a,ref),capture(b,row));
    const pass=kind==='identity'?result.diffPixels<=floor.diffPixels&&result.maxDelta<=floor.maxDelta&&result.meanAbs<=floor.meanAbs+1e-12:
      result.mean<=(kind==='t3'?.5:1)&&result.p95<=(kind==='t3'?1.5:3);
    rows.push({id:row.id,kind:row.kind,...result,pass});
  }
  // Deterministic runs must compare the same provider-idle boundary. Mixing
  // one idle snapshot with an old +3 s snapshot is not identity evidence.
  const programStage=A.deterministic||B.deterministic?'programsAtIdle':'programsAfterStart';
  const stageComplete=Array.isArray(A[programStage])&&Array.isArray(B[programStage]);
  const sha=x=>[...new Set((x[programStage]??[]).map(p=>p.sha256))].sort();
  const programIdentical=JSON.stringify(sha(A))===JSON.stringify(sha(B));
  return {a,b,kind,aaFloor:floor,programIdentical,programStage,coverage,views:rows.length,pass:complete&&rows.length>0&&rows.every(x=>x.pass)&&(kind!=='identity'||(stageComplete&&programIdentical)),rows,
    worst:rows.slice().sort((x,y)=>y.mean-x.mean).slice(0,3)};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const args=process.argv.slice(2),get=(k,d)=>{const i=args.indexOf('--'+k);return i<0?d:args[i+1];};
  const a=get('a'),b=get('b'),out=get('out');if(!a||!b)throw Error('Use --a <run> --b <run> [--kind identity|t1|t3] [--out file]');
  const result=compareRuns(a,b,{kind:get('kind','identity')});if(out)writeFileSync(out,JSON.stringify(result,null,2)+'\n');
  console.log(JSON.stringify({pass:result.pass,programIdentical:result.programIdentical,views:result.views,worst:result.worst}));process.exitCode=result.pass?0:1;
}
