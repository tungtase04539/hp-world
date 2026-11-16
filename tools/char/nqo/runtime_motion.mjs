// CPU measurement through the actual production mixer/fade/sole functions.
// Texture loading is replaced with empty textures; geometry and skinning are real.
import fs from 'node:fs/promises';
import { registerHooks } from 'node:module';
import * as THREE from '../../../lib/three.module.js';
import { writeGlb } from '../../lib/glb_io.mjs';
import { sha256 } from './bundle.mjs';
registerHooks({resolve(s,c,next){return s==='three'?{url:new URL('../../../lib/three.module.js',import.meta.url).href,shortCircuit:true}:next(s,c);}});
const {GLTFLoader}=await import('../../../lib/jsm/loaders/GLTFLoader.js');
const {MeshoptDecoder}=await import('../../../lib/jsm/libs/meshopt_decoder.module.js');
const source=await fs.readFile(new URL('../../../js/n1_character.js',import.meta.url),'utf8');
const sole=source.match(/^function soleSamples\(geometry\) \{[\s\S]*?^\}/m)?.[0],align=source.match(/^  function alignSoles\(\) \{[\s\S]*?^  \}/m)?.[0],change=source.match(/^  function change\(next, once = false\) \{[\s\S]*?^  \}/m)?.[0];
if(!sole||!align||!change)throw Error('NQOCFU production motion functions unavailable');
export const runtimePolicy={source:'js/n1_character.js',sha256:sha256(Buffer.from(source)),functionsSha256:sha256(Buffer.from([sole,align,change].join('\n'))),fadeSeconds:.22,jointHz:30,surfaceHz:30,endpoint:'LoopOnce endpoint after production fade has settled; LoopRepeat would wrap to frame 0',soleReset:'poseRider resets root to rootBaseY each frame',seatedBypass:['Sit','SitDown']};
// Audit authored clips without held objects or a player-only Idle candidate.
const runtime=new Function('THREE','root','clips','rig','seated',`const soleVertices=new WeakMap();${sole}
let mixer=new THREE.AnimationMixer(root),action=null,clip='Idle',riding=false;const held=null,hold=null,maleIdleClip=null,compatibility=()=>false,solePoint=new THREE.Vector3();${align}\n${change}
return{mixer,change,alignSoles,action:()=>action};`);
const degrees=(a,b)=>2*Math.acos(Math.min(1,Math.abs(a.dot(b)/(a.length()*b.length()))))*180/Math.PI;
export async function runtimeMotionMetrics(glb,{clips:override,only}={}){
  await MeshoptDecoder.ready;
  const loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);loader.register(()=>({name:'NQOCFU_CPU_TEXTURES',loadTexture:async()=>new THREE.Texture()}));
  const bytes=writeGlb(glb),parsed=await loader.parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),''),root=parsed.scene,clips=override??parsed.animations,meshes=[],bones=new Map(),motion={};
  root.traverse(o=>{if(o.isBone)bones.set(o.name,o);if(o.isSkinnedMesh){const p=o.geometry.attributes.position,si=o.geometry.attributes.skinIndex,sw=o.geometry.attributes.skinWeight,feet=[];for(let i=0;i<p.count;i++){let w=0;for(let k=0;k<4;k++)if(/Foot|Toe/.test(o.skeleton.bones[si.array[i*4+k]]?.name))w+=sw.array[i*4+k];if(w>.5)feet.push(i);}meshes.push({mesh:o,feet});}});
  if(!meshes.length||!bones.has('Hips'))throw Error('NQOCFU runtime requires skinned feet/Hips');
  const baseY=root.position.y,point=new THREE.Vector3(),q=new THREE.Quaternion(),rig={group:new THREE.Group()};
  for(const c of clips.filter(c=>!only||only.includes(c.name))){
    const rt=runtime(THREE,root,clips,rig,['Sit','SitDown'].includes(c.name));rt.change(c.name,true);rt.mixer.update(.22);const action=rt.action();
    const times=Array.from({length:Math.ceil(c.duration*30)+1},(_,i)=>Math.min(i/30,c.duration));
    let minFeetJointM=Infinity,minFeetSurfaceM=Infinity,maxLowestFootM=-Infinity,hipsHorizontalDriftM=0,liftMinM=Infinity,liftMaxM=0,finite=true,firstHip,firstQ,lastQ;
    for(const time of times){
      root.position.set(0,baseY,0);action.time=time;rt.mixer.update(0);root.updateMatrixWorld(true);rt.alignSoles();root.updateMatrixWorld(true);
      const lift=root.position.y-baseY;liftMinM=Math.min(liftMinM,lift);liftMaxM=Math.max(liftMaxM,lift);
      const hip=bones.get('Hips').getWorldPosition(point).toArray();firstHip??=hip;hipsHorizontalDriftM=Math.max(hipsHorizontalDriftM,Math.hypot(hip[0]-firstHip[0],hip[2]-firstHip[2]));
      for(const bone of bones.values())finite&&=bone.matrixWorld.elements.every(Number.isFinite);
      for(const name of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'])minFeetJointM=Math.min(minFeetJointM,bones.get(name).getWorldPosition(point).y);
      let lowest=Infinity;
      for(const{mesh,feet}of meshes)for(const i of feet){point.fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,point);mesh.localToWorld(point);lowest=Math.min(lowest,point.y);}
      minFeetSurfaceM=Math.min(minFeetSurfaceM,lowest);maxLowestFootM=Math.max(maxLowestFootM,lowest);
      const rotations=Object.fromEntries([...bones].map(([name,b])=>[name,b.quaternion.clone()]));firstQ??=rotations;lastQ=rotations;
    }
    const seamByBone=Object.fromEntries([...bones.keys()].map(name=>[name,degrees(firstQ[name],lastQ[name])])),loopSeamDeg=Math.max(...Object.values(seamByBone));
    motion[c.name]={duration:c.duration,samples:times.length,finite,minFeetJointM,minFeetSurfaceM,maxLowestFootM,hipsHorizontalDriftM,loopSeamDeg,seamByBone,soleLiftM:{min:liftMinM,max:liftMaxM}};
    rt.mixer.stopAllAction();rt.mixer.uncacheRoot(root);root.position.set(0,baseY,0);
  }
  root.traverse(o=>{o.geometry?.dispose();o.skeleton?.dispose();for(const m of Array.isArray(o.material)?o.material:o.material?[o.material]:[]){for(const t of Object.values(m))if(t?.isTexture)t.dispose();m.dispose();}});
  return{policy:runtimePolicy,motion};
}
