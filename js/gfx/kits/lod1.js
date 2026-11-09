// Pure chunk builders. Roof buffers delegate their material/paint/fade identity to LOD0.
import PAINTS from '../../../content/gfx/kits/variant/paints.json' with {type:'json'};
import {roofGeometry,edgeFrames,triangulate,assembleBuilding,primitiveFaces} from './assemble.js';
import {buildBuildingChunks,canyonAO} from './lod0.js';
import {cardSurfaces,cardAddress,cardTint,partyBase} from './cards.js';
import {KIT_RENDER} from './render_consts.js';
import {templeStructure} from './temple.js';
import {windowSpec,NIGHT_RULES,nightRuleIndex} from './night.js';
import {mergeCoplanarRoofFaces} from './card_roof.js';
import {clipFootprintFaces} from './massing.js';
const {paintLinear,clampLum}=await import('../materials/tokens.js');
export function emptyChunk(poolKey,kind){return {poolKey,kind,uids:[],positions:[],normals:[],uvs:[],colors:[],gfxMat:[],gfxTint:[],gfxAux:[],kitBld:[],cardLayer:[],cardUV:[],cardRect:[],cardMetric:[],kitWin:[],kitWinFB:[],kitNight:[],kitGlow:[],index:[],paramGroups:[],bbox:{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}};}
export function finishChunk(c){for(const k of ['positions','normals','uvs','gfxTint','gfxAux','kitBld','cardLayer','cardUV','cardRect','cardMetric','kitWin','kitWinFB','kitNight','kitGlow'])c[k]=new Float32Array(c[k]);c.colors=new Uint8Array(c.colors);c.gfxMat=new Uint16Array(c.gfxMat);c.index=new (c.positions.length/3>65535?Uint32Array:Uint16Array)(c.index);c.tris=c.index.length/3;c.bytes=Object.values(c).reduce((n,v)=>n+(ArrayBuffer.isView(v)?v.byteLength:0),0);return c;}
export function appendQuad(c,vertices,normal,{encoded,tint=[1,1,1],color=[255,255,255],ao,layer=0,uv=[[0,0],[1,0],[1,1],[0,1]],rect=KIT_RENDER.cardWindowRect,metric=[1,1,0,0],win,aux=[0,3,0,0]}={}){
 if(uv.length<vertices.length)uv=vertices.map((_,i)=>uv[i]??[0,0]);
 const start=c.positions.length/3,pg={key:'card:'+start,uid:c.uids[0]??'',vertices:[],triangles:[]};
 for(let i=0;i<vertices.length;i++){const v=vertices[i];c.positions.push(...v);c.normals.push(...normal);c.uvs.push(...uv[i]);c.colors.push(...(ao?Array(3).fill(Math.round(255*ao(v))):color));c.gfxMat.push(0);c.gfxTint.push(...tint);c.gfxAux.push(...aux);c.kitBld.push(encoded);c.cardLayer.push(layer);c.cardUV.push(...uv[i]);c.cardRect.push(...rect);c.cardMetric.push(...metric);c.kitWin.push(win?.hash??0);c.kitWinFB.push(win?.floor??0,win?.bay??0);c.kitNight.push(win?.rule??0,win?.occupancy??0,win?.coolShare??.55,win?.tvShare??.02);c.kitGlow.push(win?.office?1:0,1,0,win?.cleaning?1:0);pg.vertices.push(start+i);for(let a=0;a<3;a++){c.bbox.min[a]=Math.min(c.bbox.min[a],v[a]);c.bbox.max[a]=Math.max(c.bbox.max[a],v[a]);}}
 const ab=vertices[1].map((x,i)=>x-vertices[0][i]),ac=vertices[2].map((x,i)=>x-vertices[0][i]),cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],positive=cross.reduce((n,x,i)=>n+x*normal[i],0)>=0;
 const axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis);for(const t of triangulate(vertices.map(v=>axes.map(i=>v[i])))){const tri=t.map(i=>start+i);if(!positive)[tri[1],tri[2]]=[tri[2],tri[1]];pg.triangles.push(c.index.length/3);c.index.push(...tri);}c.paramGroups.push(pg);
}
export function simplifiedRoof(input,{profile,catalog,level=1}={}){
 const {rec,lay,params:p={},kitRaw}=input,frame=edgeFrames(rec,lay)[rec.frontEdge??0];
 // XB2a canonicalisation and skeleton keep pins/material layers identical. T1 has fewer curved segments.
 const roofProfile=kitRaw.family==='temple'||profile==='T0'?'T1':profile;
 const source=input.colours?null:roofProfile===profile&&input.assembly?input.assembly:assembleBuilding({...input,profile:roofProfile,catalog});
 const roof=source?.roof??roofGeometry(rec,lay,frame,p,roofProfile),texRef=p.styleRoofMat||p.roofMat||p['roof.mat']||p.roofToken||p.token||(/^mkt\.roof/.test(p.roof||'')?p.roof:null);
 const roofFaces=roof.faces.filter(f=>(level===1&&rec.type?.pins?.roof||(f.normal?.[1]??0)>-.25)&&(f.surface||level===1&&
  (['fr_villa','fr_shop','civic','highrise_new','temple'].includes(kitRaw.family)||
   Math.abs(f.normal[1])<.1&&Math.max(...f.vertices.map(v=>v[1]))-Math.min(...f.vertices.map(v=>v[1]))>KIT_RENDER.roofThickness*2)));
 if(source?.massing)roofFaces.push(...source.faces.filter(f=>f.surface&&f.role==='roof'&&Math.max(...f.vertices.map(v=>v[1]))<(rec.groundHeight??0)+lay.eave-1e-4));
 // roofSource may resolve a pinned/style material before returning the assembly.
 // Keep that face's colour too; resolving again from the caller's params can turn
 // the band into the wall paint (notably an indochine roof).
 const canonical=roofFaces.map(f=>({...f,matRef:f.matRef??'roof',texRef:f.texRef??texRef,colourRef:f.colourRef??source?.params?.roofTintTon??p.roofTintTon,role:'roof'}));
 // The roof triangulator splits planar facets at construction lines. Those
 // lines do not belong in a distant envelope. Explicit survey pins retain
 // their authored vertices; the returned canonical roof stays unchanged.
 const faces=level===1&&rec.type?.pins?.roof?canonical:mergeCoplanarRoofFaces(canonical.map(f=>({...f,_surface:f.surface,surface:true})))
  .map(({_surface,...f})=>({...f,surface:_surface}));
 const built=buildBuildingChunks({...input,assembly:{id:rec.id,params:p,faces,parts:[],emit:[],cap:Infinity,partsByTier:{}}},{profile,catalog,budget:input.budget});
 // Take XB2a's actual encoding rather than deriving a second RB-index rule.
 const donor=built.chunks.length?built:source?buildBuildingChunks({...input,assembly:source},{profile,catalog,budget:input.budget}):built;
 const encoded=donor.chunks[0]?.kitBld[0]??donor.emit?.kitBld[0];if(!Number.isFinite(encoded))throw Error('LOD0 encoding unavailable for '+rec.id+'/'+kitRaw.family);
 for(const c of built.chunks){c.kitSurface='roof';for(let i=0;i<c.kitBld.length;i++)c.kitBld[i]+=level;}
 return {chunks:built.chunks,encoded:encoded+level,roof};
}
/** Keep canonical LOD0 opening identities and positions, including shop/office/flat rules.
 * The emit-only append uses LOD0's own attribute encoder, without rebuilding its wall meshes. */
function facadeEdgeFrame(source,frames,point=source.origin){
 const ranked=frames.map(frame=>{
  let overlap=0;
  if(source.length&&source.u&&source.origin){
   const x=frame.u.reduce((n,v,i)=>n+v*(source.origin[i]-frame.origin[i]),0),
    end=x+source.length*frame.u.reduce((n,v,i)=>n+v*source.u[i],0);
   overlap=Math.max(0,Math.min(frame.length,Math.max(x,end))-Math.max(0,Math.min(x,end)));
  }
  return {frame,overlap,alignment:frame.out.reduce((n,x,i)=>n+x*source.out[i],0),
   distance:Math.abs(frame.out.reduce((n,x,i)=>n+x*(point[i]-frame.origin[i]),0))};
 }).filter(row=>row.alignment>0);
 ranked.sort((a,b)=>Math.abs(a.alignment-b.alignment)>1e-6?b.alignment-a.alignment:
  Math.abs(a.overlap-b.overlap)>1e-6?b.overlap-a.overlap:a.distance-b.distance||a.frame.edge-b.frame.edge);
 return ranked[0]?.frame;
}
export function cardWindowCells(input,{profile='T3',catalog,assembly}={}){
 if(profile==='T0')return [];
 assembly??=assembleBuilding({...input,profile,catalog});
 if(assembly.components)return assembly.components.flatMap(c=>cardWindowCells(c.input,{profile,catalog,assembly:c.assembly})
  .map(cell=>({...cell,component:c.key,componentEdge:cell.edge,edge:componentEdge(c,cell.edge)})));
 const openings=assembly.emit.filter(part=>part.openingKey);
 const {emit}=buildBuildingChunks({...input,assembly:{...assembly,faces:[],parts:[],emit:openings}},{profile,catalog,budget:input.budget});
 if(emit.positions.length!==openings.length*12)throw Error('Opening cards require canonical four-vertex planes');
 const frames=edgeFrames(input.rec,input.lay);
 return openings.map((part,i)=>{
  const vertex=i*4,frame=facadeEdgeFrame(part.frame,frames,part.centre);
  if(!frame)throw Error('Opening has no facade edge: '+part.openingKey);
  const vertices=Array.from({length:4},(_,j)=>Array.from(emit.positions.slice((vertex+j)*3,(vertex+j+1)*3)));
  // Match the float attribute domain. Keeping double projection tails makes
  // half-cell rectangles depend on a component's fractional street origin.
  const local=vertices.map(p=>[(p[0]-frame.origin[0])*frame.u[0]+(p[2]-frame.origin[2])*frame.u[2],p[1]-frame.origin[1]]
   .map(v=>Math.fround(v)||0));
  return {
   key:part.openingKey,edge:frame.edge,vertices,sourceFrame:part.frame,
   x0:Math.min(...local.map(p=>p[0])),x1:Math.max(...local.map(p=>p[0])),
   y0:Math.min(...local.map(p=>p[1])),y1:Math.max(...local.map(p=>p[1])),
   depth:vertices.reduce((sum,p)=>sum+frame.out.reduce((n,x,j)=>n+x*(p[j]-frame.origin[j]),0),0)/vertices.length,
   hash:emit.kitWin[vertex],floor:emit.kitWinFB[vertex*2],bay:emit.kitWinFB[vertex*2+1],
   night:Array.from(emit.kitNight.slice(vertex*4,vertex*4+4)),
   glow:Array.from(emit.kitGlow.slice(vertex*4,vertex*4+4)),
   tint:Array.from(emit.gfxTint.slice(vertex*3,vertex*3+3)),
   fx:Array.from(emit.kitFX.slice(vertex*4,vertex*4+4))
  };
 });
}
function componentEdge(component,edge){
 const original=component.input.rec._artOriginalEdges?.[edge];
 return original>=0?original:'component:'+component.key+':'+edge;
}
export function surfaceWindowCells(cells,s){
 const width=s.x1-s.x0,height=s.y1-s.y0;
 const snapped=v=>Math.abs(v-Math.round(v))<1e-12?Math.round(v):v;
 return cells.filter(cell=>cell.edge===s.edge&&cell.x1>s.x0+1e-6&&cell.x0<s.x1-1e-6&&cell.y1>s.y0+1e-6&&cell.y0<s.y1-1e-6).map(cell=>{
  const x0=Math.max(cell.x0,s.x0),x1=Math.min(cell.x1,s.x1),y0=Math.max(cell.y0,s.y0),y1=Math.min(cell.y1,s.y1);
  return {...cell,rect:[(x0-s.x0)/width*s.repeatU,(y0-s.y0)/height*s.repeatV,(x1-x0)/width*s.repeatU,(y1-y0)/height*s.repeatV],
   // A clipped edge cell still uses the original cell's coordinates/animation.
   // Stretching its remaining half to [0,1] changes both the slit and the hit test.
   fullRect:[(cell.x0-s.x0)/width*s.repeatU,(cell.y0-s.y0)/height*s.repeatV,
    (cell.x1-cell.x0)/width*s.repeatU,(cell.y1-cell.y0)/height*s.repeatV].map(snapped)};
 });
}
/** Flat token parts have no authored bitmap. Retain their canonical rectangles and
 * PBR response instead of shading every shutter/glass pane as the surrounding wall. */
export function cardMaterialCells(input,{profile,catalog,assembly,built}={}){
 assembly??=assembleBuilding({...input,profile,catalog});
 built??=buildBuildingChunks({...input,assembly:{...assembly,faces:[]}},{profile,catalog,budget:input.budget});
 const frames=edgeFrames(input.rec,input.lay),cells=[];
 for(const chunk of built.chunks){
  const parent=Array.from({length:chunk.positions.length/3},(_,i)=>i);
  const find=i=>parent[i]===i?i:parent[i]=find(parent[i]);
  for(let i=0;i<chunk.index.length;i+=3){const root=find(chunk.index[i]);parent[find(chunk.index[i+1])]=root;parent[find(chunk.index[i+2])]=root;}
  const groups=new Map();
  for(let v=0;v<parent.length;v++){const key=find(v),row=groups.get(key)??[];row.push(v);groups.set(key,row);}
  for(const vertices of groups.values()){
   if(vertices.length!==4)continue;
   const v=vertices[0],normal=Array.from(chunk.normals.slice(v*3,v*3+3));
   if(Math.abs(normal[1])>1e-5)continue;
   const points=vertices.map(j=>Array.from(chunk.positions.slice(j*3,j*3+3)));
   const frame=facadeEdgeFrame({out:normal},frames,points[0]);
   if(!frame||normal.reduce((n,x,j)=>n+x*frame.out[j],0)<.999)continue;
   const local=points.map(p=>[(p[0]-frame.origin[0])*frame.u[0]+(p[2]-frame.origin[2])*frame.u[2],p[1]-frame.origin[1]]);
   const uid=chunk.uids[chunk.gfxMat[v]],row=catalog.materials.find(r=>r.uid===uid),flat=uid==='flat:metal'||uid==='flat:glass';
   const token=catalog.tokens.find(t=>t.id===(uid==='flat:metal'?'metal.stainless':uid==='flat:glass'?'open.glass_window':row?.cardTokenFallback?row.tok:null));
   if(!token)continue;
   const tint=Array.from(chunk.gfxTint.slice(v*3,v*3+3)),hasTint=tint.some(x=>x!==0);
   let albedo=paintLinear(flat?token.albedo_srgb.typ:token.albedo_srgb.typ.map(x=>Math.round(x*255)/255));
   if(flat&&hasTint)albedo=tint;
   else if(row?.tint&&hasTint)albedo=albedo.map((x,i)=>x*tint[i]);
   if((flat||row?.tint)&&hasTint)albedo=clampLum(albedo,token);
   const wet=token.wet;
   cells.push({uid,edge:frame.edge,vertices:points,x0:Math.min(...local.map(p=>p[0])),x1:Math.max(...local.map(p=>p[0])),y0:Math.min(...local.map(p=>p[1])),y1:Math.max(...local.map(p=>p[1])),
    albedo,metal:row?.metalOverride??token.metalness,rough:(token.roughness[0]+token.roughness[1])/2,
    wet:[wet.albedoWetMul,wet.satWetMul,wet.roughWet,chunk.gfxAux[v*4]],
    surface:[wet.porosity,wet.darkPorosity?1:0,chunk.gfxAux[v*4],points.reduce((sum,p)=>sum+frame.out.reduce((n,x,j)=>n+x*(p[j]-frame.origin[j]),0),0)/points.length]});
  }
 }
 return cells;
}
/** Decorative signs, lamps and preview planes use the same live emit encoder as LOD0.
 * Keep them separate from the opening set used by the window-identity contract. */
export function cardDisplayCells(input,{profile,catalog,assembly,built,openings}={}){
 if(profile==='T0')return [];
 assembly??=assembleBuilding({...input,profile,catalog});
 built??=buildBuildingChunks({...input,assembly:{...assembly,faces:[]}},{profile,catalog,budget:input.budget});
 openings??=cardWindowCells(input,{profile,catalog,assembly});
 const signature=points=>points.map(p=>p.join(',')).sort().join('|');
 const known=new Set(openings.map(cell=>signature(cell.vertices))),frames=edgeFrames(input.rec,input.lay),emit=built.emit,cells=[];
 // Emit faces are independent polygons; connected indices identify each uploaded plane.
 const parent=Array.from({length:emit.positions.length/3},(_,i)=>i);
 const find=i=>parent[i]===i?i:parent[i]=find(parent[i]);
 for(let i=0;i<emit.index.length;i+=3){const root=find(emit.index[i]);parent[find(emit.index[i+1])]=root;parent[find(emit.index[i+2])]=root;}
 const groups=new Map();
 for(let v=0;v<parent.length;v++){const key=find(v),row=groups.get(key)??[];row.push(v);groups.set(key,row);}
 for(const group of groups.values()){
  if(group.length!==4)continue;
  const v=group[0],vertices=group.map(j=>Array.from(emit.positions.slice(j*3,j*3+3)));
  if(known.has(signature(vertices)))continue;
  const normal=Array.from(emit.normals.slice(v*3,v*3+3));
  if(Math.abs(normal[1])>1e-5)continue;
  const frame=facadeEdgeFrame({out:normal},frames,vertices[0]);
  if(!frame||normal.reduce((n,x,j)=>n+x*frame.out[j],0)<.999)continue;
  const local=vertices.map(p=>[(p[0]-frame.origin[0])*frame.u[0]+(p[2]-frame.origin[2])*frame.u[2],p[1]-frame.origin[1]]);
  cells.push({key:'display:'+v,edge:frame.edge,vertices,x0:Math.min(...local.map(p=>p[0])),x1:Math.max(...local.map(p=>p[0])),y0:Math.min(...local.map(p=>p[1])),y1:Math.max(...local.map(p=>p[1])),
   depth:vertices.reduce((sum,p)=>sum+frame.out.reduce((n,x,j)=>n+x*(p[j]-frame.origin[j]),0),0)/vertices.length,
   hash:emit.kitWin[v],floor:emit.kitWinFB[v*2],bay:emit.kitWinFB[v*2+1],night:Array.from(emit.kitNight.slice(v*4,v*4+4)),glow:Array.from(emit.kitGlow.slice(v*4,v*4+4)),tint:Array.from(emit.gfxTint.slice(v*3,v*3+3)),fx:Array.from(emit.kitFX.slice(v*4,v*4+4))});
 }
 return cells;
}
/** Canonical rear steps/podiums retain their actual planes. Collinear lower/upper
 * walls are one polygon; this avoids duplicating a quad at every floor. */
export function massingFaceRanges(input,assembly,edge,y0,y1){
 const mass=assembly.massing;if(!mass)return null;
 const frames=edgeFrames(input.rec,input.lay),frame=frames[edge.edge],split=mass.splitY;
 const ranges=[];
 if(split>y0)ranges.push({x0:0,x1:edge.length,y0,y1:Math.min(split,y1),offset:0});
 const polygon=mass.upperFootprint,winding=polygon.reduce((n,a,i)=>{const b=polygon[(i+1)%polygon.length];return n+a[0]*b[1]-b[0]*a[1];},0);
 for(let i=0;i<polygon.length;i++){
  const a=polygon[i],b=polygon[(i+1)%polygon.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),u=[(b[0]-a[0])/length,(b[1]-a[1])/length];
  const out=winding>0?[u[1],-u[0]]:[-u[1],u[0]];
  const midpoint=[(a[0]+b[0])/2,frame.origin[1],(a[1]+b[1])/2];
  if(facadeEdgeFrame({origin:[a[0],frame.origin[1],a[1]],u:[u[0],0,u[1]],length,
   out:[out[0],0,out[1]]},frames,midpoint)?.edge!==edge.edge)continue;
  const project=v=>(v[0]-frame.origin[0])*frame.u[0]+(v[1]-frame.origin[2])*frame.u[2];
  const x0=Math.min(project(a),project(b)),x1=Math.max(project(a),project(b));
  if(x1<0||x0>edge.length)continue;
  const offset=(a[0]-frame.origin[0])*frame.out[0]+(a[1]-frame.origin[2])*frame.out[2];
  ranges.push({x0,x1,y0:Math.max(split,y0),y1,offset,plane:{a,b,xA:project(a),xB:project(b),normal:[out[0],0,out[1]]}});
 }
 if(ranges.length===2&&Math.abs(ranges[0].offset-ranges[1].offset)<1e-5&&ranges[1].plane.normal.reduce((n,x,i)=>n+x*frame.out[i],0)>1-1e-8){
  const [lo,hi]=ranges,raw=[[lo.x0,lo.y0],[lo.x1,lo.y0],[lo.x1,lo.y1],[hi.x1,hi.y0],[hi.x1,hi.y1],[hi.x0,hi.y1],[hi.x0,hi.y0],[lo.x0,lo.y1]];
  const unique=raw.filter((p,i)=>!i||Math.hypot(p[0]-raw[i-1][0],p[1]-raw[i-1][1])>1e-6);
  const outline=unique.filter((p,i)=>{const a=unique[(i+unique.length-1)%unique.length],b=unique[(i+1)%unique.length];return Math.abs((p[0]-a[0])*(b[1]-p[1])-(p[1]-a[1])*(b[0]-p[0]))>1e-6;});
  if(outline.length>=4)return [{x0:Math.min(lo.x0,hi.x0),x1:Math.max(lo.x1,hi.x1),y0:lo.y0,y1:hi.y1,offset:lo.offset,outline}];
 }
 return ranges.filter(r=>r.y1>r.y0+1e-6);
}
/** Retain silhouettes from authored LOD0 parts, reducing rows to their outer envelope. */
export function lod1Silhouettes(input,assembly,{profile,catalog,encoded,room=Infinity}={}){
 const family=input.kitRaw.family,faces=[],parts=[],features=[];
 const addTopRows=(selected,label)=>{
  const rows=new Map();
  for(const part of selected){
   const key=(part.frame.edge??0)+':'+part.floor,row=rows.get(key)??[];
   row.push(part);rows.set(key,row);
  }
  for(const row of rows.values()){
   const frame=row[0].frame,top=row.flatMap(primitiveFaces).filter(face=>Math.abs(face.normal[1])>.4);
   if(!top.length)continue;
   const points=top.flatMap(face=>face.vertices),local=points.map(v=>[(v[0]-frame.origin[0])*frame.u[0]+(v[2]-frame.origin[2])*frame.u[2],(v[0]-frame.origin[0])*frame.out[0]+(v[2]-frame.origin[2])*frame.out[2]]);
   const x0=Math.min(...local.map(v=>v[0])),x1=Math.max(...local.map(v=>v[0])),n0=Math.min(...local.map(v=>v[1])),n1=Math.max(...local.map(v=>v[1])),y=Math.max(...points.map(v=>v[1]));
   const point=(x,n)=>[frame.origin[0]+frame.u[0]*x+frame.out[0]*n,y,frame.origin[2]+frame.u[2]*x+frame.out[2]*n];
   if(faces.length*2+2>room)continue;
   faces.push({vertices:[point(x0,n0),point(x1,n0),point(x1,n1),point(x0,n1)],normal:[0,1,0],matRef:row[0].matRef,texRef:row[0].texRef,colourRef:row[0].colourRef,role:'front',part:row[0]});
   features.push({kind:label,floor:row[0].floor,depth:n1-n0,tris:2});
  }
 };
 if(family==='tube_90s'||family==='tube_new')addTopRows(assembly.parts.filter(p=>/^balcony_/.test(p.module??'')&&p.shape==='box'&&p.size[1]<.3&&p.size[2]>=1),'balcony-row');
 const awnings=assembly.parts.filter(p=>/^awn_/.test(p.mod??'')&&(p.shape==='plane'&&Math.abs(p.rot[0])>30||p.shape==='box'&&p.size[0]>1&&p.size[1]<.1&&p.size[2]>1));
 if(awnings.length){addTopRows(awnings,'awning');parts.push(...awnings.filter(p=>p.shape==='box'));}
 if(['fr_shop','highrise_new'].includes(family)){
  addTopRows(assembly.parts.filter(p=>p.plugin&&p.matRef==='sign'&&p.shape==='box'),'blank-sign-band');
  for(const part of assembly.parts.filter(p=>p.plugin&&p.mod==='pool'))
   for(const f of primitiveFaces(part))if(Math.abs(f.normal[1])>.4)
    faces.push({...f,part:undefined,matRef:'wall',texRef:null,colourRef:KIT_RENDER.interiorDark});
 }
 if(family==='fr_shop'){
  // The card already carries every window/front. Retain the depth envelope at
  // its two ends, instead of repeating four reveal faces for each opening.
  for(const frame of edgeFrames(input.rec,input.lay)){
   const edge=input.lay.edges[frame.edge],bottom=partyBase(input,edge);
   if(bottom>=input.lay.eave)continue;
   const depth=Math.max(KIT_RENDER.wallThickness,...assembly.walls.filter(w=>w.edge===frame.edge)
    .flatMap(w=>w.openings.map(o=>o.inset??0)));
   const point=(x,y,n)=>[frame.origin[0]+frame.u[0]*x+frame.out[0]*n,frame.origin[1]+y,frame.origin[2]+frame.u[2]*x+frame.out[2]*n];
   for(const x of [0,edge.length])faces.push({vertices:[point(x,bottom,0),point(x,input.lay.eave,0),point(x,input.lay.eave,-depth),point(x,bottom,-depth)],
    normal:frame.u.map(v=>v*(x===0?-1:1)),matRef:'wall',texRef:null,colourRef:input.params.paint,role:edge.role});
  }
  parts.push(...assembly.parts.filter(p=>p.module==='retrofit'));
  // Projecting balcony slabs/solid rails retain their side silhouette, including
  // narrow party-wall lots where cards alone would collapse to a thin plane.
  for(const part of assembly.parts.filter(p=>/^(?:balcony_bay|balconette|balcony_continuous|pilaster)$/.test(p.module??''))){
   if(part.matRef==='cut')faces.push(...primitiveFaces(part).map(f=>({...f,part:undefined,matRef:'wall',texRef:null,colourRef:KIT_RENDER.interiorDark})));
   else parts.push(part);
  }
  const source=profile==='T1'?assembleBuilding({...input,profile:'T3',catalog}):assembly;
  const cornice=source.parts.filter(p=>p.module==='cornice'&&p.shape==='box'),byFrame=new Map();
  for(const part of cornice){const key=part.frame.edge,row=byFrame.get(key)??[];row.push(part);byFrame.set(key,row);}
  for(const row of byFrame.values()){
   const frame=row[0].frame,points=row.flatMap(primitiveFaces).flatMap(f=>f.vertices),local=points.map(v=>[(v[0]-frame.origin[0])*frame.u[0]+(v[2]-frame.origin[2])*frame.u[2],v[1]-frame.origin[1],(v[0]-frame.origin[0])*frame.out[0]+(v[2]-frame.origin[2])*frame.out[2]]);
   const lo=[0,1,2].map(i=>Math.min(...local.map(v=>v[i]))),hi=[0,1,2].map(i=>Math.max(...local.map(v=>v[i]))),centre=lo.map((v,i)=>(v+hi[i])/2);
   parts.push({...row[0],key:'lod1:cornice:'+frame.edge,size:lo.map((v,i)=>hi[i]-v),centre:[frame.origin[0]+frame.u[0]*centre[0]+frame.out[0]*centre[2],frame.origin[1]+centre[1],frame.origin[2]+frame.u[2]*centre[0]+frame.out[2]*centre[2]],omitBack:true});
   features.push({kind:'cornice-prism',tris:10});
  }
 }
 if(family==='highrise_new'){
  const crown=assembly.parts.filter(p=>p.module==='crown'&&!p.massing),rows=new Map();
  const masses=assembly.parts.filter(p=>p.massing||/^roof-(?:tank|antenna)/.test(p.module??''));
  parts.push(...masses);if(masses.length)features.push({kind:'crown-card-envelope',subtype:input.params.crown,tris:masses.reduce((n,p)=>n+(p.shape==='mesh'?p.meshFaces.reduce((s,f)=>s+f.vertices.length-2,0):p.shape==='cyl'?(p.segments??6)*4:12),0)});
  for(const part of crown){const key=part.frame.edge,row=rows.get(key)??[];row.push(part);rows.set(key,row);}
  for(const row of rows.values()){
   const frame=row[0].frame,points=row.flatMap(primitiveFaces).flatMap(f=>f.vertices),local=points.map(v=>[(v[0]-frame.origin[0])*frame.u[0]+(v[2]-frame.origin[2])*frame.u[2],v[1]]);
   const x0=Math.min(...local.map(v=>v[0])),x1=Math.max(...local.map(v=>v[0])),y0=Math.min(...local.map(v=>v[1])),y1=Math.max(...local.map(v=>v[1]));
   const point=(x,y)=>[frame.origin[0]+frame.u[0]*x,y,frame.origin[2]+frame.u[2]*x];
   faces.push({vertices:[point(x0,y0),point(x1,y0),point(x1,y1),point(x0,y1)],normal:frame.out,matRef:row[0].matRef,texRef:row[0].texRef,role:'front',part:row[0]});
   features.push({kind:'crown-card-envelope',tris:2});
  }
 }
 if(family==='civic'){
  const height=input.params.plinthH??0;
  if(height>0)for(const frame of edgeFrames(input.rec,input.lay)){
   const edge=input.lay.edges[frame.edge],bottom=partyBase(input,edge);
   if(bottom>=height)continue;
   const point=(x,y)=>[frame.origin[0]+frame.u[0]*x+frame.out[0]*KIT_RENDER.secondaryInset,frame.origin[1]+y,frame.origin[2]+frame.u[2]*x+frame.out[2]*KIT_RENDER.secondaryInset];
   faces.push({vertices:[point(0,bottom),point(edge.length,bottom),point(edge.length,height),point(0,height)],normal:frame.out,matRef:'stone',texRef:'civ.stone.washed',role:edge.role});
   features.push({kind:'plinth-strip',tris:2});
  }
  parts.push(...assembly.parts.filter(p=>/gallery|stair_tower|porch|win_soc_hood|cornice_fr/.test(p.module??'')&&p.shape!=='plane'));
 }
 if(family==='temple')parts.push(...assembly.parts.filter(p=>/incense_burner|stone_lantern|ridge-ornament/.test(p.module??'')));
 if(family==='port_warehouse'){
  const rows=new Map();
  for(const part of assembly.parts.filter(p=>p.module==='yard-container')){
   const key=part.key.split(':')[2],row=rows.get(key)??[];
   row.push(part);rows.set(key,row);
  }
  for(const [key,row]of rows){
   const frame=row[0].frame,points=row.flatMap(primitiveFaces).flatMap(f=>f.vertices);
   const local=points.map(v=>[(v[0]-frame.origin[0])*frame.u[0]+(v[2]-frame.origin[2])*frame.u[2],v[1]-frame.origin[1],(v[0]-frame.origin[0])*frame.out[0]+(v[2]-frame.origin[2])*frame.out[2]]);
   const lo=[0,1,2].map(i=>Math.min(...local.map(v=>v[i]))),hi=[0,1,2].map(i=>Math.max(...local.map(v=>v[i]))),centre=lo.map((v,i)=>(v+hi[i])/2);
   parts.push({...row[0],key:'lod1:container-row:'+key,size:lo.map((v,i)=>hi[i]-v),centre:[frame.origin[0]+frame.u[0]*centre[0]+frame.out[0]*centre[2],frame.origin[1]+centre[1],frame.origin[2]+frame.u[2]*centre[0]+frame.out[2]*centre[2]]});
   features.push({kind:'container-row-box',row:key,sourceBoxes:row.length,tris:12});
  }
 }
 if(family==='fr_villa'){
  parts.push(...assembly.parts.filter(p=>/^(?:porch|arcade_bay|eave|chimney)$/.test(p.module??'')&&p.shape!=='plane'));
  const source=['T1','T2M'].includes(profile)&&input.rec.parcelFootprint?assembleBuilding({...input,profile:'T3',catalog}):assembly;
  for(const part of source.parts.filter(p=>p.module==='boundary_wall'||p.module==='gate')){
   const front=primitiveFaces(part).filter(f=>f.normal.reduce((n,x,i)=>n+x*part.frame.out[i],0)>.999);
   faces.push(...front);
   if(front.length)features.push({kind:part.module==='gate'?'boundary-gate-card':'boundary-wall-card',key:part.key,tris:front.reduce((n,f)=>n+f.vertices.length-2,0)});
  }
 }
 if(family==='f12_roadside'&&['petrol','site'].includes(input.params.subkit)){
  const selected=assembly.parts.filter(part=>input.params.subkit==='site'||/^(?:canopy|fascia-|column:|island:|shop$)/.test(part.module??''));
  parts.push(...selected);
  if(input.params.subkit==='site')faces.push(...assembly.faces.filter(f=>f.role!=='roof'));
  else for(const part of assembly.emit.filter(p=>p.key==='roadside:soffit:emit'))faces.push(...primitiveFaces({...part,matRef:'f12.soffit',colourRef:null}));
  features.push({kind:'roadside-'+input.params.subkit,sourceBoxes:selected.length,tris:selected.reduce((n,p)=>n+(p.shape==='box'?12:2),0)});
 }
 if(!faces.length&&!parts.length)return {chunks:[],features};
 // Repeated gallery/window trim has already been baked into the wall card.
 // A continuous row needs only its outer box to keep side/top coverage.
 const envelopeParts=[],rows=new Map();
 for(const part of parts){
  if(part.frame&&part.size.length===3&&['box','mesh'].includes(part.shape)&&
   /^(?:gallery|win_soc_hood|cornice_fr|balcony_bay|balconette|balcony_continuous|pilaster)/.test(part.module??'')){
   // Keep slabs, rails and columns separate. The facade card carries the
   // repeated column rhythm; only the two end columns affect a row's outline.
   const key=[part.frame.edge,part.floor,part.module,part.matRef,
    part.size[0]<.5&&part.size[1]>1?'column':part.size[1]<.35?'slab':'body'].join('|');
   const row=rows.get(key)??[];row.push(part);rows.set(key,row);
  }else envelopeParts.push(part.shape==='cyl'?{...part,segments:4}:part);
 }
 for(const row of rows.values()){
  const first=row[0],fr=first.frame;
  if(first.size[0]<.5&&first.size[1]>1){
   const ordered=row.filter(p=>primitiveFaces(p).length).sort((a,b)=>
    fr.u.reduce((n,v,k)=>n+v*(a.centre[k]-b.centre[k]),0));
   if(ordered.length)envelopeParts.push(ordered[0]);
   if(ordered.length>1)envelopeParts.push(ordered.at(-1));
   continue;
  }
  const points=row.flatMap(primitiveFaces).flatMap(f=>f.vertices);
  if(!points.length)continue;
  const
   local=points.map(v=>[(v[0]-fr.origin[0])*fr.u[0]+(v[2]-fr.origin[2])*fr.u[2],v[1]-fr.origin[1],(v[0]-fr.origin[0])*fr.out[0]+(v[2]-fr.origin[2])*fr.out[2]]),
   lo=[0,1,2].map(k=>Math.min(...local.map(v=>v[k]))),hi=[0,1,2].map(k=>Math.max(...local.map(v=>v[k]))),mid=lo.map((v,k)=>(v+hi[k])/2);
  const envelope={...first,shape:'box',rot:[0,0,0],key:'lod1:row:'+first.key,size:lo.map((v,k)=>hi[k]-v),
   centre:[fr.origin[0]+fr.u[0]*mid[0]+fr.out[0]*mid[2],fr.origin[1]+mid[1],fr.origin[2]+fr.u[2]*mid[0]+fr.out[2]*mid[2]]};
  if(lo[1]<2.5&&input.rec._artPart){
   envelope.meshFaces=clipFootprintFaces(primitiveFaces(envelope),input.rec._artEnvelope??input.rec.footprint,triangulate);
   envelope.shape='mesh';
  }
  envelopeParts.push(envelope);
 }
 const built=buildBuildingChunks({...input,assembly:{...assembly,faces,parts:envelopeParts,emit:[]}},{profile,catalog,budget:input.budget});
 for(const chunk of built.chunks){chunk.kitSurface='silhouette';for(let v=0;v<chunk.kitBld.length;v++)chunk.kitBld[v]=encoded;}
 return {chunks:built.chunks,features};
}
/** One quad can address up to four existing arrays through a per-instance patch table.
 * This changes neither density nor allocation: every bank is an existing catalogue set. */
export function buildLod1Chunks(input,{profile='T3',cards,catalog}={}){
 const {rec,lay,kitRaw,params:p={}}=input,family=kitRaw.family;
 // T0 LOD0 has no parts, but sites/petrol omit generic wall cards: retain
 // their canonical minimum masses so a cleared site still has its hoarding.
 const assemblyProfile=profile==='T0'?'T1':profile;
 const assembly=input.assembly??assembleBuilding({...input,profile:assemblyProfile,catalog});
 if(assembly.components){
  const children=assembly.components.map(c=>({key:c.key,rec:c.input.rec,...buildLod1Chunks({...c.input,assembly:c.assembly},{profile,cards,catalog})}));
  for(let i=0;i<children.length;i++)for(const chunk of children[i].chunks)for(const face of chunk.cardFaces??[])
   face.cells=face.cells.map(cell=>({...cell,component:children[i].key,componentEdge:cell.edge,edge:componentEdge(assembly.components[i],cell.edge)}));
  const dressing=assembly.parts.filter(p=>p.key.startsWith('dressing:')||p.key.startsWith('yard:')||p.module==='retrofit'||
   p.module==='ac_unit'&&String(p.bay).startsWith('ac:'));
  const root=dressing.length||family==='fr_villa'&&rec.parcelFootprint?
   lod1Silhouettes(input,{...assembly,components:undefined,faces:[],parts:dressing,emit:[],cap:Infinity},
    {profile,catalog,encoded:4*(rec.fadeIndex??rec.index+1)+1}):{chunks:[],features:[]};
  const chunks=mergeLod1Cells([...children,{rec,chunks:root.chunks}],{pack:false}).map(group=>group.chunk);
  return {id:rec.id,lod:1,chunks,emit:{tris:0},walls:children.flatMap((c,i)=>c.walls.map(w=>({...w,component:c.key,componentEdge:w.edge,edge:componentEdge(assembly.components[i],w.edge)}))),
   tris:chunks.reduce((n,c)=>n+c.tris,0),bytes:chunks.reduce((n,c)=>n+c.bytes,0),roofForm:assembly.roof.form,
   features:[...children.flatMap(c=>c.features),...root.features],composition:assembly.composition,decisions:children.flatMap(c=>c.decisions)};
 }
 if(input._artPart?.structure){
  const source=templeStructure({...input,profile:'T1'},input._artPart,{roofGeometry,edgeFrames,primitiveFaces,triangulate});
  const built=buildBuildingChunks({...input,assembly:source},{profile:profile==='T0'?'T1':profile,catalog,budget:input.budget});
  for(const chunk of built.chunks)for(let v=0;v<chunk.kitBld.length;v++)chunk.kitBld[v]+=1;
  return {id:rec.id,lod:1,chunks:built.chunks,emit:{tris:0},walls:[],tris:built.chunks.reduce((n,c)=>n+c.tris,0),
   bytes:built.chunks.reduce((n,c)=>n+c.bytes,0),roofForm:source.roof.form,features:[{kind:'temple-'+input._artPart.structure}],decisions:[]};
 }
 const roof=simplifiedRoof({...input,assembly},{profile,catalog,level:1}),frames=edgeFrames(rec,lay);
 const catalogCards=cards?.schema?cards:cards?.catalog;
 if(!catalogCards)throw Error('LOD1 needs planned card metadata');
 const required=cardSurfaces(input,{catalog}),cells=cardWindowCells(input,{profile,catalog,assembly});
 // Material rectangles need the shell's coplanar cuts and occlusion too.
 const partBuffers=buildBuildingChunks({...input,assembly:family==='highrise_new'?assembly:{...assembly,faces:[]}},{profile,catalog,budget:input.budget});
 const materialCells=cardMaterialCells(input,{profile,catalog,assembly,built:partBuffers});
 const displays=cardDisplayCells(input,{profile,catalog,assembly,built:partBuffers,openings:cells});
 const address=key=>cards?.layerOf?cards.layerOf(key):cardAddress(catalogCards,key);
 const addresses=new Map(required.map(s=>{
  const a=address(s.key);
  if(!a)throw Error('No same-family card '+s.key);
  return [s.key,a];
 }));
 const plans=[],decisions=[];
 for(const edge of lay.edges){
  if(family==='f12_roadside'&&['petrol','site'].includes(p.subkit))continue;
  const rows=required.filter(s=>s.edge===edge.edge);
  if(!rows.length)continue;
  const y0=Math.min(...rows.map(s=>s.y0)),y1=Math.max(...rows.map(s=>s.y1));
  const ranges=[];
  const massRanges=massingFaceRanges(input,assembly,edge,y0,y1);
  if(massRanges){
   if(family==='highrise_new'){
    const heights=[lay.storeys.ground,...lay.storeys.upper],cuts=[0];
    for(const h of heights)cuts.push(cuts.at(-1)+h);
    for(const range of massRanges){
     const boundaries=[range.y0,...cuts.filter((y,floor)=>floor%4===0&&y>range.y0+1e-6&&y<range.y1-1e-6),range.y1];
     for(let i=1;i<boundaries.length;i++)ranges.push({...range,y0:boundaries[i-1],y1:boundaries[i],band:Math.floor(cuts.findLastIndex(y=>y<=boundaries[i-1]+1e-6)/4)});
    }
   }else ranges.push(...massRanges);
  }
  else if(family==='highrise_new'){
   const heights=[lay.storeys.ground,...lay.storeys.upper];let bottom=0;
   for(let floor=0;floor<heights.length;floor+=4){
    const top=bottom+heights.slice(floor,floor+4).reduce((n,h)=>n+h,0);
    if(top>y0)ranges.push({x0:0,x1:edge.length,y0:Math.max(y0,bottom),y1:top,band:floor/4});
    bottom=top;
   }
   if(y1>lay.eave)ranges.push({x0:0,x1:edge.length,y0:Math.max(y0,lay.eave),y1,band:Math.ceil(heights.length/4)});
  }else if(family==='f11_estate'){
   ranges.push(...rows.map(s=>({x0:s.x0,x1:s.x1,y0:s.y0,y1:s.y1})));
  }else if((family==='fr_shop'||family==='civic')&&edge.role==='front'){
   let x=0;
   for(const bay of edge.bays){ranges.push({x0:x,x1:x+bay.w,y0,y1});x+=bay.w;}
   if(!ranges.length)ranges.push({x0:0,x1:edge.length,y0,y1});
  }else if(family==='tube_new'&&p.setbackTop>0){
   const split=lay.eave-(lay.storeys.upper.at(-1)??0);
   if(split>y0)ranges.push({x0:0,x1:edge.length,y0,y1:split});
   ranges.push({x0:0,x1:edge.length,y0:Math.max(split,y0),y1,offset:edge.role==='front'?-p.setbackTop:0});
  }else ranges.push({x0:0,x1:edge.length,y0,y1});
  for(const range of ranges){
   const surfaces=rows.filter(s=>s.x1>range.x0+1e-6&&s.x0<range.x1-1e-6&&s.y1>range.y0+1e-6&&s.y0<range.y1-1e-6);
   if(!surfaces.length)continue;
   // Bind only the arrays sampled by this face. Carrying every set of the
   // building onto a plain side prevents otherwise compatible cell batches.
   const sets=[...new Set(surfaces.map(s=>addresses.get(s.key).set))].sort();
   if(sets.length<=4)plans.push({...range,edge:edge.edge,role:edge.role,surfaces,sets});
   else{
    // Binding-unit limit is explicit; retain exact addresses rather than silently dropping art.
    decisions.push('Face '+edge.edge+' requires '+sets.length+' arrays; split at existing bay boundaries');
    for(const surface of surfaces)plans.push({...surface,edge:edge.edge,role:edge.role,surfaces:[surface],sets:[addresses.get(surface.key).set]});
   }
  }
 }
 const groups=new Map(),walls=[];
 for(const face of plans){
  const key=face.sets.join('|');let chunk=groups.get(key);
  if(!chunk){chunk=emptyChunk('kitcard:'+key,'card');chunk.uids=face.sets.map(id=>'KITCARD/'+id);chunk.cardSets=face.sets;chunk.cardFaces=[];groups.set(key,chunk);}
  const width=face.x1-face.x0,height=face.y1-face.y0,frame=frames[face.edge];
  const patches=face.surfaces.map(s=>{
   const a=addresses.get(s.key),wet=s.wet,token=catalog.tokens.find(t=>t.id===s.wallClass);
   const x0=Math.max(s.x0,face.x0),x1=Math.min(s.x1,face.x1),y0=Math.max(s.y0,face.y0),y1=Math.min(s.y1,face.y1);
   return {
    rect:[(x0-face.x0)/width,(y0-face.y0)/height,(x1-x0)/width,(y1-y0)/height],
    bank:face.sets.indexOf(a.set),layer:a.layer,repeat:[1,1],
    wet:[wet.albedoWetMul,wet.satWetMul,wet.roughWet,0],
    surface:[wet.porosity,wet.darkPorosity?1:0,a.meta.insetScaleM??KIT_RENDER.cardInsetM,s.rough],
    lum:[token.albedo_lum_linear.dark,token.albedo_lum_linear.light,s.tintable?1:0,0],
    key:s.key
   };
  });
  const surface={...face,repeatU:1,repeatV:1};
  const nearFace=cell=>(cell.depth??cell.surface?.[3]??0)>=(face.offset??0)-KIT_RENDER.cardInsetM;
  const descriptor={metric:[width,height,0,0],depth:face.offset??0,patches,cells:surfaceWindowCells(cells,surface),materials:surfaceWindowCells(materialCells.filter(nearFace),surface),displays:surfaceWindowCells(displays.filter(nearFace),surface)};
  const faceIndex=chunk.cardFaces.length;chunk.cardFaces.push(descriptor);
  const point=(x,y)=>{
   if(face.plane){const {a,b,xA,xB}=face.plane,t=(x-xA)/(xB-xA);return [a[0]+(b[0]-a[0])*t,frame.origin[1]+y,a[1]+(b[1]-a[1])*t];}
   return [frame.origin[0]+frame.u[0]*x+frame.out[0]*(face.offset??0),frame.origin[1]+y,frame.origin[2]+frame.u[2]*x+frame.out[2]*(face.offset??0)];
  };
  const outline=face.outline??[[face.x0,face.y0],[face.x1,face.y0],[face.x1,face.y1],[face.x0,face.y1]];
  appendQuad(chunk,outline.map(([x,y])=>point(x,y)),face.plane?.normal??frame.out,{
   encoded:roof.encoded,metric:[-faceIndex-1,height,0,0],
   uv:outline.map(([x,y])=>[(x-face.x0)/width,(y-face.y0)/height]),
   tint:cardTint({...input,paints:input.paints??PAINTS},face.surfaces[0],catalog),
   ao:v=>canyonAO(v[1]-frame.origin[1],lay.eave,rec.streetWidth??(Number.isFinite(rec.frontDistance)?2*rec.frontDistance:KIT_RENDER.streetWidthFallback),face.role)
  });
  walls.push({edge:face.edge,bay:face.surfaces[0].bay,floor:face.surfaces[0].floor,bottom:face.y0,top:face.y1,band:face.band??null,sets:face.sets,patches:patches.length});
 }
 const main=[...groups.values()].map(finishChunk).concat(roof.chunks);
 const shellTris=main.reduce((n,c)=>n+c.tris,0),silhouettes=lod1Silhouettes(input,assembly,{profile,catalog,encoded:roof.encoded,room:family==='tube_old'?Math.max(0,16-shellTris):Infinity});
 const chunks=['fr_shop','fr_villa','civic','highrise_new','temple'].includes(family)?
  mergeLod1Cells([{rec,chunks:main.concat(silhouettes.chunks)}],{pack:false}).map(group=>group.chunk):main.concat(silhouettes.chunks);
 const tris=chunks.reduce((n,c)=>n+c.tris,0);
 if(/^tube_|^fr_/.test(family))decisions.push('Clutter cards require measured atlas item crops; deferred');
 if(family==='tube_old'&&tris>16)decisions.push('Canonical stepped/non-quadrilateral shell exceeds the 16-triangle rectangular-prism rule: '+tris);
 return {id:rec.id,lod:1,chunks,emit:{tris:0},walls,tris,bytes:chunks.reduce((n,c)=>n+c.bytes,0),roofForm:roof.roof.form,features:silhouettes.features,massing:assembly.massing??null,decisions};
}

/** Deterministic material packing for a complete LOD1 cell. Existing arrays are bound
 * in groups of four; no pixels are copied or resized and geometry buffers stay intact.
 * Metadata-only chunks work too, so kit_cost uses the same grouping as the renderer. */
export function packLod1Entries(entries,{cellM=KIT_RENDER.cardLodCellM}={}){
 const cells=new Map(),replacement=new Map();
 for(const entry of entries){
  const rec=entry.rec??entry,key=Math.floor(rec.cx/cellM)+','+Math.floor(rec.cz/cellM),list=cells.get(key)??[];
  for(const chunk of entry.chunks)if(chunk.kind==='card')list.push(chunk);
  cells.set(key,list);
 }
 for(const chunks of cells.values()){
  const bins=[],ordered=[...chunks].sort((a,b)=>b.cardSets.length-a.cardSets.length||a.cardSets.join('|').localeCompare(b.cardSets.join('|')));
  for(const chunk of ordered){
   let best=null,score=-1;
   for(const bin of bins){
    const union=new Set([...bin.sets,...chunk.cardSets]);
    if(union.size>KIT_RENDER.cardArrayBanks)continue;
    const overlap=chunk.cardSets.filter(set=>bin.sets.has(set)).length;
    if(overlap>score){best=bin;score=overlap;}
   }
   if(!best){best={sets:new Set(),chunks:[]};bins.push(best);}
   for(const set of chunk.cardSets)best.sets.add(set);
   best.chunks.push(chunk);
  }
  for(let i=0;i<bins.length;i++)for(let j=i+1;j<bins.length;){
   const union=new Set([...bins[i].sets,...bins[j].sets]);
   if(union.size<=KIT_RENDER.cardArrayBanks){bins[i].sets=union;bins[i].chunks.push(...bins[j].chunks);bins.splice(j,1);}
   else j++;
  }
  for(const bin of bins){
   const sets=[...bin.sets].sort();
   for(const chunk of bin.chunks){
    const cardFaces=chunk.cardFaces?.map(face=>({...face,patches:face.patches?.map(patch=>({...patch,bank:sets.indexOf(chunk.cardSets[patch.bank])}))}));
    replacement.set(chunk,{...chunk,poolKey:'kitcard:'+sets.join('|'),cardSets:sets,uids:sets.map(id=>'KITCARD/'+id),...(cardFaces?{cardFaces}:{})});
   }
  }
 }
 return entries.map(entry=>({...entry,chunks:entry.chunks.map(chunk=>replacement.get(chunk)??chunk)}));
}

/** Upload one mesh for each material/cell. Per-building kitBld values, material
 * slots and face-table indices are remapped explicitly; source buffers stay
 * reusable by the worker/cache. This is also the submitted-geometry cost unit. */
export function mergeLod1Cells(entries,{cellM=KIT_RENDER.cardLodCellM,pack=true}={}){
 // Keep building-local pools exact: greedy bank unions made before all cell
 // entries arrive can prevent compatible neighbours from sharing a draw.
 const packed=pack?packLod1Entries(entries,{cellM}):entries,groups=new Map();
 for(const entry of packed){
  const rec=entry.rec??entry,cell=[Math.floor(rec.cx/cellM),Math.floor(rec.cz/cellM)];
  for(const chunk of entry.chunks){
   if(!chunk.tris)continue;
   const key=cell.join(',')+'/'+chunk.poolKey+'/'+chunk.kind;
   let group=groups.get(key);
   if(!group){group={key,cell,poolKey:chunk.poolKey,kind:chunk.kind,parts:[],ids:[]};groups.set(key,group);}
   group.parts.push(chunk);group.ids.push(entry.id??rec.id);
  }
 }
 return [...groups.values()].map(group=>{
  const first=group.parts[0],uids=[...new Set(group.parts.flatMap(chunk=>chunk.uids))],out={...first,uids,bbox:{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]},paramGroups:[],index:[],cardFaces:[]};
  const surfaces=[...new Set(group.parts.map(c=>c.kitSurface).filter(Boolean))];
  if(surfaces.length){out.kitSurfaces=surfaces;if(surfaces.includes('roof'))out.kitSurface='roof';}
  const attributes=Object.keys(first).filter(key=>ArrayBuffer.isView(first[key])&&key!=='index');
  const vertices=group.parts.reduce((sum,chunk)=>sum+chunk.positions.length/3,0);
  for(const key of attributes){const source=first[key],size=source.length/(first.positions.length/3);out[key]=new source.constructor(vertices*size);}
  let vertexOffset=0,triangleOffset=0,faceOffset=0;
  for(const chunk of group.parts){
   const count=chunk.positions.length/3;
   for(const key of attributes){
    const source=chunk[key],size=source.length/count;
    if(size!==first[key].length/(first.positions.length/3))throw Error('LOD1 merge attribute mismatch '+key);
    out[key].set(source,vertexOffset*size);
   }
   if(out.gfxMat)for(let vertex=0;vertex<count;vertex++)out.gfxMat[vertexOffset+vertex]=uids.indexOf(chunk.uids[chunk.gfxMat[vertex]]);
   if(out.cardMetric)for(let vertex=0;vertex<count;vertex++)if(out.cardMetric[(vertexOffset+vertex)*4]<-.5)out.cardMetric[(vertexOffset+vertex)*4]-=faceOffset;
   out.cardFaces.push(...chunk.cardFaces??[]);
   for(const value of chunk.index)out.index.push(value+vertexOffset);
   for(const params of chunk.paramGroups??[])out.paramGroups.push({...params,vertices:params.vertices.map(value=>value+vertexOffset),triangles:params.triangles.map(value=>value+triangleOffset)});
   for(let axis=0;axis<3;axis++){out.bbox.min[axis]=Math.min(out.bbox.min[axis],chunk.bbox.min[axis]);out.bbox.max[axis]=Math.max(out.bbox.max[axis],chunk.bbox.max[axis]);}
   vertexOffset+=count;triangleOffset+=chunk.tris;faceOffset+=chunk.cardFaces?.length??0;
  }
  out.index=new (vertices>65535?Uint32Array:Uint16Array)(out.index);
  out.tris=out.index.length/3;out.bytes=Object.values(out).reduce((sum,value)=>sum+(ArrayBuffer.isView(value)?value.byteLength:0),0);
  return {key:group.key,cell:group.cell,ids:group.ids,chunk:out};
 });
}
