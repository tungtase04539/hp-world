import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {environment,synthetic,pinned,build,compare} from '../tools/qa/gfx/xb2aart_silhouette.mjs';
const env=await environment(process.env.XB2AART_ROOT??'.');
const core=env.coreInputs().inputs;
const make=(family,params,seed)=>pinned(env,synthetic(env,family,seed),params);
const projectedDistance=(p,P)=>{
 let inside=false,distance=Infinity;
 for(let i=0,j=P.length-1;i<P.length;j=i++){
  const a=P[j],b=P[i],dx=b[0]-a[0],dz=b[1]-a[1],t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dz)/(dx*dx+dz*dz)));
  if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  distance=Math.min(distance,Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dz));
 }return inside?0:distance;
};

test('XB2aART new masses clip acute/concave ground geometry to the real RB envelope',()=>{
 for(const index of [1518,1843,2746,2594,7520,9616]){
  const input=core.find(i=>i.rec.index===index),a=env.assembleBuilding({...input,profile:'T3',catalog:env.catalog});
  assert.ok(a.components?.length,'missing authored composition RB:'+index);
  for(const c of a.components)for(const f of [...c.assembly.faces.filter(f=>f.role!=='roof'),
   ...c.assembly.parts.flatMap(env.primitiveFaces)])for(const p of f.vertices)
   if(p[1]<(input.rec.groundHeight??0)+2.5)assert.ok(projectedDistance([p[0],p[2]],input.rec.footprint)<=.050001,
    'new ground geometry outside RB:'+index+'/'+f.key);
 }
});

test('XB2aART five crown silhouettes differ in the crown band on three labelled fixtures',()=>{
 const crowns=['flat_parapet','frame','fins','sloped_glass','rooftop_bar'];
 for(const seed of [500,501,502]){
  const input=make('highrise_new',{corner:'solid',crownH:6},seed),rows=crowns.map(crown=>build(env,pinned(env,input,{crown}))),band=[input.lay.eave-2,input.lay.eave+8];
  for(let a=0;a<rows.length;a++)for(let b=a+1;b<rows.length;b++)assert.ok(
   compare(rows[a].triangles,rows[b].triangles,'side',{band}).iou<=.95,seed+'/'+crowns[a]+'/'+crowns[b]);
 }
});

test('XB2aART nhat/dinh/cong have distinct compound plans on three labelled fixtures',()=>{
 for(const seed of [500,501,502]){
  // Labelled five-bay dinh fixtures use XD2-f789 §4 dimensions; the random
  // source style can be mieu, whose one-bay hall is not a dinh test fixture.
  const input=make('temple',{style:'dinh',gate:'none',pond:false,roof:'single',
   'hall.bays':5,'hall.bayW':3.2,'hall.depth':9},seed),
   plans=['nhat','dinh','cong'],rows=plans.map(plan=>build(env,pinned(env,input,{plan})));
  for(let a=0;a<rows.length;a++)for(let b=a+1;b<rows.length;b++)assert.ok(
   compare(rows[a].triangles,rows[b].triangles,'top').iou<=.9,seed+'/'+plans[a]+'/'+plans[b]);
 }
});

test('XB2aART short hall trim stays inside its bay at every profile',()=>{
 for(const params of [{style:'mieu'},{style:'dinh',gate:'none'}]){
  const input=make('temple',params,500),reference=build(env,input,'T3');
  for(const profile of ['T2','T2M','T1'])assert.ok(
   compare(reference.triangles,build(env,input,profile).triangles,'side').iou>=.95,
   params.style+'/'+profile);
 }
});

test('XB2aART civic pavilions, stair towers and red crowns attach to their occupied bar',()=>{
 const overlaps=(A,B)=>{
  const side=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
  return A.some(q=>env.pointInside(q,B))||B.some(q=>env.pointInside(q,A))||
   A.some((a,i)=>B.some((c,j)=>{
    const b=A[(i+1)%A.length],d=B[(j+1)%B.length];
    return side(a,b,c)*side(a,b,d)<0&&side(c,d,a)*side(c,d,b)<0;
   }));
 };
 for(const plan of ['L','U','H','two_blocks_link'])for(const params of [
  {style:'fr',pavilion:true},{style:'xhcn',stairTower:true,'stairTower.pos':'centre'},
  {style:'moi',roof:'crownHipRed'}]){
  const input=make('civic',{programme:'hospital',plan,...params},501),c=env.buildingMassing(input),
   key=params.style==='fr'?'pavilion:central':params.style==='xhcn'?'stairTower':'red-hip-crown',
   attachment=c.parts.find(p=>p.key===key),hosts=c.parts.filter(p=>p.key!==key);
  assert.ok(attachment,plan+'/'+key);
  assert.ok(hosts.some(h=>overlaps(attachment.polygon,h.polygon)),plan+'/'+key+' is detached');
 }
});

test('XB2aART wing, added-storey and crown retain canonical lit-window identities at LOD1',()=>{
 for(const [family,params]of [['fr_villa',{plan:'L'}],['fr_shop',{retrofit:'added_floor'}],
  ['highrise_new',{crown:'rooftop_bar',corner:'solid'}]]){
  const input=make(family,params,501);
  for(const profile of ['T3','T2M','T1']){
   const source=build(env,input,profile),far=build(env,input,profile,1),
    canonical=env.cardWindowCells(input,{profile,catalog:env.catalog,assembly:source.assembly}),
    mapped=far.built.chunks.flatMap(c=>c.cardFaces??[]).flatMap(f=>f.cells),
    id=c=>[c.hash,c.floor,c.bay,...c.night,...c.glow].join(':'),
    a=[...new Set(canonical.map(id))].sort(),b=[...new Set(mapped.map(id))].sort();
   assert.ok(a.length,family+'/'+profile+' has no windows');assert.deepEqual(b,a,family+'/'+profile);
   for(const c of canonical){
    let found=false;const e=source.built.emit;
    for(let v=0;v<e.kitWin.length;v+=4)if(e.kitWin[v]===c.hash&&e.kitWinFB[v*2]===c.floor&&e.kitWinFB[v*2+1]===c.bay&&
     c.vertices.flat().every((x,k)=>x===e.positions[v*3+k])){
     assert.deepEqual(Array.from(e.kitNight.slice(v*4,v*4+4)),c.night);found=true;break;
    }assert.ok(found,c.key+' missing from independent LOD0 upload');
   }
  }
 }
});

test('XB2aART new pure modules keep worker-safe dependencies and no ambient randomness',()=>{
 for(const name of ['massing','highrise','temple']){
  const source=fs.readFileSync(new URL('js/gfx/kits/'+name+'.js','file://'+env.root+'/'),'utf8');
  assert.ok(!/\b(?:eval|Function|Date)\s*\(|Math\.random\s*\(|\b(?:document|window)\s*\.|from\s*['"]three/.test(source),name);
 }
});

test('XB2aART mechanical screens occupy 30–60 percent of the real nonrectangular roof',()=>{
 for(const index of [2880,11342,16510,36193])for(const profile of ['T3','T2M','T1']){
  const input=core.find(i=>i.rec.index===index),a=env.assembleBuilding({...input,profile,catalog:env.catalog}),
   hostArea=a.roof.surfaces.reduce((n,f)=>n+Math.abs(env.signedArea(f.vertices.map(q=>[q[0],q[2]]))),0),
   screens=a.parts.filter(p=>p.module==='roof-screen');
  assert.ok(screens.length,index+' has no mechanical screen');
  for(const p of screens){
   const P=p.meshFaces.find(f=>f.key.endsWith(':top')).vertices.map(q=>[q[0],q[2]]),
    share=Math.abs(env.signedArea(P))/hostArea;
   assert.ok(share>=.3-1e-6&&share<=.6+1e-6,index+'/'+profile+'/'+share);
  }
 }
});
