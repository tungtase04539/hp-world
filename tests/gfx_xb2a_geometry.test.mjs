import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleBuilding,primitiveFaces} from '../js/gfx/kits/assemble.js';
import {disjointFaces,buildBuildingChunks,canyonAO} from '../js/gfx/kits/lod0.js';
import {KIT_RENDER} from '../js/gfx/kits/render_consts.js';
import {fixture,families,catalog} from './fixtures/gfx_xb2a/inputs.mjs';
const sub=(a,b)=>a.map((v,i)=>v-b[i]),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const signed=P=>P.reduce((s,p,i)=>s+p[0]*P[(i+1)%P.length][1]-p[1]*P[(i+1)%P.length][0],0)/2;
function intersectionArea(P,Q){
 let out=P;const sign=Math.sign(signed(Q));for(let i=0;i<Q.length&&out.length>=3;i++){
  const A=Q[i],B=Q[(i+1)%Q.length],side=p=>sign*((B[0]-A[0])*(p[1]-A[1])-(B[1]-A[1])*(p[0]-A[0])),next=[];
  for(let j=0;j<out.length;j++){const a=out[j],b=out[(j+1)%out.length],u=side(a),v=side(b);if(u>=-1e-9)next.push(a);if(u>1e-9&&v<-1e-9||v>1e-9&&u<-1e-9){const t=u/(u-v);next.push(a.map((x,k)=>x+(b[k]-x)*t));}}out=next;
 }return out.length<3?0:Math.abs(signed(out));
}
test('XB2a complete facade geometry has no overlapping coplanar faces within 2mm',()=>{
 for(const family of families)for(const profile of ['T3','T1']){
  const a=assembleBuilding({...fixture(family),profile}),clean=disjointFaces([...a.faces,...a.parts.filter(p=>!p.night).flatMap(primitiveFaces)]),buckets=new Map();
  for(const face of clean.faces){const A=face.vertices[0],c=cross(sub(face.vertices[1],A),sub(face.vertices[2],A)),len=Math.hypot(...c);if(len<1e-8)continue;let n=c.map(x=>x/len);const axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs)));if(n[axis]<0)n=n.map(x=>-x);const d=dot(n,A),key=n.map(x=>Math.round(x*1e5)).join(','),axes=[0,1,2].filter(x=>x!==axis),P=face.vertices.map(p=>axes.map(i=>p[i])),bin=Math.floor(d/.002);
   for(const off of [-1,0,1])for(const old of buckets.get(key+':'+(bin+off))||[])if(Math.abs(d-old.d)<=.002+1e-8){const area=intersectionArea(P,old.P);assert.ok(area<1e-6,`${family}/${profile} coplanar area ${area}: ${face.key} / ${old.key}`);}
   const k=key+':'+bin;if(!buckets.has(k))buckets.set(k,[]);buckets.get(k).push({P,d,key:face.key});
  }
 }
});
test('XB2a canyon AO obeys low/high H/W endpoints, height, side strength and reveal factor',()=>{
 assert.equal(canyonAO(0,5,10,'front'),1);assert.equal(canyonAO(0,30,10,'front'),1-KIT_RENDER.aoMax);assert.equal(canyonAO(30,30,10,'front'),1);assert.equal(canyonAO(0,30,10,'side'),1-KIT_RENDER.aoMax*KIT_RENDER.aoSide);assert.equal(canyonAO(0,30,10,'roof'),1);assert.equal(canyonAO(0,5,10,'front',true),KIT_RENDER.revealAO);
 const b=buildBuildingChunks(fixture('tube_old'),{profile:'T3',catalog});for(const c of [b.emit,...b.chunks.filter(c=>c.kind==='cut')])assert.ok(c.colors.every(x=>x===255));
});

test('XB2a civic thin glass boxes cut actual wall openings on every profile',()=>{for(const profile of ['T3','T2','T2M','T1']){const a=assembleBuilding({...fixture('civic'),profile});assert.ok(a.walls.some(w=>w.openings.length));assert.ok(a.emit.length);}});

test('XB2a shelter uses face coverage and one-storey range, never stale part hints',()=>{
 const f=fixture('tube_old'),part=(key,x,y,module='window')=>({key,shape:'box',centre:[x,y,0],size:[1,1,.2],rot:[0,0,0],matRef:'wall',role:'front',shelter:.8,module});
 const assembly={id:f.rec.id,params:f.params,faces:[],parts:[part('covered',0,1),part('outside',4,1),part('far-below',0,-4)],emit:[],partsByTier:{},cap:1000,decisions:[]};
 const open=buildBuildingChunks({...f,assembly},{profile:'T3',catalog});assert.ok(open.chunks.every(c=>c.gfxAux.every((x,i)=>i%4!==0||x===0)),'no cover means no shelter');
 assembly.parts.push({...part('awning',0,2,'awning'),size:[2,.1,2],shelter:0});const covered=buildBuildingChunks({...f,assembly},{profile:'T3',catalog});let sheltered=0,exposed=0;
 for(const c of covered.chunks)for(let i=0;i<c.positions.length/3;i++){const x=c.positions[i*3],y=c.positions[i*3+1],v=c.gfxAux[i*4];if(x>3||y<-3){assert.equal(v,0);exposed++;}else if(y<1.6&&y>0){assert.ok(Math.abs(v-KIT_RENDER.shelter)<1e-6);sheltered++;}}
 assert.ok(sheltered>0&&exposed>0);
});
