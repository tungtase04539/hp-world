import { align4 } from '../../lib/glb_io.mjs';
import { encodeAccessor } from '../../npc4_lite_geom.mjs';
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
