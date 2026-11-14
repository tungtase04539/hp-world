import { align4, writeGlb } from '../../lib/glb_io.mjs';
import { encodeAccessor } from '../../npc4_lite_geom.mjs';
import { inspectGLB } from '../../npcm/validate.mjs';
import { prepareSkin, posedVertices } from '../../npc4_skin_check.mjs';

// Inverse-bake the projection in the displayed Idle pose. Bind-space lettering
// otherwise shears across the chest when the source rig leaves its A-pose.
// Only the lookup coordinates change; geometry, joints and clips stay intact.
export async function poseDecalAnatomy(input,a,{centre,clip='Idle',time=0}={}){
  if(!centre||centre.length!==3||centre.some(v=>!Number.isFinite(v))||!Number.isFinite(time)||time<0)throw Error('NQOCFUFU decal pose/frame');
  const body={json:structuredClone(input.json),bin:input.bin};body.json.meshes[0].primitives=body.json.meshes[0].primitives.slice(0,1);
  const data=await prepareSkin(body),animation=data.animations.find(c=>c.name===clip);if(!animation)throw Error('NQOCFUFU missing decal clip '+clip);
  const pos=posedVertices(data,animation,time),model=inspectGLB(writeGlb(body)),p=body.json.meshes[0].primitives[0],uv=model.accessor(p.attributes.TEXCOORD_0),idx=model.accessor(p.indices),out={...a,x:new Float32Array(a.x),y:new Float32Array(a.y),z:new Float32Array(a.z)};
  for(let t=0;t<idx.length;t+=3){
    const[ia,ib,ic]=idx.slice(t,t+3),ax=uv[ia*2]*a.width,ay=uv[ia*2+1]*a.height,bx=uv[ib*2]*a.width,by=uv[ib*2+1]*a.height,cx=uv[ic*2]*a.width,cy=uv[ic*2+1]*a.height,den=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);if(Math.abs(den)<1e-9)continue;
    const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(a.width-1,Math.ceil(Math.max(ax,bx,cx))),y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(a.height-1,Math.ceil(Math.max(ay,by,cy)));
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){const u=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/den,v=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/den,w=1-u-v;if(Math.min(u,v,w)<-1e-7)continue;const i=y*a.width+x;for(let k=0;k<3;k++)out[['x','y','z'][k]][i]=u*pos[ia*3+k]+v*pos[ib*3+k]+w*pos[ic*3+k];}
  }
  const anchor=[0,0,0];let n=0;
  for(let i=0;i<a.island.length;i++)if(a.island[i]&&a.chest[i]>.3&&a.skin[i]<.1&&a.z[i]>.02&&Math.abs(a.x[i]-centre[0])<.01&&Math.abs(a.y[i]-centre[1])<.01){for(let k=0;k<3;k++)anchor[k]+=out[['x','y','z'][k]][i];n++;}
  if(!n)throw Error('NQOCFUFU empty posed chest anchor');
  out.decalPose={clip,time,method:'inverse albedo projection through CPU-skinned displayed pose; bind geometry unchanged'};
  return{anatomy:out,centre:anchor.map(v=>v/n),metrics:out.decalPose};
}

// Short lines use the existing albedo and body primitive. The larger
// physical footprint and full-height glyphs survive the 1024 atlas at 1 m;
// bilinear artwork sampling avoids the old nearest-texel staircase/warp.
export const NAME_TAG_LAYOUT=Object.freeze({width:640,height:480,widthM:.100,heightM:.075,lines:Object.freeze(['THPT','NGÔ','QUYỀN']),fontPx:Object.freeze([132,132,132]),baselinePx:Object.freeze([128,288,448]),strokePx:12});
export function projectNameTag(a,art,{centre,widthM=NAME_TAG_LAYOUT.widthM,heightM=NAME_TAG_LAYOUT.heightM}={}){
  const count=a.width*a.height;
  if(!centre||centre.length!==3||centre.some(v=>!Number.isFinite(v))||a.island.length!==count||art.rgba.length!==art.width*art.height*4||widthM<=0||heightM<=0)throw Error('NQOCFUFU name tag dimensions/frame');
  const overlay=Buffer.alloc(count*4),footprint=new Uint8Array(count);let pixels=0;
  for(let i=0;i<count;i++)if(a.island[i]&&a.chest[i]>.3&&a.skin[i]<.1&&a.z[i]>.02&&a.nz[i]>.1){
    const u=(a.x[i]-centre[0])/widthM+.5,v=(centre[1]-a.y[i])/heightM+.5;if(u<0||u>1||v<0||v>1)continue;
    const x=u*(art.width-1),y=v*(art.height-1),x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(x0+1,art.width-1),y1=Math.min(y0+1,art.height-1),dx=x-x0,dy=y-y0;
    for(let k=0;k<4;k++)overlay[i*4+k]=Math.round((1-dy)*((1-dx)*art.rgba[(y0*art.width+x0)*4+k]+dx*art.rgba[(y0*art.width+x1)*4+k])+dy*((1-dx)*art.rgba[(y1*art.width+x0)*4+k]+dx*art.rgba[(y1*art.width+x1)*4+k]));
    footprint[i]=1;pixels++;
  }
  return{overlay,footprint,metrics:{kind:'name-tag',text:'THPT NGÔ QUYỀN',method:'short lines with full-height glyphs; bilinear frontal albedo projection',physicalM:[widthM,heightM],artwork:[art.width,art.height],pixels,frame:{center:centre,u:[1,0,0],v:[0,-1,0],normal:[0,0,1]},...(a.decalPose?{poseCompensation:a.decalPose}:{}),extraPrimitives:0,extraImages:0}};
}
export function addSleeveQuad(input,frame,textureBytes,{t=.40,sideOffset=.047,widthM=.105,heightM=.075}={}){
  const glb={json:structuredClone(input.json),bin:Buffer.from(input.bin)},g=glb.json;
  const append=bytes=>{const start=align4(glb.bin.length),id=g.bufferViews.length;glb.bin=Buffer.concat([glb.bin,Buffer.alloc(start-glb.bin.length),bytes,Buffer.alloc(align4(bytes.length)-bytes.length)]);g.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.length});g.buffers[0].byteLength=glb.bin.length;return id;};
  const accessor=(values,type,componentType=5126)=>{const r=encodeAccessor(values,type,componentType),id=g.accessors.length;g.accessors.push({...r.accessor,bufferView:append(r.bytes)});if(type==='VEC3'){g.accessors[id].min=[0,1,2].map(k=>Math.min(...values.filter((_,i)=>i%3===k)));g.accessors[id].max=[0,1,2].map(k=>Math.max(...values.filter((_,i)=>i%3===k)));}return id;};
  const center=frame.start.map((v,k)=>v+frame.down[k]*frame.length*t+frame.lateral[k]*sideOffset),pos=[],normal=[],tangent=[],uv=[],joints=[],weights=[],skin=g.skins[0],joint=skin.joints.findIndex(i=>g.nodes[i].name==='RightArm');
  if(joint<0)throw Error('NQOC quad missing RightArm');
  for(const[u,v]of[[-.5,-.5],[.5,-.5],[.5,.5],[-.5,.5]]){pos.push(...center.map((p,k)=>p+frame.front[k]*widthM*u+frame.down[k]*heightM*v));normal.push(...frame.lateral);tangent.push(...frame.front,1);uv.push(u+.5,v+.5);joints.push(joint,0,0,0);weights.push(1,0,0,0);}
  const image=g.images.length;g.images.push({name:'NQOC_owner_sleeve_logo',bufferView:append(textureBytes),mimeType:'image/png'});
  const texture=g.textures.length;g.textures.push({source:image,sampler:g.textures[0]?.sampler??0});
  g.extensionsUsed=[...new Set([...(g.extensionsUsed??[]),'KHR_materials_unlit'])];
  const material=g.materials.length;g.materials.push({name:'NQOC_right_sleeve_logo',alphaMode:'BLEND',doubleSided:true,extensions:{KHR_materials_unlit:{}},pbrMetallicRoughness:{baseColorTexture:{index:texture},metallicFactor:0,roughnessFactor:1}});
  g.meshes[0].primitives.push({attributes:{POSITION:accessor(pos,'VEC3'),NORMAL:accessor(normal,'VEC3'),TANGENT:accessor(tangent,'VEC4'),TEXCOORD_0:accessor(uv,'VEC2'),JOINTS_0:accessor(joints,'VEC4',5123),WEIGHTS_0:accessor(weights,'VEC4')},indices:accessor([0,1,2,0,2,3],'SCALAR',5123),material});
  return{glb,metrics:{method:'one skinned quad',joint:'RightArm',extraPrimitives:1,texture:[256,256],physicalM:[widthM,heightM],t,sideOffset,center}};
}
