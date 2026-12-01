import test from 'node:test';
import assert from 'node:assert/strict';
import {buildBuildingChunks} from '../js/gfx/kits/lod0.js';
import {roofGeometry,edgeFrames} from '../js/gfx/kits/assemble.js';
import {layout} from '../js/gfx/kits/grammar.js';
import {fixture,catalog} from './fixtures/gfx_xb2a/inputs.mjs';

const profiles=['T3','T2','T2M','T1'];
function tower(roof='cross_gable',footprint=[[0,0],[18,0],[18,18],[0,18]]){
 const input=fixture('fr_villa',501,footprint);
 input.rec={...input.rec,area:324,width:18,frontage:18,cx:9,cz:9};
 input.params={...input.params,plan:'tower_corner',roof};
 input.lay=layout(input.rec,input.kitRaw,input.params);
 return input;
}
const sub=(a,b)=>a.map((n,i)=>n-b[i]);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
function triangles(input,profile,accept){
 const result=[];
 for(const c of buildBuildingChunks(input,{profile,catalog}).chunks)for(let i=0;i<c.index.length;i+=3){
  const ids=Array.from(c.index.slice(i,i+3));
  const p=ids.map(v=>Array.from(c.positions.slice(v*3,v*3+3)));
  const normals=ids.map(v=>Array.from(c.normals.slice(v*3,v*3+3)));
  if(accept(p,normals,cross(sub(p[1],p[0]),sub(p[2],p[0]))))result.push(p);
 }
 return result;
}

// Port of XB2aARTF's 0.025 m CPU depth raster; inputs are actual indexed faces.
function raster(triangles,axes){
 assert.ok(triangles.length,'no outward roof triangles');
 const [u,v,d]=axes,resolution=.025,lo=[Infinity,Infinity],hi=[-Infinity,-Infinity];
 for(const t of triangles)for(const p of t)for(let k=0;k<2;k++){
  lo[k]=Math.min(lo[k],Math.floor(p[k?v:u]/resolution));
  hi[k]=Math.max(hi[k],Math.ceil(p[k?v:u]/resolution));
 }
 const width=hi[0]-lo[0],height=hi[1]-lo[1],depth=new Float32Array(width*height).fill(-Infinity);
 const orient=(a,b,x,y)=>(b[0]-a[0])*(y-a[1])-(b[1]-a[1])*(x-a[0]);
 for(const triangle of triangles){
  const t=triangle.map(p=>[p[u]/resolution,p[v]/resolution,p[d]]),area=orient(t[0],t[1],t[2][0],t[2][1]);
  if(Math.abs(area)<1e-8)continue;
  const x0=Math.max(lo[0],Math.floor(Math.min(...t.map(p=>p[0])))),x1=Math.min(hi[0]-1,Math.ceil(Math.max(...t.map(p=>p[0]))));
  const y0=Math.max(lo[1],Math.floor(Math.min(...t.map(p=>p[1])))),y1=Math.min(hi[1]-1,Math.ceil(Math.max(...t.map(p=>p[1]))));
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const a=orient(t[1],t[2],x+.5,y+.5)/area,b=orient(t[2],t[0],x+.5,y+.5)/area,c=1-a-b;
   if(a< -1e-7||b< -1e-7||c< -1e-7)continue;
   const index=(y-lo[1])*width+x-lo[0];depth[index]=Math.max(depth[index],a*t[0][2]+b*t[1][2]+c*t[2][2]);
  }
 }
 return {lo,width,height,depth,resolution};
}

for(const roof of ['hip','cross_gable'])test('XB2aR1 tower_corner '+roof+' top coverage within 0.05 m at every tier',()=>{
 for(const profile of profiles){
  const input=tower(roof),ts=triangles(input,profile,(p,n,c)=>c[1]>0&&n.every(v=>v[1]>.01)&&p.every(v=>v[1]>input.lay.eave-.01));
  const r=raster(ts,[0,2,1]);let sampled=0;
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
   const px=(r.lo[0]+x+.5)*r.resolution,pz=(r.lo[1]+y+.5)*r.resolution;
   if(px<=.05||px>=17.95||pz<=.05||pz>=17.95)continue;
   sampled++;assert.ok(Number.isFinite(r.depth[y*r.width+x]),profile+' hole at '+px+','+pz);
  }
  assert.ok(sampled>500000);
 }
});

for(const profile of profiles)test('XB2aR1 tower_corner street gable blocks sky with outward triangles: '+profile,()=>{
 const input=tower(),ts=triangles(input,profile,(p,n,c)=>c[2]<0&&n.every(v=>v[2]<-.9)&&p.every(v=>Math.abs(v[2])<.01));
 const r=raster(ts,[0,1,2]),rise=9*Math.tan(input.params.roofPitch*Math.PI/180);let sampled=0;
 for(let x=.1;x<17.9;x+=.05){
  const top=input.lay.eave+.08+rise*(1-Math.abs(x-9)/9);
  for(let y=input.lay.eave+.1;y<top-.05;y+=.05){
   const column=Math.floor(x/r.resolution)-r.lo[0],row=Math.floor(y/r.resolution)-r.lo[1];
   sampled++;assert.ok(column>=0&&column<r.width&&row>=0&&row<r.height&&Number.isFinite(r.depth[row*r.width+column]),profile+' exposed sky at '+x+','+y);
  }
 }
 assert.ok(sampled>19000,'nonempty street-facing gable region');
});

test('XB2aR1 tower_corner roof rim faces outward for either footprint winding and rotated street frames',()=>{
 for(const reverse of [false,true])for(const angle of [0,.7])for(const roof of ['hip','cross_gable']){
  let P=[[0,0],[18,0],[18,18],[0,18]].map(([x,z])=>[100+x*Math.cos(angle)-z*Math.sin(angle),200+x*Math.sin(angle)+z*Math.cos(angle)]);
  if(reverse)P=P.reverse();
  const input=tower(roof,P),centre=[0,1].map(k=>P.reduce((n,p)=>n+p[k],0)/P.length);
  const frame=edgeFrames(input.rec,input.lay)[0],built=roofGeometry(input.rec,input.lay,frame,input.params,'T3');
  const rim=built.faces.filter(f=>!f.surface&&Math.abs(f.normal[1])<.01);
  assert.ok(rim.length>=4);
  for(const face of rim){
   const mid=[0,2].map(k=>face.vertices.reduce((n,p)=>n+p[k],0)/face.vertices.length);
   assert.ok(face.normal[0]*(mid[0]-centre[0])+face.normal[2]*(mid[1]-centre[1])>0,'outward rim normal');
   const geometric=cross(sub(face.vertices[1],face.vertices[0]),sub(face.vertices[2],face.vertices[0]));
   assert.ok(geometric[0]*face.normal[0]+geometric[2]*face.normal[2]>0,'front-side triangle winding');
  }
 }
});
