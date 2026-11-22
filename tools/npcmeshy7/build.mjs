// Usage: node build.mjs CAST_DIR WORKTREE SCRATCH. Set MESHOPT_MODULE (1.0.1)
// and BASISU (1.16.3). All encoding runs on CPU, with at most two encoder threads.
import fs from 'node:fs';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {Quaternion} from '../../lib/three.module.js';
import {align4,readGlb,writeGlb,imageBytes,viewBytes} from '../lib/glb_io.mjs';
const sharp=createRequire(new URL('../../server/package.json',import.meta.url))('sharp');
const {MeshoptEncoder:enc,MeshoptSimplifier:simplify}=await import(pathToFileURL(process.env.MESHOPT_MODULE));
await Promise.all([enc.ready,simplify.ready]);
const [inputs,output,temp]=process.argv.slice(2);
const walk='Armature|walking_man|baselayer';
const cast=[
 ['ong','P9',{Walk:'Elderly_Shaky_Walk',Sit:['Stand_to_Sit_Transition_M',.98],Serve:'Talk_with_Right_Hand_Open'}],
 ['me','P10',{Walk:'Walking_Woman',Sit:['Chair_Sit_Idle_F',.20],Serve:'Talk_with_Left_Hand_on_Hip'}],
 ['ban_ca','P11',{Walk:'Walking_Woman',Sit:['Chair_Sit_Idle_F',.25],Serve:'Checkout_Gesture'}],
 ['be_trai','P12',{Walk:walk,Wave:'Big_Wave_Hello'}],
 ['be_gai','P13',{Walk:walk,Kick:'Kick_a_Soccer_Ball'}],
 ['cong_nhan','P14',{Walk:walk,Carry:'Carry_Heavy_Object_Walk'}],
 ['so_mi','P15',{Walk:'Casual_Walk',Serve:'Talk_with_Hands_Open',Phone:'Phone_Conversation',Sit:['Chair_Sit_Idle_M',.12]}],
];
const standing={
 ong:['Idle_12',.09],me:['Idle_12',.09],ban_ca:['Checkout_Gesture',.02],
 be_trai:['Big_Wave_Hello',.05],be_gai:['Big_Wave_Hello',.03],
 cong_nhan:['Idle_Turn_Right',0],so_mi:['Talk_with_Hands_Open',.04],
};
// Preserve the texture islands at a welded position. Permissive simplification
// can collapse normal-only splits, but a triangle must never borrow another island's UV.
function uvBoundary(positions,uv){
 const first=new Map(),lock=new Uint8Array(positions.length/3);
 for(let i=0;i<lock.length;i++){
   const key=positions.subarray(i*3,i*3+3).join(','),prev=first.get(key);
   if(prev===undefined){first.set(key,i);continue;}
   if(lock[prev]||Math.abs(uv[i*2]-uv[prev*2])+Math.abs(uv[i*2+1]-uv[prev*2+1])>1e-5)lock[i]=lock[prev]=1;
 }
 return lock;
}
const dims={SCALAR:1,VEC2:2,VEC3:3,VEC4:4,MAT4:16};
const typed={5121:Uint8Array,5123:Uint16Array,5125:Uint32Array,5126:Float32Array};
function array(g,index){
 const a=g.json.accessors[index],b=viewBytes(g,a.bufferView),Type=typed[a.componentType];
 if(!Type||a.sparse||g.json.bufferViews[a.bufferView].byteStride)throw Error('Unsupported source layout');
 return new Type(b.buffer,b.byteOffset+(a.byteOffset??0),a.count*dims[a.type]);
}
async function pack(g,name,id,clips,size) {
 const j=structuredClone(g.json),chunks=[];let end=0,decoded=0;
 j.bufferViews=[];j.accessors=[];j.animations=[];
 const extension='EXT_meshopt_compression';
 j.extensionsUsed=[extension,'KHR_texture_basisu'];j.extensionsRequired=[...j.extensionsUsed];
 const append=bytes=>{const start=end;chunks.push(Buffer.from(bytes));end+=bytes.length;const pad=align4(end)-end;if(pad)chunks.push(Buffer.alloc(pad));end+=pad;return start;};
 function addView(bytes,options={}){const view={buffer:0,byteOffset:append(bytes),byteLength:bytes.length,...options};j.bufferViews.push(view);return j.bufferViews.length-1;}
 function accessor(data,type,componentType,{mode,min,max}={}){
   const count=data.length/dims[type],stride=data.BYTES_PER_ELEMENT*dims[type],bytes=new Uint8Array(data.buffer,data.byteOffset,data.byteLength);
   let bufferView;
   if(mode){
     const packed=enc.encodeGltfBuffer(bytes,count,stride,mode);
     const info={buffer:0,byteOffset:append(packed),byteLength:packed.length,byteStride:stride,count,mode};
     bufferView=j.bufferViews.push({buffer:1,byteOffset:decoded,byteLength:bytes.length,target:mode==='TRIANGLES'?34963:34962,...(mode==='ATTRIBUTES'?{byteStride:stride}:{}),extensions:{[extension]:info}})-1;
     decoded+=align4(bytes.length);
   }else bufferView=addView(bytes);
   return j.accessors.push({bufferView,componentType,count,type,...(min&&{min,max})})-1;
 }
 // Meshy puts the metre-space skinned mesh under a centimetre armature. In
 // glTF the skin ignores its mesh node transform. A scene-root mesh preserves
 // that deformation and gives Three the same bind space as the installed bases.
 const meshNode=j.nodes.findIndex(n=>n.skin===0),armature=j.nodes.find(n=>n.children?.includes(meshNode));
 if(armature){armature.children=armature.children.filter(i=>i!==meshNode);j.scenes[j.scene??0].nodes.push(meshNode);}
 const source=g.json.meshes[0].primitives[0],dest=j.meshes[0].primitives[0],pos=array(g,source.attributes.POSITION);
 const ix=Uint32Array.from(array(g,source.indices));
 const target=size===2048?11000:4500,uv=array(g,source.attributes.TEXCOORD_0);
 const [lod]=simplify.simplifyWithAttributes(ix,pos,3,uv,2,[.30,.30],uvBoundary(pos,uv),Math.min(ix.length,target*3),size===2048?.012:.028,['Permissive']);
 const [remap,n]=enc.reorderMesh(lod,true,true);
 for(const [key,index] of Object.entries(source.attributes)){
   const orig=g.json.accessors[index],a=array(g,index),width=dims[orig.type],out=new a.constructor(n*width);
   for(let i=0;i<remap.length;i++)if(remap[i]!==0xffffffff)out.set(a.subarray(i*width,(i+1)*width),remap[i]*width);
   let min,max;
   if(key==='POSITION'){min=[Infinity,Infinity,Infinity];max=min.map(()=>-Infinity);for(let i=0;i<out.length;i++){const d=i%3;min[d]=Math.min(min[d],out[i]);max[d]=Math.max(max[d],out[i]);}}
   dest.attributes[key]=accessor(out,orig.type,orig.componentType,{mode:'ATTRIBUTES',min,max});
 }
 dest.indices=accessor(Uint16Array.from(lod),'SCALAR',5123,{mode:'TRIANGLES'});
 j.skins[0].inverseBindMatrices=accessor(array(g,g.json.skins[0].inverseBindMatrices),'MAT4',5126);
 function clip(name,tracks){
   const a={name,samplers:[],channels:[]};j.animations.push(a);
   for(const {node,path:kind,times,values} of tracks){
     const sampler=a.samplers.length;
     const hz=accessor(Float32Array.from(times),'SCALAR',5126,{min:[times[0]],max:[times.at(-1)]});
     a.samplers.push({input:hz,output:accessor(Float32Array.from(values),kind==='rotation'?'VEC4':'VEC3',5126),interpolation:'LINEAR'});
     a.channels.push({sampler,target:{node,path:kind}});
   }
 }
 // Start from this actor's own planted pose. Only the middle spine breathes.
 // The pelvis, neck and head retain the same bearing across the loop seam.
 const [idleName,phase]=standing[name],still=g.json.animations.find(a=>a.name===idleName);
 clip('Idle',still.channels.map(c=>{
   const sampler=still.samplers[c.sampler],times=array(g,sampler.input),values=array(g,sampler.output);
   const width=dims[g.json.accessors[sampler.output].type],i=Math.round(phase*(times.length-1))*width;
   const pose=Array.from(values.subarray(i,i+width)),middle=pose.slice();
   if(c.target.path==='rotation'&&j.nodes[c.target.node].name==='Spine01'){
     new Quaternion().fromArray(pose).multiply(new Quaternion(Math.sin(.004),0,0,Math.cos(.004))).normalize().toArray(middle);
   }
   return {...c.target,times:[0,1.6,3.2],values:[...pose,...middle,...pose]};
 }));
 for(const [name,entry] of Object.entries(clips)){
   const still=Array.isArray(entry),sourceName=still?entry[0]:entry;
   const a=g.json.animations.find(a=>a.name===sourceName);if(!a)throw Error(sourceName);
   const tracks=a.channels.map(c=>{
     const s=a.samplers[c.sampler],sourceTimes=array(g,s.input),sourceValues=array(g,s.output),width=dims[g.json.accessors[s.output].type];
     let times=sourceTimes,values=sourceValues;
     if(still){const i=Math.round((times.length-1)*entry[1])*width,pose=values.slice(i,i+width);times=[0,2];values=[...pose,...pose];}
     else if(c.target.path==='translation' && j.nodes[c.target.node].name==='Hips'){
       values=values.slice();for(let i=3;i<values.length;i+=3){values[i]=values[0];values[i+2]=values[2];}
     }
     return {...c.target,times,values};
   });clip(name,tracks);
 }
 for(let i=0;i<j.images.length;i++){
   const normal=i===j.textures[j.materials[0].normalTexture.index].source;
   const prefix=path.join(temp,name+'-'+size+'-'+i+(normal?'':'-etc1s')),png=prefix+'.png',ktx=prefix+'.ktx2';
   if(!fs.existsSync(ktx)){
     await sharp(imageBytes(g,i)).resize(size,size,{kernel:'lanczos3'}).removeAlpha().png().toFile(png);
     const color=i===j.textures[j.materials[0].pbrMetallicRoughness.baseColorTexture.index].source;
     execFileSync(process.env.BASISU,['-ktx2',...(normal?['-uastc','-uastc_level','1','-ktx2_zstandard_level','3']:['-q','210','-comp_level','2']),'-mipmap',...(color?[]:['-linear']),'-max_threads','2','-file',png,'-output_file',ktx],{stdio:['ignore','ignore','pipe']});
     fs.unlinkSync(png);
   }
   j.images[i]={bufferView:addView(fs.readFileSync(ktx)),mimeType:'image/ktx2',name:j.images[i].name};
 }
 for(const t of j.textures){t.extensions={KHR_texture_basisu:{source:t.source}};delete t.source;}
 j.buffers=[{byteLength:end},{byteLength:decoded,extensions:{[extension]:{fallback:true}}}];
 j.asset.generator='Phố Cảng NPCMESHY7';j.asset.extras={actor:name,base:id};
 const bytes=writeGlb({json:j,bin:Buffer.concat(chunks)}),folder=size===2048?'assets':'assets_lite';
 const file=path.join(output,folder,'npc4_'+id+'_l0_f0.glb');
 fs.writeFileSync(file,bytes);console.log(JSON.stringify({name,id,size,file:path.basename(file),bytes:bytes.length,triangles:lod.length/3,vertices:n,clips:j.animations.map(a=>a.name)}));
}
for(const [name,id,clips] of cast){
 const g=readGlb(fs.readFileSync(path.join(inputs,name,name+'_anim_all.glb')));
 for(const size of [2048,1024])await pack(g,name,id,clips,size);
}
