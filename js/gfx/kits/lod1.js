// Pure chunk builders. Roof buffers delegate their material/paint/fade identity to LOD0.
import PAINTS from '../../../content/gfx/kits/variant/paints.json' with {type:'json'};
import {roofGeometry,edgeFrames,triangulate} from './assemble.js';
import {buildBuildingChunks,canyonAO} from './lod0.js';
import {cardSurfaces,cardAddress,cardTint} from './cards.js';
import {KIT_RENDER} from './render_consts.js';
import {windowSpec,NIGHT_RULES,nightRuleIndex} from './night.js';
export function emptyChunk(poolKey,kind){return {poolKey,kind,uids:[],positions:[],normals:[],uvs:[],colors:[],gfxMat:[],gfxTint:[],gfxAux:[],kitBld:[],cardLayer:[],cardUV:[],cardRect:[],cardMetric:[],kitWin:[],kitWinFB:[],kitNight:[],kitGlow:[],index:[],paramGroups:[],bbox:{min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]}};}
export function finishChunk(c){for(const k of ['positions','normals','uvs','gfxTint','gfxAux','kitBld','cardLayer','cardUV','cardRect','cardMetric','kitWin','kitWinFB','kitNight','kitGlow'])c[k]=new Float32Array(c[k]);c.colors=new Uint8Array(c.colors);c.gfxMat=new Uint16Array(c.gfxMat);c.index=new (c.positions.length/3>65535?Uint32Array:Uint16Array)(c.index);c.tris=c.index.length/3;c.bytes=Object.values(c).reduce((n,v)=>n+(ArrayBuffer.isView(v)?v.byteLength:0),0);return c;}
export function appendQuad(c,vertices,normal,{encoded,tint=[1,1,1],color=[255,255,255],ao,layer=0,uv=[[0,0],[1,0],[1,1],[0,1]],rect=KIT_RENDER.cardWindowRect,metric=[1,1,0,0],win,aux=[0,3,0,0]}={}){
 const start=c.positions.length/3,pg={key:'card:'+start,uid:c.uids[0]??'',vertices:[],triangles:[]};
 for(let i=0;i<vertices.length;i++){const v=vertices[i];c.positions.push(...v);c.normals.push(...normal);c.uvs.push(...uv[i]);c.colors.push(...(ao?Array(3).fill(Math.round(255*ao(v))):color));c.gfxMat.push(0);c.gfxTint.push(...tint);c.gfxAux.push(...aux);c.kitBld.push(encoded);c.cardLayer.push(layer);c.cardUV.push(...uv[i]);c.cardRect.push(...rect);c.cardMetric.push(...metric);c.kitWin.push(win?.hash??0);c.kitWinFB.push(win?.floor??0,win?.bay??0);c.kitNight.push(win?.rule??0,win?.occupancy??0,win?.coolShare??.55,win?.tvShare??.02);c.kitGlow.push(win?.office?1:0,1,0,win?.cleaning?1:0);pg.vertices.push(start+i);for(let a=0;a<3;a++){c.bbox.min[a]=Math.min(c.bbox.min[a],v[a]);c.bbox.max[a]=Math.max(c.bbox.max[a],v[a]);}}
 const ab=vertices[1].map((x,i)=>x-vertices[0][i]),ac=vertices[2].map((x,i)=>x-vertices[0][i]),cross=[ab[1]*ac[2]-ab[2]*ac[1],ab[2]*ac[0]-ab[0]*ac[2],ab[0]*ac[1]-ab[1]*ac[0]],positive=cross.reduce((n,x,i)=>n+x*normal[i],0)>=0;
 const axis=normal.map(Math.abs).indexOf(Math.max(...normal.map(Math.abs))),axes=[0,1,2].filter(i=>i!==axis);for(const t of triangulate(vertices.map(v=>axes.map(i=>v[i])))){const tri=t.map(i=>start+i);if(!positive)[tri[1],tri[2]]=[tri[2],tri[1]];pg.triangles.push(c.index.length/3);c.index.push(...tri);}c.paramGroups.push(pg);
}
export function simplifiedRoof(input,{profile,catalog,level=1}={}){
 const {rec,lay,params:p={},kitRaw}=input,frame=edgeFrames(rec,lay)[rec.frontEdge??0];
 // XB2a canonicalisation and skeleton keep pins/material layers identical. T1 has fewer curved segments.
 const roof=roofGeometry(rec,lay,frame,p,kitRaw.family==='fr_villa'?profile:kitRaw.family==='temple'||profile==='T0'?'T1':profile),texRef=p.styleRoofMat||p.roofMat||p['roof.mat']||p.roofToken||p.token||(/^mkt\.roof/.test(p.roof||'')?p.roof:null),faces=roof.faces.filter(f=>f.surface).map(f=>({...f,matRef:'roof',texRef,colourRef:p.roofTintTon,role:'roof'}));
 const built=buildBuildingChunks({...input,assembly:{id:rec.id,params:p,faces,parts:[],emit:[],cap:Infinity,partsByTier:{}}},{profile,catalog});
 // Take XB2a's actual encoding rather than deriving a second RB-index rule.
 const encoded=built.chunks[0]?.kitBld[0];if(!Number.isFinite(encoded))throw Error('LOD0 roof encoding unavailable');
 for(const c of built.chunks)for(let i=0;i<c.kitBld.length;i++)c.kitBld[i]+=level;
 return {chunks:built.chunks,encoded:encoded+level,roof};
}
export function buildLod1Chunks(input,{profile='T3',cards,catalog}={}){
 const {rec,lay,kitRaw,params:p={}}=input,roof=simplifiedRoof(input,{profile,catalog,level:1}),frames=edgeFrames(rec,lay),groups=new Map(),walls=[],missing=[];
 const catalogCards=cards?.schema?cards:cards?.catalog;if(!catalogCards)throw Error('LOD1 needs planned card metadata');
 const required=cardSurfaces(input,{catalog}),bands=new Map();
 for(const s of required){const k=s.edge+':'+s.floor;const row=bands.get(k)??[];row.push({...s,repeatU:1,repeatV:1});bands.set(k,row);}
 const strips=[];for(const row of bands.values()){row.sort((a,b)=>a.x0-b.x0);for(const s of row){const prev=strips[strips.length-1],same=prev&&prev.edge===s.edge&&prev.floor===s.floor&&Math.abs(prev.x1-s.x0)<1e-6&&prev.y0===s.y0&&prev.y1===s.y1&&(prev.key===s.key||prev.window==='none'&&s.window==='none'&&prev.wall===s.wall)&&Math.abs(prev.bayWidthM-s.bayWidthM)<1e-6;
  if(same&&kitRaw.family!=='fr_shop'){prev.x1=s.x1;prev.repeatU++;}else strips.push(s);}}
 const merged=[];for(const s of strips.sort((a,b)=>a.edge-b.edge||a.x0-b.x0||a.y0-b.y0)){const prev=merged[merged.length-1];if(prev&&prev.edge===s.edge&&prev.x0===s.x0&&prev.x1===s.x1&&Math.abs(prev.y1-s.y0)<1e-6&&prev.window==='none'&&s.window==='none'&&prev.wall===s.wall){prev.y1=s.y1;prev.repeatV++;}else merged.push(s);}
 for(const s of merged){const a=cards?.layerOf?cards.layerOf(s.key):cardAddress(catalogCards,s.key);if(!a)throw Error('No same-family card '+s.key);const frame=frames[s.edge],key=a.set;let c=groups.get(key);if(!c){c=emptyChunk('kitcard:'+key,'card');c.uids=['KITCARD/'+key];groups.set(key,c);}
  const f=frame,point=(x,y)=>[f.origin[0]+f.u[0]*x,f.origin[1]+y,f.origin[2]+f.u[2]*x],vertices=[point(s.x0,s.y0),point(s.x1,s.y0),point(s.x1,s.y1),point(s.x0,s.y1)],rules={...NIGHT_RULES[nightRuleIndex({family:kitRaw.family,...p})],family:kitRaw.family,...p,floors:rec.floors,...(s.shop?{plugin:s.shop.plugin,state:input.state||'closed'}:{})},win=windowSpec(rec.id,s.floor,s.shop?.slot??s.bay,rules);
  appendQuad(c,vertices,f.out,{encoded:roof.encoded,layer:a.layer,uv:[[0,0],[s.repeatU,0],[s.repeatU,s.repeatV],[0,s.repeatV]],tint:cardTint({...input,paints:input.paints??PAINTS},s,catalog),rect:a.meta?.windowRects?.[0]??s.windowRects[0]??[0,0,0,0],metric:[s.bayWidthM,s.storeyHeightM,s.bay,s.floor],win,ao:v=>canyonAO(v[1]-f.origin[1],lay.eave,rec.streetWidth??KIT_RENDER.streetWidthFallback,s.role)});
  walls.push({edge:s.edge,bay:s.bay,floor:s.floor,bottom:s.y0,top:s.y1,key:s.key,set:a.set,layer:a.layer});
 }
 const chunks=[...groups.values()].map(finishChunk).concat(roof.chunks),tris=chunks.reduce((n,c)=>n+c.tris,0);
 if(/^tube_|^fr_/.test(kitRaw.family)){const atlas=catalog.materials.find(r=>/roof.*clutter|clutter.*atlas/.test(r.id));missing.push(atlas?'clutter atlas '+atlas.uid+' lacks measured item crops; crossed cards deferred':'clutter atlas missing from XB3; crossed cards deferred');}
 return {id:rec.id,lod:1,chunks,emit:{tris:0},walls,tris,bytes:chunks.reduce((n,c)=>n+c.bytes,0),roofForm:roof.roof.form,decisions:missing};
}
