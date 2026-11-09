// Worker-safe geometry buffers. Pool selection delegates to XB3's pure X0e-backed planner.
import PAINTS from '../../../content/gfx/kits/variant/paints.json' with {type:'json'};
import {assembleBuilding,primitiveFaces,triangulate} from './assemble.js';
import {resolveMaterial} from './dialects.js';
import {hash32} from './variant.js';
import {KIT_RENDER} from './render_consts.js';
import {NIGHT_RULES,nightRuleIndex,windowKey,windowSpec} from './night.js';
import {shopfrontData} from './shopfront.js';
// Residency pins the generated cards. Pool addresses are a separate owner boundary;
// keeping that policy outside the static geometry closure avoids a source-hash cycle.
const [{default:RESIDENCY},{createTokens,poolPlan},{stripUV}]=await Promise.all([
 import('../../../content/gfx/material_residency.json',{with:{type:'json'}}),
 import('../materials/tokens.js'),import('../materials/trim.js')
]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
const enabled=(r,p)=>!(r.renderClass==='decal'&&(p==='T0'||p==='T1'&&(r.kind==='poster'||r.use?.startsWith('ground'))));
const flatRows={glass:{uid:'flat:glass',renderClass:'glass',tok:'open.glass_window',noTex:true,tint:true},metal:{uid:'flat:metal',renderClass:'metal',tok:'metal.stainless',noTex:true,tint:true}};
const placementCache=new WeakMap();
const shopEmission=p=>p.plugin&&(p.emitNight==='backlit'||p.emitNight==='$bladeLit'&&p.shopBladeLit||p.mod==='sign_band'&&p.shape==='plane'&&p.shopFloods);
// Unpublished railing/door atlases otherwise use the almost-black glass token.
// Reuse their existing faces as unlit interior previews; authored art is opt-in.
const interiorPreview=(p,family)=>p.shape==='plane'&&(
 /balcony|balconette|loggia/.test(p.module||'')&&['cut','glass'].includes(p.material?.row?.renderClass)||
 family==='port_warehouse'&&p.matRef==='$cladMat'&&p.material?.row?.renderClass==='roof'||
 p.matRef==='f6.trim.doors');
function planner({profile,catalog,residency=RESIDENCY,capacities,caps={}}){
 const set=residency?.profiles?.[profile]?.[(caps.astc||caps.etc2)?'phone':'desktop'],skip=set?.extraMipSkip??0,rows=catalog.materials.concat(catalog.decals).filter(r=>enabled(r,profile)),pairs=new Map(),uids=new Map();
 function capacity(key){if(Number.isInteger(capacities))return capacities;if(capacities?.[key]!=null)return capacities[key]?.capacity??capacities[key];return set?.pools?.find(p=>p.key===key)?.capacity??(residency?0:1);}
 for(const r of rows){const plan=poolPlan(r,profile,catalog,skip);if(!pairs.has(plan.key))pairs.set(plan.key,plan);uids.set(r.uid,{poolKey:plan.key,kind:r.renderClass==='cut'&&!['T1','T0'].includes(profile)?'cut':r.renderClass==='decal'?'decal':r.kind==='mask'?'mask':'opaque'});}
 let flat=[...pairs.values()].find(p=>['albedo','albedoA'].includes(p.mapKind)&&capacity(p.key)>0);if(!flat)flat={key:'albedo:4x4'};
 uids.set('flat:glass',{poolKey:flat.key,kind:'opaque'});uids.set('flat:metal',{poolKey:flat.key,kind:'opaque'});return uids;
}
export function materialPlacement(uid,options){
 // Callers doing many rows should reuse the same options object.
 let cache=placementCache.get(options);if(!cache){cache=planner(options);placementCache.set(options,cache);}const p=cache.get(uid);if(!p)throw Error('Kit material unavailable '+options.profile+':'+uid);return {...p};
}
function normalOf(f){for(let i=1;i<f.vertices.length-1;i++){const n=cross(sub(f.vertices[i],f.vertices[0]),sub(f.vertices[i+1],f.vertices[0]));if(Math.hypot(...n)>1e-10)return unit(n);}return [0,1,0];}
function polygonArea(poly,axis){const axes=[0,1,2].filter(i=>i!==axis),o=poly[0];let a=0;for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length];a+=(p[axes[0]]-o[axes[0]])*(q[axes[1]]-o[axes[1]])-(q[axes[0]]-o[axes[0]])*(p[axes[1]]-o[axes[1]]);}return a/2;}
function halfClip(poly,a,b,axes,sign,inside){const out=[],side=p=>sign*((b[axes[0]]-a[axes[0]])*(p[axes[1]]-a[axes[1]])-(b[axes[1]]-a[axes[1]])*(p[axes[0]]-a[axes[0]]))*(inside?1:-1);for(let i=0;i<poly.length;i++){const p=poly[i],q=poly[(i+1)%poly.length],d=side(p),e=side(q);if(d>=-1e-9)out.push(p);if(d>1e-9&&e<-1e-9||d<-1e-9&&e>1e-9){const t=d/(d-e);out.push(p.map((v,j)=>v+(q[j]-v)*t));}}return out;}
function subtractConvex(poly,clip,axis){const axes=[0,1,2].filter(i=>i!==axis),sign=polygonArea(clip,axis)>0?1:-1,out=[];
 if(axes.some(a=>Math.min(...poly.map(p=>p[a]))>=Math.max(...clip.map(p=>p[a]))-1e-8||Math.max(...poly.map(p=>p[a]))<=Math.min(...clip.map(p=>p[a]))+1e-8))return [poly];
 let intersection=poly;for(let i=0;i<clip.length&&intersection.length>=3;i++)intersection=halfClip(intersection,clip[i],clip[(i+1)%clip.length],axes,sign,true);if(intersection.length<3||Math.abs(polygonArea(intersection,axis))<1e-8)return [poly];
 let remain=poly;
 for(let i=0;i<clip.length&&remain.length>=3;i++){const a=clip[i],b=clip[(i+1)%clip.length],outside=halfClip(remain,a,b,axes,sign,false);if(outside.length>=3&&Math.abs(polygonArea(outside,axis))>1e-8)out.push(outside);remain=halfClip(remain,a,b,axes,sign,true);}return out;
}
/** Resolve overlapping coplanar polygons by polygon subtraction, never by moving surfaces. */
export function disjointFaces(input){
 const buckets=new Map(),out=[],convex=[];let removed=0,split=0;
 // Very short surveyed edges can fold a miter ring into a concave/bow-tie quad.
 // Polygon subtraction requires convex operands. Split those rare source faces
 // first; overlapping fan pieces are then resolved by the same subtraction.
 for(const source of input){if(source.vertices.length<3)continue;const n=normalOf(source),axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis),P=source.vertices.map(v=>axes.map(i=>v[i]));let pos=false,neg=false;
  for(let i=0;i<P.length;i++){const a=P[i],b=P[(i+1)%P.length],c=P[(i+2)%P.length],turn=(b[0]-a[0])*(c[1]-b[1])-(b[1]-a[1])*(c[0]-b[0]);pos||=turn>1e-8;neg||=turn< -1e-8;}
  if(pos&&neg){let triangles;try{triangles=triangulate(P);}catch{triangles=Array.from({length:P.length-2},(_,i)=>[0,i+1,i+2]);}for(const t of triangles)convex.push({...source,vertices:t.map(i=>source.vertices[i])});split++;}else convex.push(source);
 }
 for(const source of convex){if(source.vertices.length<3)continue;const n=normalOf(source),abs=n.map(Math.abs),axis=abs.indexOf(Math.max(...abs));if(Math.abs(polygonArea(source.vertices,axis))<1e-8)continue;
  const canonical=n[axis]<0?n.map(x=>-x):n,d=dot(canonical,source.vertices[0]),nkey=canonical.map(x=>Math.round(x*100000)).join(','),bin=Math.floor(d/.002),key=nkey+':'+bin,axes=[0,1,2].filter(i=>i!==axis),cell=KIT_RENDER.coplanarGridM;
  function cells(poly){const bb=axes.map(a=>[Math.floor(Math.min(...poly.map(p=>p[a]))/cell),Math.floor(Math.max(...poly.map(p=>p[a]))/cell)]),keys=[];for(let u=bb[0][0];u<=bb[0][1];u++)for(let v=bb[1][0];v<=bb[1][1];v++)keys.push(':'+u+','+v);return keys;}
  let polys=[source.vertices];const gridKeys=cells(source.vertices),others=[...new Set([-1,0,1].flatMap(o=>gridKeys.flatMap(k=>buckets.get(nkey+':'+(bin+o)+k)||[])))].sort((a,b)=>a.order-b.order);
  for(const old of others){if(Math.abs(old.d-d)>.002+1e-8)continue;polys=polys.flatMap(poly=>subtractConvex(poly,old.vertices,axis));if(!polys.length)break;}
  if(!polys.length){removed++;continue;}
  for(const vertices of polys)out.push({...source,vertices,normal:n});
  // The union of previous coverage equals the union of their original convex
  // faces. Index each original once, rather than indexing every clipped shard:
  // subtracting those shards again both fragments geometry and multiplies work.
  const entry={vertices:source.vertices,d,order:out.length};for(const k of gridKeys){if(!buckets.has(key+k))buckets.set(key+k,[]);buckets.get(key+k).push(entry);}
 }
 return {faces:out,removed,split};
}
function paintValue(ref,raw,params){
 if(typeof ref==='string'&&/^#[a-f\d]{6}$/i.test(ref))return ref;
 if(Array.isArray(ref)&&ref.length===3)return ref;
 if(typeof ref==='string'&&ref.startsWith('$'))ref=ref.slice(1);
 const value=params[ref]??ref;if(typeof value==='string'&&/^#[a-f\d]{6}$/i.test(value))return value;
 return PAINTS.families[raw.family]?.[value]??raw.colours?.[value]??raw.colours?.[ref]??PAINTS.families[raw.family]?.[params.paint]??(typeof params.paint==='string'&&params.paint.startsWith('#')?params.paint:typeof params.palette==='string'&&params.palette.startsWith('#')?params.palette:undefined);
}
function faceUV(f,n,mode){
 const origin=f.vertices[0];let u,v;if(mode===2&&Math.abs(n[1])>.01){u=Math.hypot(n[0],n[2])>.001?unit(cross([0,1,0],n)):[1,0,0];v=unit(cross(n,u));}else{u=unit(sub(f.vertices[1],origin));v=unit(cross(n,u));}
 const uv=f.vertices.map(p=>[dot(sub(p,origin),u),dot(sub(p,origin),v)]);if(mode===3){const lo=[Math.min(...uv.map(p=>p[0])),Math.min(...uv.map(p=>p[1]))],hi=[Math.max(...uv.map(p=>p[0])),Math.max(...uv.map(p=>p[1]))];return uv.map(p=>p.map((x,i)=>(x-lo[i])/Math.max(1e-9,hi[i]-lo[i])));}return uv;
}
export function canyonAO(y,H,W,role,reveal=false){
 if(role==='roof')return 1;const r=H/Math.max(1e-6,W),a=KIT_RENDER.aoMax*Math.max(0,Math.min(1,(r-KIT_RENDER.aoRatioLow)/(KIT_RENDER.aoRatioHigh-KIT_RENDER.aoRatioLow)))*(role==='front'?1:KIT_RENDER.aoSide),ao=1-a*(1-Math.max(0,Math.min(1,y/Math.max(1e-6,H))));return ao*(reveal?KIT_RENDER.revealAO:1);
}
const typedBytes=c=>Object.values(c).reduce((s,v)=>s+(ArrayBuffer.isView(v)?v.byteLength:0),0);
function finish(b){
 const count=b.positions.length/3,indexType=count<=65535?Uint16Array:Uint32Array;
 const c={poolKey:b.poolKey,kind:b.kind,uids:b.uids,positions:new Float32Array(b.positions),normals:new Float32Array(b.normals),uvs:new Float32Array(b.uvs),colors:new Uint8Array(b.colors),gfxMat:new Uint16Array(b.gfxMat),gfxTint:new Float32Array(b.gfxTint),gfxAux:new Float32Array(b.gfxAux),kitBld:new Float32Array(b.kitBld),index:new indexType(b.index),tris:b.index.length/3,bbox:{min:b.min,max:b.max},paramGroups:b.paramGroups};
 if(b.kind==='emit'){c.kitWin=new Float32Array(b.kitWin);c.kitWinFB=new Float32Array(b.kitWinFB);c.kitNight=new Float32Array(b.kitNight);c.kitGlow=new Float32Array(b.kitGlow);c.kitFX=new Float32Array(b.kitFX);}
 c.bytes=typedBytes(c);return c;
}
function buffer(poolKey,kind){return {poolKey,kind,uids:[],positions:[],normals:[],uvs:[],colors:[],gfxMat:[],gfxTint:[],gfxAux:[],kitBld:[],index:[],kitWin:[],kitWinFB:[],kitNight:[],kitGlow:[],kitFX:[],min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity],paramGroups:[]};}
export function buildBuildingChunks(input,{profile,catalog,budget={}}){
 // Final clipping can add triangles. Spend detail against those actual counts,
 // protecting the immediately lower profile's actual retained keys.
 if(!budget.artCapChecked&&profile!=='T0'&&(['fr_villa','fr_shop','civic','highrise_new','temple'].includes(input.kitRaw.family)||input.assembly?.components)&&input.assembly?.cap!==Infinity){
  let assembly=input.assembly??assembleBuilding({...input,profile,catalog});
  const checked={...budget,countOnly:true,artCapChecked:true};
  let counts=buildBuildingChunks({...input,assembly},{profile,catalog,budget:checked});
  if(counts.capTris>counts.cap){
   const previous={T3:'T2',T2:'T2M',T2M:'T1'}[profile],protectedKeys=new Set(previous?
    buildBuildingChunks({...input,assembly:undefined},{profile:previous,catalog,budget:{...budget,countOnly:true}}).parts:[]);
   const candidates=assembly.parts.filter(p=>p.priority>0&&!p.massing&&!protectedKeys.has(p.key))
    .sort((a,b)=>b.priority-a.priority||b.key.localeCompare(a.key));
   let parts=assembly.parts.slice(),next=0;
   while(counts.capTris>counts.cap&&next<candidates.length){
    let target=counts.capTris-counts.cap+16;
    do{const part=candidates[next++];parts=parts.filter(p=>p!==part);
     target-=part.shape==='plane'?2:part.shape==='cyl'?(part.segments??12)*4:12;
    }while(target>0&&next<candidates.length);
    assembly={...assembly,parts};counts=buildBuildingChunks({...input,assembly},{profile,catalog,budget:checked});
   }
  }
  return buildBuildingChunks({...input,assembly},{profile,catalog,budget:{...budget,artCapChecked:true}});
 }

 const a=input.assembly||assembleBuilding({...input,profile,catalog}),raw=input.kitRaw,rec=input.rec,p=a.params||input.params||{},tokens=budget.countOnly?null:createTokens(catalog),placements={profile,catalog,residency:budget.residency===undefined?RESIDENCY:budget.residency,capacities:budget.capacities,caps:budget.caps||{}},groups=new Map(),missingAtlasCells=new Set(),materialChoices=new Map(),fadeIndex=rec.fadeIndex??(rec.index+1);
 if(!Number.isInteger(fadeIndex)||fadeIndex<1||fadeIndex>=4194304)throw Error('Kit fadeIndex must be in [1,4194303] (core index + 1)');
 const encoded=4*fadeIndex,offset=[(hash32(rec.id+':uv-u')&65535)/65536,(hash32(rec.id+':uv-v')&65535)/65536];
 const mainFaces=a.faces.map(f=>({...f,shell:true})),emits=[],covers=[],windowTokens=budget.windowTokens!==false||profile==='T1',openingKeys=new Set(windowTokens?a.emit.filter(p=>p.openingKey).map(p=>p.openingKey):[]);let shellTris=0,moduleTris=0;
 for(const source of a.parts){
  if(openingKeys.has(source.key)&&source.shape==='plane')continue;
  const authoredWarehouse=raw.family==='port_warehouse'&&budget.tokenFallbacks===false;
  const preview=windowTokens&&!authoredWarehouse&&interiorPreview(source,raw.family);
  const part=preview?{...source,colourRef:null,window:{
   ...windowSpec(rec.id,source.floor||0,source.bay||0,{family:raw.family}),occupancy:0,
  }}:source;
  const fs=primitiveFaces(part);
  if(!budget.countOnly&&/balcony|slab|canopy|awn/.test((part.module||'')+' '+(part.mod||'')))
   for(const f of fs){const n=normalOf(f);if(Math.abs(n[1])>KIT_RENDER.shelterNormalMin)
    covers.push({vertices:f.vertices,n,d:dot(n,f.vertices[0])});}
  // Preview faces must own their coplanar shell region before changing material.
  // Otherwise an opaque warehouse wall wins the depth tie over its grey bay.
  if(preview)mainFaces.push(...fs.map(f=>({...f,part,kind:'emit'})));
  else if(part.night||part.material?.emit||part.material?.row?.renderClass==='emit'||shopEmission(part))
   emits.push(...fs.map(f=>({...f,part,kind:'emit'})));
  else mainFaces.push(...fs);
 }
 // A whole wall/module face is sheltered when its centroid lies under the authored cover
 // and no more than one ground-storey height below it. Covers use their actual rotated polygon.
 if(!budget.countOnly)for(const f of mainFaces){f.shelter=0;if(f.role==='roof')continue;const c=f.vertices[0].map((_,i)=>f.vertices.reduce((s,v)=>s+v[i],0)/f.vertices.length);
  for(const cover of covers){const y=(cover.d-cover.n[0]*c[0]-cover.n[2]*c[2])/cover.n[1];if(y<c[1]+KIT_RENDER.seamTolerance||y-c[1]>input.lay.storeys.ground*KIT_RENDER.shelterStoreys)continue;
   let pos=false,neg=false;for(let i=0;i<cover.vertices.length;i++){const A=cover.vertices[i],B=cover.vertices[(i+1)%cover.vertices.length],s=(B[0]-A[0])*(c[2]-A[2])-(B[2]-A[2])*(c[0]-A[0]);if(s>KIT_RENDER.seamTolerance)pos=true;if(s<-KIT_RENDER.seamTolerance)neg=true;}if(!(pos&&neg)){f.shelter=KIT_RENDER.shelter;break;}
  }
 }
 for(const source of a.emit){const part=windowTokens&&source.tokenCentre?{...source,centre:source.tokenCentre}:source;emits.push(...primitiveFaces(part).map(f=>({...f,part,kind:'emit'})));}
 // D3-K sign skins are authored 1 mm in front of their backing boxes. Keep the skin
 // when removing faces within the 2 mm coplanar tolerance, leaving the backing rim.
 const sortAreas=new WeakMap(),areaOf=f=>{if(sortAreas.has(f))return sortAreas.get(f);const n=normalOf(f),axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),area=Math.abs(polygonArea(f.vertices,axis));sortAreas.set(f,area);return area;};
 // Let whole modules own their coplanar regions, then cut the independent shell
 // around them. Larger module faces first avoid fragmenting a box around a
 // cylinder cap or a small trim face; a cap audit counts the resulting triangles.
 mainFaces.sort((a,b)=>Number(b.part?.matRef==='sign')-Number(a.part?.matRef==='sign')||Number(!!b.part&&!b.shell)-Number(!!a.part&&!a.shell)||(a.part&&b.part?areaOf(b)-areaOf(a):0));
 const clean=disjointFaces(mainFaces);
 // Full-core cap audits share clipping/triangulation with upload, but allocate no
 // vertex attributes or material tables. Counts still include every emitted face.
 if(budget.countOnly){let emitTris=0;for(const f of [...clean.faces,...emits]){const n=normalOf(f),axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis),P=f.vertices.map(v=>axes.map(i=>v[i]));let triangles;try{triangles=triangulate(P);}catch(error){error.message+=' '+rec.id+' '+f.key+' '+JSON.stringify(P);throw error;}for(const t of triangles){const A=f.vertices[t[0]],B=f.vertices[t[1]],C=f.vertices[t[2]];if(Math.hypot(...cross(sub(B,A),sub(C,A)))<1e-8)continue;if(f.shell)shellTris++;else moduleTris++;if(f.kind==='emit')emitTris++;}}
  return {id:a.id,tris:shellTris+moduleTris,shellTris,moduleTris,emitTris,capTris:a.capScope==='modules'?moduleTris:shellTris+moduleTris,capScope:a.capScope||'building',cap:a.cap,parts:a.parts.map(p=>p.key),roofMethod:a.roof?.method};
 }
 function append(f,isEmit){
  const part=f.part,source=part?.plugin?shopfrontData:raw,params={...p,...part?.vars};let resolved=part?.material;
  if(!isEmit&&!resolved)resolved=resolveMaterial(f,source,params,catalog);
  const warehousePanel=raw.family==='port_warehouse'&&part?.matRef==='$cladMat'&&
   resolved?.row?.renderClass==='roof';
  const fallback=!isEmit&&budget.tokenFallbacks!==false&&(
   warehousePanel?KIT_RENDER.warehousePanelToken:
   raw.family==='port_warehouse'&&part?.matRef==='f6.container'?
    {...KIT_RENDER.warehousePanelToken,paint:part.colourRef||KIT_RENDER.interiorDark}:
   raw.family==='f12_roadside'&&KIT_RENDER.materialTokenFallbacks[f.matRef]);
  if(fallback)resolved={...resolved,uid:fallback.uid,row:catalog.materials.find(r=>r.uid===fallback.uid),reason:'token preview '+f.matRef+' ('+resolved.uid+') -> painted mid-tone '+fallback.uid};
  const row=isEmit?flatRows.glass:resolved.row,uid=isEmit?'emit':resolved.uid;if(!isEmit)materialChoices.set(uid,{uid,reason:resolved.reason});
  const placement=isEmit?{poolKey:'emit',kind:'emit'}:materialPlacement(uid,placements),key=placement.poolKey+'/'+placement.kind;
  let b=groups.get(key);if(!b){b=buffer(placement.poolKey,placement.kind);groups.set(key,b);}
  const n=normalOf(f),mode=f.mode??(row.kind==='trim'?4:row.kind==='cut'||f.cell!=null?3:f.role==='roof'?2:0),shelter=isEmit?0:f.shelter??0,aux=[shelter,mode,...offset];
  let paintHex=paintValue(f.colourRef||part?.colourRef,source,params)??fallback?.paint,tint=paintHex?tokens.tintFor(paintHex,row):[0,0,0];
  if(isEmit){const ref=f.colourRef??part?.colourRef;paintHex=ref==null?undefined:paintValue(ref,source,params);const pick=part?.vars||{},scheme=shopfrontData.signSchemes[part?.scheme||params.scheme];if(part?.plugin&&typeof part.colourRef==='string'&&part.colourRef.startsWith('$')){const token=part.colourRef.slice(1),hex=token==='bg'?scheme?.[0]:token==='fg'?scheme?.[1]:pick[token];paintHex=paintValue(hex,shopfrontData,params);}tint=paintHex?tokens.tintFor(paintHex,flatRows.glass):[0,0,0];}
  const uv=faceUV(f,n,mode);if(mode===3&&resolved?.cell!=null){const rect=budget.atlasCells?.[uid]?.[resolved.cell];if(rect)for(const point of uv){point[0]=rect[0]+point[0]*rect[2];point[1]=rect[1]+point[1]*rect[3];}else missingAtlasCells.add(uid+'/'+resolved.cell);}
  if(mode===4&&Array.isArray(row.strips)){let strip=typeof resolved?.cell==='number'?resolved.cell:row.strips.findIndex(s=>(s.id||s.name||s)===resolved?.cell);if(strip<0)strip=0;for(const point of uv)point[1]=stripUV(row,strip,point[1]);}
  const start=b.positions.length/3,mat=isEmit?0:Math.max(0,b.uids.indexOf(uid));let mi=mat;if(!isEmit&&!b.uids.includes(uid)){mi=b.uids.length;b.uids.push(uid);}
  const tuple=[uid,...tint,...aux].join('|');let pg=b.paramGroups.find(g=>g.key===tuple);if(!pg){pg={key:tuple,uid,paintHex,shelter,mode,offset:[...offset],vertices:[],triangles:[]};b.paramGroups.push(pg);}
  const rules={...NIGHT_RULES[nightRuleIndex({family:raw.family,...p})],family:raw.family,...p},win=part?.window?{...part.window}:{hash:windowKey(rec.id),floor:part?.floor||0,bay:part?.bay||0,rule:nightRuleIndex(rules),occupancy:raw.family==='f10_suburban'?p.nightOccupancy??1:1,coolShare:rules.coolShare,tvShare:rules.tvShare??KIT_RENDER.nightTV};
  const spec=part?.window||windowSpec(rec.id,part?.floor||0,part?.bay||0,{...rules,floors:rec.floors,plugin:part?.plugin,state:part?.frontState||input.state||'closed'});
  Object.assign(win,spec);let glow=part?.emitDisabled?[3,0,0,0]:win.office?[1,1,0,win.cleaning?1:0]:part?.night&&!part.plugin?[2,1,1,0]:[0,win.gain??1,0,0];
  if(part?.plugin){const interior=part.mod==='interior',secure=part.frontState==='closed'&&['shutter_perf','glass_alu'].includes(part.closure)&&!part.vars?.shutterToo;
   glow[1]=interior?KIT_RENDER.shopLuxGain[part.shopLux||1]:part.mod==='sign_band'?KIT_RENDER.shopFrontLitGain:KIT_RENDER.shopSignGain;
   if(secure&&interior)glow=[2,KIT_RENDER.shopSecurityGain,1,0];
   if(part.frontState==='closed'&&!interior&&part.shopSignNight&&/sign|led/.test(part.mod||''))glow=[2,KIT_RENDER.shopSignGain,1,0];
   if(part.matRef==='sign')glow[3]=2; // Keep the blank scheme face in daylight and when closed.
  }
  if(part?.secondary)glow[0]=-1; // Scheduled fixtures have no window curtain attenuation.
  const fx=[win.animation==='blink'&&profile!=='T1'?2:win.animation==='candle'?4:0,KIT_RENDER.nightTVHz,Math.max(...(part?.size||[1])),(hash32(rec.id+':'+part?.key+':fx')&65535)/65536];
  if(raw.family==='f10_suburban')fx[1]=KIT_RENDER.suburbanTVHz[0]+(KIT_RENDER.suburbanTVHz[1]-KIT_RENDER.suburbanTVHz[0])*(hash32(rec.id+':tv:'+part?.key)/4294967296);
  if(win.animation==='blink')fx[1]=KIT_RENDER.obstacleHz;
  if(win.animation==='leak')fx[0]=6;
  if(part?.mod==='sign_band'&&shopEmission(part))fx[0]=5;
  if(part?.plugin&&part.mod==='led_outline'&&['T3','T2','T2M'].includes(profile))fx[0]=3;
  for(let i=0;i<f.vertices.length;i++){
   const pos=f.vertices[i];b.positions.push(...pos);b.normals.push(...n);b.uvs.push(...uv[i]);const ao=isEmit||row.renderClass==='cut'?1:canyonAO(pos[1]-(rec.groundHeight??0),input.lay.eave,rec.streetWidth??(Number.isFinite(rec.frontDistance)?2*rec.frontDistance:KIT_RENDER.streetWidthFallback),f.role,f.reveal),c=Math.round(255*ao);b.colors.push(c,c,c);b.gfxMat.push(mi);b.gfxTint.push(...tint);b.gfxAux.push(...aux);b.kitBld.push(encoded);pg.vertices.push(start+i);
   if(isEmit){b.kitWin.push(win.hash);b.kitWinFB.push(win.floor,win.bay);b.kitNight.push(win.rule,win.occupancy,win.coolShare,win.tvShare);b.kitGlow.push(...glow);b.kitFX.push(...fx);}
   for(let j=0;j<3;j++){b.min[j]=Math.min(b.min[j],pos[j]);b.max[j]=Math.max(b.max[j],pos[j]);}
  }
  // Convex faces from clipping, including collinear monitor vertices: triangulate in their plane.
  const axis=n.map(Math.abs).indexOf(Math.max(...n.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis),P=f.vertices.map(v=>axes.map(i=>v[i]));
  let triangles;try{triangles=triangulate(P);}catch(error){error.message+=' '+rec.id+' '+f.key+' '+JSON.stringify(P);throw error;}
  for(const t of triangles){const A=f.vertices[t[0]],B=f.vertices[t[1]],C=f.vertices[t[2]];if(Math.hypot(...cross(sub(B,A),sub(C,A)))<1e-8)continue;const triangle=t.map(i=>start+i);if(dot(cross(sub(B,A),sub(C,A)),n)<0)[triangle[1],triangle[2]]=[triangle[2],triangle[1]];pg.triangles.push(b.index.length/3);b.index.push(...triangle);if(f.shell)shellTris++;else moduleTris++;}
 }
 for(const f of clean.faces)append(f,f.kind==='emit');for(const f of emits)append(f,true);
 const all=[...groups.values()].map(finish),chunks=all.filter(c=>c.kind!=='emit'),emit=all.find(c=>c.kind==='emit')||finish(buffer('emit','emit'));
 return {id:a.id,chunks,emit,lightGrid:a.lightGrid||[],tris:all.reduce((s,c)=>s+c.tris,0),shellTris,moduleTris,capTris:a.capScope==='modules'?moduleTris:shellTris+moduleTris,capScope:a.capScope||'building',partsByTier:a.partsByTier,cap:a.cap,bytes:all.reduce((s,c)=>s+c.bytes,0),coplanarRemoved:clean.removed,missingAtlasCells:[...missingAtlasCells].sort(),materialChoices:[...materialChoices.values()],decisions:a.decisions};
}
