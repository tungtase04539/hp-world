// Compare the actual private job implementation after every bounded resume.
// This is a synthetic proof scout, separate from full production-state tours.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {writeGzip} from './traffic_cd8_stream.mjs';

const [before,after,out]=process.argv.slice(2);
function runner(root){
 const text=fs.readFileSync(path.join(root,'js/traffic_movements.js'),'utf8');
 const start=text.indexOf('  function runJob(job){'),end=text.indexOf('  function clearCaches()',start);
 assert.ok(start>=0&&end>start);
 return Function('job','budget',`let workLeft=budget;const diagnostics=false,memo={},bodyPairs=new Map(),jobs=new Map();${text.slice(start,end)};const completed=runJob(job);return {workLeft,completed};`);
}
const runBefore=runner(before),runAfter=runner(after);
let seed=0x8c311bad;
const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
function sweep(n,mode,shift){
 const data=new Float64Array(n*6);
 let minX=Infinity,minZ=Infinity,maxX=-Infinity,maxZ=-Infinity;
 for(let i=0;i<n;i++){
  const angle=random()*Math.PI*2,x=shift+(mode===0?i*.5:random()*100),z=-shift+(mode===0?Math.sin(i*.13)*12:random()*100);
  data.set([x,z,i*.5,i*.5,Math.sin(angle),Math.cos(angle)],i*6);
  if(mode===2&&i%7===0){data[i*6+4]=0;data[i*6+5]=0;}
  minX=Math.min(minX,x);maxX=Math.max(maxX,x);minZ=Math.min(minZ,z);maxZ=Math.max(maxZ,z);
 }
 const cell=Math.max(4,Math.sqrt((maxX-minX+4)*(maxZ-minZ+4)/4096)),cols=Math.floor((maxX-minX)/cell)+1,rows=Math.floor((maxZ-minZ)/cell)+1;
 const heads=new Int32Array(cols*rows),links=new Int32Array(n);heads.fill(-1);
 for(let i=0;i<n;i++){const bin=Math.floor((data[i*6]-minX)/cell)+cols*Math.floor((data[i*6+1]-minZ)/cell);links[i]=heads[bin];heads[bin]=i;}
 return {n,data,grid:{minX,minZ,maxX,maxZ,cell,cols,rows,heads,links},junction:{x:shift,z:-shift}};
}
function job(A,B,al,bl,aw,bw){
 const front=new Uint32Array(A.n);front.fill(0xffffffff);
 const radius=(Math.hypot(al,aw)+Math.hypot(bl,bw))*1.0001+.0001;
 return {key:1,signature:new Float64Array([1,2,al,bl,aw,bw]),A,B,al,bl,aw,bw,bodyRadius2:radius*radius,front,
  i:0,j:0,candidates:new Uint32Array(B.n),count:-1,pA:-Infinity,pB:-Infinity,skipRuns:[],skipIndex:0};
}
const hash=createHash('sha256');let resumes=0,completed=0,totalCandidates=0,skipRuns=0;
const sizes=[1,2,7,31,128,257],shifts=[0,-1600,1e8,-1e12];
for(let scenario=0;scenario<96;scenario++){
 const n=sizes[scenario%sizes.length],m=sizes[Math.floor(scenario/sizes.length)%sizes.length],mode=scenario%3,shift=shifts[scenario%shifts.length];
 const A=sweep(n,mode,shift),B=sweep(m,(mode+1)%3,shift);
 const dimensions=[1+random()*3,1+random()*3,.4+random(),.4+random()];
 const a=job(A,B,...dimensions),b=job(A,B,...dimensions);
 let ra,rb;
 do{
  const budget=1+Math.floor(random()*113);ra=runBefore(a,budget);rb=runAfter(b,budget);resumes++;
  assert.equal(ra.workLeft,rb.workLeft,'remaining work');
  for(const key of ['i','j','count','pA','pB'])assert.equal(a[key],b[key],key);
  assert.deepEqual(a.front,b.front,'ordered conflict frontier');
  assert.deepEqual(a.candidates,b.candidates,'candidate order and retained contents');
  assert.deepEqual(ra.completed,rb.completed,'completed cache result');
  hash.update(JSON.stringify([scenario,budget,a.i,a.j,a.count,a.pA,a.pB,ra.workLeft]));
  if(b.skipRuns?.length)skipRuns+=b.skipRuns.length/2;
  totalCandidates+=budget-ra.workLeft;
 }while(!ra.completed);
 completed++;
}
assert.ok(skipRuns>0,'proof must exercise batched cell runs');
await writeGzip(out,{before,after,seedPolicy:'fixed LCG; normalized and zero axes; resumptions and large translations',scenarios:completed,resumes,totalCandidates,observedSkipRuns:skipRuns,proofHash:hash.digest('hex'),identical:true});
console.log(JSON.stringify({scenarios:completed,resumes,totalCandidates,observedSkipRuns:skipRuns,identical:true}));
