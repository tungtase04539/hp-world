import test from 'node:test';
import assert from 'node:assert/strict';
import {environment,synthetic,pinned,build,compare} from '../tools/qa/gfx/xb2aart_silhouette.mjs';
const env=await environment(process.env.XB2AART_ROOT??'.');

test('XB2aARTF added storey has a dark recessed volume and an independent flat roof edge',()=>{
 const original=pinned(env,synthetic(env,'fr_shop',501),{retrofit:'none'}),input=pinned(env,original,{retrofit:'added_floor'});
 for(const profile of ['T3','T2','T2M','T1']){
  const row=build(env,input,profile),component=row.assembly.components.find(c=>c.key==='added_floor');
  assert.ok(component);assert.equal(component.assembly.roof.form,'flat');
  const frame=env.streetFrame(input.rec),front=Math.min(...input.rec.footprint.map(frame.local).map(p=>p[1]));
  assert.ok(Math.min(...component.input.rec.footprint.map(frame.local).map(p=>p[1]))-front>=1);
  assert.notEqual(component.input.params.paint,original.params.paint);
  assert.ok(component.assembly.walls.some(w=>w.bottom>=component.input.lay.eave&&w.top>w.bottom));
  assert.ok(row.assembly.parts.some(p=>p.key==='massing:added_floor'));
  assert.ok(compare(build(env,original,profile).triangles,row.triangles,'front').D>.1);
 }
});

test('XB2aARTF temple roofs descend monotonically from a straight ridge and separate their skirts',()=>{
 const input=pinned(env,synthetic(env,'temple',501),{style:'chua',roof:'double',rise:3,lift:1.2,flare:.8,sag:.3});
 for(const profile of ['T3','T2','T2M','T1']){
  const rec={...input.rec,_artTiers:2},lay={...input.lay,roof:{form:'vnRoof',axis:0}},frame=env.edgeFrames(rec,lay)[0];
  const roof=env.roofGeometry(rec,lay,frame,{...input.params,_roofCutM:1.1},profile),all=roof.surfaces.flatMap(f=>f.vertices);
  const x0=Math.min(...all.map(v=>v[0])),x1=Math.max(...all.map(v=>v[0])),mid=(x0+x1)/2;
  const ridge=all.filter(v=>Math.abs(v[0]-mid)<1e-6).map(v=>v[1]);
  assert.ok(ridge.length>0);assert.ok(Math.max(...ridge)-Math.min(...ridge)<1e-6);
  const front=Math.min(...all.map(v=>v[2])),edge=all.filter(v=>Math.abs(v[2]-front)<1e-6&&v[0]>=mid-1e-6)
   .sort((a,b)=>a[0]-b[0]);
  for(let i=1;i<edge.length;i++)assert.ok(edge[i][1]<=edge[i-1][1]+1e-6);
  const skirts=env.tierRoofGeometry({rec,lay,params:input.params},profile);
  const bottom=Math.min(...skirts.faces.flatMap(f=>f.vertices.map(v=>v[1])));
  assert.ok(bottom-Math.max(...all.map(v=>v[1]))>=.049999,profile);
 }
});

// Perspective silhouette at a 110 m street camera, 320 px wide, 60 degree FOV.
// The world-space crown is projected before rasterization (one raster unit = one pixel).
function streetProjection(triangles,eave){
 const eye=[-45,1.6,100],target=[16,eave+2,-15],f=target.map((v,k)=>v-eye[k]),n=Math.hypot(...f),forward=f.map(v=>v/n);
 const right=[-forward[2],0,forward[0]],rn=Math.hypot(...right);for(let k=0;k<3;k++)right[k]/=rn;
 const up=[right[1]*forward[2]-right[2]*forward[1],right[2]*forward[0]-right[0]*forward[2],right[0]*forward[1]-right[1]*forward[0]],focal=160/Math.tan(Math.PI/6);
 const dot=(a,b)=>a.reduce((s,v,k)=>s+v*b[k],0);
 return triangles.filter(t=>t.every(p=>p[1]>=eave-.01)).map(t=>t.map(p=>{const d=p.map((v,k)=>v-eye[k]),z=dot(d,forward);return [160+dot(d,right)*focal/z,90+dot(d,up)*focal/z,-z];}));
}
test('XB2aARTF five crowns differ at a street distance and retain open frame members',()=>{
 const names=['flat_parapet','frame','fins','sloped_glass','rooftop_bar'];
 for(const seed of [500,501,502]){
  const input=pinned(env,synthetic(env,'highrise_new',seed),{corner:'solid',crownH:6}),rows=names.map(crown=>build(env,pinned(env,input,{crown})));
  for(let a=0;a<rows.length;a++)for(let b=a+1;b<rows.length;b++){
   const result=compare(streetProjection(rows[a].triangles,input.lay.eave),streetProjection(rows[b].triangles,input.lay.eave),'front',{resolution:1});
   assert.ok(result.iou<=.95,seed+'/'+names[a]+'/'+names[b]+'/'+result.iou);
  }
  const frame=rows[1].assembly.parts.filter(p=>p.key.includes('crown:frame:'));
  assert.ok(frame.some(p=>p.key.includes('mullion')));assert.ok(frame.filter(p=>p.key.includes('post')).every(p=>p.size[1]<=4));
  assert.ok(rows[2].assembly.parts.filter(p=>p.key.includes('crown:fin:')).every(p=>p.size[0]>=.5&&p.size[1]>=4&&p.size[1]<=8));
  assert.ok(rows[4].assembly.parts.some(p=>p.key.includes('bar:glass-box')));
 }
});

test('XB2aARTF temple hall rhythm and polygonal stupas retain visible tier ledges',()=>{
 for(const [flare,tiers]of [[.44,3],[.64,5],[.76,7]])for(const ridgeK of [.36,.53,.59]){
  const input=pinned(env,synthetic(env,'temple',501),{style:'chua',stupas:3,flare,ridgeK}),row=build(env,input),stupa=row.assembly.components.find(c=>c.key==='stupa:0');
  assert.ok(stupa);const keys=stupa.assembly.faces.map(f=>f.key);
  for(let tier=0;tier<tiers;tier++)assert.ok(keys.some(k=>k.includes('stupa:corbel:'+tier)),ridgeK+'/'+tier);
  assert.ok(row.assembly.parts.some(p=>p.module==='hall-bay-column'));
  assert.ok(row.assembly.composition.anchors.some(a=>a.kind==='axis'&&a.visible===false));
  assert.ok(!row.assembly.parts.some(p=>p.module==='axis'||p.shape==='line'));
 }
});

test('XB2aARTF civic segmental crown clears its host roof and corner pavilions have readable width',()=>{
 const input=pinned(env,synthetic(env,'civic',501),{style:'fr',plan:'U',pavilion:true,cornerPavilions:true,'pavilion.top':'segmental'});
 for(const profile of ['T3','T2','T2M','T1']){
  const row=build(env,input,profile),centre=row.assembly.components.find(c=>c.key==='pavilion:central'),plain=env.assembleBuilding({...input,rec:{...input.rec,_artSkip:true},profile,catalog:env.catalog});
  const hostTop=Math.max(...plain.roof.surfaces.flatMap(f=>f.vertices.map(v=>v[1]))),tops=centre.assembly.roof.surfaces.filter(f=>f.key==='pavilion:top');
  assert.ok(Math.min(...tops.flatMap(f=>f.vertices.map(v=>v[1])))-hostTop>=.049999);
  for(const c of row.assembly.components.filter(c=>c.key.startsWith('pavilion:corner:'))){const frame=env.streetFrame(c.input.rec);assert.ok(frame.width>=(input.params.bay??4)*1.49);}
 }
});
