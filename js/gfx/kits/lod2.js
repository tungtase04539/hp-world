// XB8a may pass an explicit footprint/eave/floors/bays/roof/colours/seed record.
import PAINTS from '../../../content/gfx/kits/variant/paints.json' with {type:'json'};
import MATERIALS from '../../../content/gfx/materials.json' with {type:'json'};
import {edgeFrames,triangulate,assembleBuilding,primitiveFaces,roofGeometry} from './assemble.js';
import {canyonAO} from './lod0.js';
import {emptyChunk,appendQuad,finishChunk,simplifiedRoof,mergeLod1Cells} from './lod1.js';
import {windowSpec} from './night.js';
const {paintLinear,createTokens}=await import('../materials/tokens.js');
import {wallMaterial,partyBase} from './cards.js';
import {KIT_RENDER} from './render_consts.js';
import {templeStructure} from './temple.js';
/** CITYX/HLOD adapter. index belongs to the caller's global fade allocation, never a tile-local index. */
export function lod2Input(record){
 if(record.kitRaw)return record;
 const {footprint,eave,floors=1,baysPerFace=[],roofForm='flat',colours,seed,index}=record;
 if(!Array.isArray(footprint)||footprint.length<3||!(eave>0)||!Number.isInteger(index)||index<0||seed==null||!colours?.wall||!colours?.roof)throw Error('LOD2 record needs footprint, eave, colours, seed and global index');
 const ground=record.groundStoreyHeight??eave/floors,rec={...record,id:record.id??'lod2:'+seed,index,floors,footprint,groundHeight:record.groundHeight??0,frontEdge:record.frontEdge??0,streetWidth:record.streetWidth??KIT_RENDER.streetWidthFallback,type:{pins:{}},baysPerFace},edges=footprint.map((a,edge)=>{const b=footprint[(edge+1)%footprint.length],length=Math.hypot(b[0]-a[0],b[1]-a[1]),n=Math.max(0,Math.floor(baysPerFace[edge]??0));return {edge,role:record.edgeRoles?.[edge]??(edge===rec.frontEdge?'front':'side'),length,bays:Array.from({length:n},()=>({w:length/n,kind:'window'}))};});
 return {rec,params:{paint:colours.wall},kitRaw:{family:record.family??'tube_old',materials:{wall:{class:'plaster'},roof:{class:'roofTile'}}},lay:{edges,eave,roof:{form:roofForm,pitch:record.roofPitch},storeys:{ground,upper:Array.from({length:Math.max(0,floors-1)},()=>(eave-ground)/Math.max(1,floors-1)),parapet:0},shopfront:null},colours};
}
export function buildLod2Chunks(input,{profile='T3',catalog=input.catalog??MATERIALS}={}){
 input=lod2Input(input);
 let canonicalAssembly=null;
 if(!input.colours&&['fr_shop','fr_villa','civic','highrise_new','temple'].includes(input.kitRaw.family)){
  const assembly=canonicalAssembly=input.assembly??assembleBuilding({...input,profile:profile==='T0'?'T1':profile,catalog});
  if(assembly.components){
   const children=assembly.components.map(c=>({rec:c.input.rec,...buildLod2Chunks({...c.input,assembly:c.assembly},{profile,catalog})}));
   const chunks=mergeLod1Cells(children).map(group=>group.chunk);
   return {id:input.rec.id,lod:2,chunks,emit:{tris:0},tris:chunks.reduce((n,c)=>n+c.tris,0),bytes:chunks.reduce((n,c)=>n+c.bytes,0),roofForm:assembly.roof.form};
  }
 }

 if(input._artPart?.structure){
  const source=templeStructure({...input,profile:'T1'},input._artPart,{roofGeometry,edgeFrames,primitiveFaces,triangulate}),rec=input.rec,c=emptyChunk('kitlod2','lod2');
  for(const face of source.faces){
   if(face.vertices.length<3)continue;
   const normal=face.normal??[0,1,0],encoded=4*(rec.fadeIndex??rec.index+1)+2;
   appendQuad(c,face.vertices,normal,{encoded,tint:paintLinear(input._artPart.structure==='statue'?KIT_RENDER.artTemple.statueWhite:'#B8AA85')});
  }
  const chunk=finishChunk(c);return {id:rec.id,lod:2,chunks:[chunk],emit:{tris:0},tris:chunk.tris,bytes:chunk.bytes,roofForm:source.roof.form};
 }
 const {rec,lay,kitRaw,params:p={}}=input,f=kitRaw.family,c=emptyChunk('kitlod2','lod2'),frames=edgeFrames(rec,lay),roof=simplifiedRoof(input,{profile:profile==='T0'?'T1':profile,catalog,level:2}),tokens=createTokens(catalog),styleColours=kitRaw.lod?.LOD2?.[p.style],paint=p.paint??p.wallTint??p.palette;
 const hex=input.colours?.wall??styleColours?.wall??(typeof paint==='string'&&paint.startsWith('#')?paint:PAINTS.families[f]?.[paint]);
 const wallRGB=hex?paintLinear(hex):paintLinear(tokens.token(wallMaterial(input,lay.edges[0],catalog).row.tok).albedo_srgb.typ),rgb=wallRGB.map(v=>Math.round(v*255));
 const wallTop=lay.eave+(['fr_shop','fr_villa','civic','highrise_new','temple'].includes(f)&&
  roof.roof.form==='flat'?(lay.storeys.parapet??0):0);
 for(const e of lay.edges){const bottom=partyBase(input,e);if(bottom>=wallTop)continue;const fr=frames[e.edge],point=(x,y)=>[fr.origin[0]+fr.u[0]*x,fr.origin[1]+y,fr.origin[2]+fr.u[2]*x],bays=rec.baysPerFace?.[e.edge]??e.bays.length;
  appendQuad(c,[point(0,bottom),point(e.length,bottom),point(e.length,wallTop),point(0,wallTop)],fr.out,{encoded:roof.encoded,color:rgb,tint:wallRGB,metric:[bays,rec.floors,lay.storeys.ground,lay.eave],win:windowSpec(rec.id,0,0,{family:f,...p,floors:rec.floors}),ao:v=>canyonAO(v[1]-fr.origin[1],lay.eave,rec.streetWidth??KIT_RENDER.streetWidthFallback,e.role)});
 }
 // Retain projected top coverage and actual crown/plant height in this same
 // colour chunk; no material, texture, program or per-building chunk is added.
 if(canonicalAssembly){
  const selected=canonicalAssembly.parts.filter(part=>part.massing&&!part.shell||
   /^(?:porch|arcade_bay|eave|chimney|retrofit|roof-tank|roof-antenna)$/.test(part.module??'')||/^awn_/.test(part.mod??'')||
   part.plugin&&part.mod==='pool');
  for(const part of selected)for(const face of primitiveFaces(part)){
   if(face.normal[1]<.25)continue;
   appendQuad(c,face.vertices,face.normal,{encoded:roof.encoded,color:rgb,tint:wallRGB,metric:[0,0,0,0]});
  }
 }
 // Roof colour uses the same token's expected mean, never a sun-baked value.
 for(const r of roof.chunks){
  // Share each source vertex/index directly. A paramGroup is a material group,
  // not a polygon; retriangulating it joins unrelated roof facets.
  const offset=c.positions.length/3,triangleOffset=c.index.length/3;
  for(let v=0;v<r.positions.length/3;v++){
   const row=catalog.materials.find(m=>m.uid===r.uids[r.gfxMat[v]]),
    mean=input.colours?.roof??styleColours?.roof??(row?tokens.token(row.tok).albedo_srgb.typ:'#888888');
   c.positions.push(...r.positions.slice(v*3,v*3+3));c.normals.push(...r.normals.slice(v*3,v*3+3));c.uvs.push(...r.uvs.slice(v*2,v*2+2));
   c.colors.push(255,255,255);c.gfxMat.push(0);c.gfxTint.push(...paintLinear(mean));c.gfxAux.push(0,3,0,0);c.kitBld.push(roof.encoded);
   c.cardLayer.push(0);c.cardUV.push(...r.uvs.slice(v*2,v*2+2));c.cardRect.push(...KIT_RENDER.cardWindowRect);c.cardMetric.push(0,0,0,0);
   c.kitWin.push(0);c.kitWinFB.push(0,0);c.kitNight.push(0,0,.55,.02);c.kitGlow.push(0,1,0,0);
  }
  c.index.push(...Array.from(r.index,v=>v+offset));
  c.paramGroups.push(...r.paramGroups.map(g=>({...g,vertices:g.vertices.map(v=>v+offset),triangles:g.triangles.map(t=>t+triangleOffset)})));
  for(let axis=0;axis<3;axis++){c.bbox.min[axis]=Math.min(c.bbox.min[axis],r.bbox.min[axis]);c.bbox.max[axis]=Math.max(c.bbox.max[axis],r.bbox.max[axis]);}
 }

 const chunk=finishChunk(c);return {id:rec.id,lod:2,chunks:[chunk],emit:{tris:0},tris:chunk.tris,bytes:chunk.bytes,roofForm:roof.roof.form};
}
