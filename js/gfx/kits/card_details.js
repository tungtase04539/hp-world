// Offline bake helpers. Keep the source geometry/paint encoder authoritative.
import {assembleBuilding,edgeFrames,primitiveFaces} from './assemble.js';
import {buildBuildingChunks} from './lod0.js';
import {KIT_RENDER} from './render_consts.js';
const {paintLinear,clampLum}=await import(new URL('../materials/tokens.js',import.meta.url));

const srgb=x=>x<=.0031308?12.92*x:1.055*Math.max(0,x)**(1/2.4)-.055;

/** Separate rows within a bay layer; no extra array, resolution or material. */
export function cardBakeDetails(input,surface,{catalog,assembly,budget}={}){
 assembly??=assembleBuilding({...input,profile:'T3',catalog});
 const frame=edgeFrames(input.rec,input.lay)[surface.edge],rows=[];
 const selected=[...assembly.parts,...assembly.emit].filter(part=>
  /^awn_/.test(part.mod??'')&&part.size[0]>1&&part.shape!=='cyl'||
  part.mod==='interior'||/balcony|balconette|loggia/.test(part.module??'')&&part.shape==='plane');
 for(const part of selected){
  if(!part.frame||part.frame.out.reduce((n,x,i)=>n+x*frame.out[i],0)<.999)continue;
  const points=primitiveFaces(part).flatMap(face=>face.vertices);
  if(!points.length)continue;
  const local=points.map(p=>[(p[0]-frame.origin[0])*frame.u[0]+(p[2]-frame.origin[2])*frame.u[2],p[1]-frame.origin[1]]);
  const bounds=[Math.min(...local.map(p=>p[0])),Math.min(...local.map(p=>p[1])),
   Math.max(...local.map(p=>p[0])),Math.max(...local.map(p=>p[1]))];
  const x0=Math.max(surface.x0,bounds[0]),x1=Math.min(surface.x1,bounds[2]);
  const y0=Math.max(surface.y0,bounds[1]),y1=Math.min(surface.y1,bounds[3]);
  if(x1<=x0||y1<=y0)continue;
  const kind=part.mod==='interior'?'interior':/^awn_/.test(part.mod??'')?'awning':'rail';
  let albedo=paintLinear(KIT_RENDER.interiorDark),uid='emit';
  if(kind==='awning'){
   const built=buildBuildingChunks({...input,assembly:{...assembly,faces:[],parts:[part],emit:[]}},
    {profile:'T3',catalog,budget});
   const chunk=built.chunks.find(chunk=>chunk.gfxMat.length);
   if(!chunk)continue;
   uid=chunk.uids[chunk.gfxMat[0]];
   const row=catalog.materials.find(row=>row.uid===uid)??part.material?.row;
   const token=catalog.tokens.find(token=>token.id===row?.tok);
   if(!token)continue;
   // Authored colour is already present in the rendered bake. Do not flatten it.
   if(!row.noTex&&!row.cardTokenFallback)continue;
   const tint=Array.from(chunk.gfxTint.slice(0,3)),hasTint=tint.some(x=>x!==0);
   albedo=paintLinear(row.noTex?token.albedo_srgb.typ:token.albedo_srgb.typ.map(x=>Math.round(x*255)/255));
   if(row.noTex&&hasTint)albedo=tint;
   else if(row.tint&&hasTint)albedo=albedo.map((x,i)=>x*tint[i]);
   if(row.tint&&hasTint)albedo=clampLum(albedo,token);
  }
  if(kind==='rail')albedo=albedo.map(x=>x*.7);
  rows.push({kind,key:part.key,uid,bounds:[x0,y0,x1,y1],
   rect:[(x0-surface.x0)/(surface.x1-surface.x0),(y0-surface.y0)/(surface.y1-surface.y0),
    (x1-x0)/(surface.x1-surface.x0),(y1-y0)/(surface.y1-surface.y0)],albedo,
   rgb:albedo.map(x=>Math.max(0,Math.min(255,Math.round(srgb(x)*255)))),onlyEmit:kind!=='awning'});
 }
 return rows;
}

/** readRenderTargetPixels order: row zero is bottom. Numeric data stays linear. */
export function paintCardDetails(albedo,numeric,w,h,rows){
 const painted=[];
 for(const row of rows){
  const [u,v,du,dv]=row.rect,x0=Math.max(0,Math.floor(u*w)),x1=Math.min(w,Math.ceil((u+du)*w));
  let y0=Math.max(0,Math.floor(v*h)),y1=Math.min(h,Math.ceil((v+dv)*h));
  if(row.kind==='rail')y0=Math.max(y0,y1-1);
  let pixels=0;
  for(let y=y0;y<y1;y++)for(let x=x0;x<x1;x++){
   const at=(y*w+x)*4;
   if(row.onlyEmit&&albedo[at+3]!==KIT_RENDER.cardEmitAlpha)continue;
   albedo.set([...row.rgb,row.onlyEmit?KIT_RENDER.cardEmitAlpha:KIT_RENDER.cardAlphaBias],at);
   if(row.kind==='awning')numeric.set([128,128,0,255],at);
   pixels++;
  }
  painted.push({...row,pixelRows:[y0,y1],pixels});
 }
 return painted;
}
