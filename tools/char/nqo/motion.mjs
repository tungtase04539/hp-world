import { loadRig, sampleRig } from '../../npcm/clipbank.mjs';
import { footSlide } from '../../npcm/feasibility/retarget.mjs';
import { prepareSkin, posedVertices } from '../../npc4_skin_check.mjs';
import { inspectGLB } from '../../npcm/validate.mjs';
import { writeGlb } from '../../lib/glb_io.mjs';
import { Matrix4, Vector3 } from '../../../lib/three.core.js';
import { bonesFor } from './anatomy.mjs';
const quantile=(values,p)=>{const a=values.sort((a,b)=>a-b);return a.length?a[Math.ceil(p*a.length)-1]:0;};
const distance=(a,b)=>Math.hypot(...a.map((v,k)=>v-b[k]));
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const triangle=(pos,a,b,c)=>cross([0,1,2].map(k=>pos[b*3+k]-pos[a*3+k]),[0,1,2].map(k=>pos[c*3+k]-pos[a*3+k]));
export function drapeVertexMask({positions,joints,weights,names,bones,height,drape}){
  const mask=new Uint8Array(positions.length/3);if(drape==='none')return mask;
  if(!['gown','aodai'].includes(drape))throw Error('NQOCFU unknown drape kind');
  const capsule=(v,a,b)=>{const d=b.map((v,k)=>v-a[k]),length=d.reduce((s,v)=>s+v*v,0),t=Math.max(0,Math.min(1,v.reduce((s,x,k)=>s+(x-a[k])*d[k],0)/length));return distance(v,a.map((x,k)=>x+d[k]*t));};
  for(let i=0;i<mask.length;i++){
    let limb=0;for(let k=0;k<4;k++)if(/Arm|Hand/.test(names[joints[i*4+k]]))limb+=weights[i*4+k];
    // Hands can hang below Hips in A-pose. Height/capsules alone mistake them
    // for skirt cloth and blend a wrist into Hips, creating running shards.
    if(limb>.25)continue;
    const v=Array.from(positions.slice(i*3,i*3+3)),hem=height*(drape==='gown'?.20:.13),gap=Math.abs(v[0]-bones.Hips[0])<height*.035;
    const outside=['Left','Right'].every(side=>capsule(v,bones[side+'UpLeg'],bones[side+'Leg'])>height*.043&&capsule(v,bones[side+'Leg'],bones[side+'Foot'])>height*.043);
    if(v[1]>=hem&&v[1]<bones.Hips[1]&&(gap||outside))mask[i]=1;
  }return mask;
}
export async function motionMetrics(file,glb,{drape='none',only}={}){
  const rig=loadRig(file),motion={},failures=[];
  const single={json:structuredClone(glb.json),bin:glb.bin};single.json.meshes[0].primitives=single.json.meshes[0].primitives.slice(0,1);
  const data=await prepareSkin(single),g=single.json,p=g.meshes[0].primitives[0],model=inspectGLB(writeGlb(single)),indices=model.accessor(p.indices),joints=model.accessor(p.attributes.JOINTS_0),weights=model.accessor(p.attributes.WEIGHTS_0),names=g.skins[0].joints.map(i=>g.nodes[i].name),pos=data.positions,bones=bonesFor(single),height=Math.max(...pos.filter((_,i)=>i%3===1));
  const feet=new Uint8Array(pos.length/3),draped=drapeVertexMask({positions:pos,joints,weights,names,bones,height,drape});
  const point=(v)=>Array.from(pos.slice(v*3,v*3+3));
  for(let i=0;i<feet.length;i++){
    let fw=0;for(let k=0;k<4;k++)if(/Foot|Toe/.test(names[joints[i*4+k]]))fw+=weights[i*4+k];feet[i]=Number(fw>.5);
  }
  const edgeMap=new Map(),drapeTriangles=[];
  for(let t=0;t<indices.length;t+=3){const ids=Array.from(indices.slice(t,t+3));if(ids.every(i=>draped[i]))drapeTriangles.push(ids);for(let k=0;k<3;k++){const a=ids[k],b=ids[(k+1)%3];if(!draped[a]||!draped[b])continue;const key=[a,b].sort((a,b)=>a-b).join(',');if(!edgeMap.has(key)){const length=distance(point(a),point(b));if(length>1e-6)edgeMap.set(key,{a,b,length});}}}
  const drapeRows=[];
  for(const clip of rig.clips.filter(c=>!only||only.includes(c.name))){
    const times=Array.from({length:Math.ceil(clip.duration*30)+1},(_,i)=>Math.min(i/30,clip.duration)),frames=sampleRig(rig,clip,times),end=sampleRig(rig,clip,[0,clip.duration]);
    let seam=0,hipDrift=0,minFoot=Infinity;
    for(const name of Object.keys(end[0].joints)){const a=end[0].joints[name].rotation,b=end[1].joints[name].rotation,dot=a.reduce((s,v,k)=>s+v*b[k],0)/(Math.hypot(...a)*Math.hypot(...b));seam=Math.max(seam,2*Math.acos(Math.min(1,Math.abs(dot)))*180/Math.PI);}
    const first=frames[0].joints.Hips.worldPosition;
    for(const frame of frames){const hip=frame.joints.Hips.worldPosition;hipDrift=Math.max(hipDrift,Math.hypot(hip[0]-first[0],hip[2]-first[2]));for(const n of ['LeftFoot','RightFoot','LeftToeBase','RightToeBase'])minFoot=Math.min(minFoot,frame.joints[n].worldPosition[1]);}
    const skinClip=data.animations.find(c=>c.name===clip.name);let minSurface=Infinity;
    // Every joint sample is finite-checked at 30 Hz; posed foot surfaces are
    // independently sampled at 12 Hz, including both endpoints.
    const surfaceTimes=Array.from({length:Math.ceil(clip.duration*12)+1},(_,i)=>Math.min(i/12,clip.duration));
    for(const t of surfaceTimes){const posed=posedVertices(data,skinClip,t);for(let i=0;i<feet.length;i++)if(feet[i])minSurface=Math.min(minSurface,posed[i*3+1]);}
    const slide=['Walk','Run'].includes(clip.name)?footSlide(frames,{details:true}):null;
    motion[clip.name]={duration:clip.duration,samples:times.length,finite:frames.every(f=>f.finite),hipsHorizontalDriftM:hipDrift,footSlideMm:slide?.maxMm??null,stanceWindows:slide?.windows??[],loopSeamDeg:seam,minFeetJointM:minFoot,minFeetSurfaceM:minSurface,surfaceSamples:surfaceTimes.length};
    if(!motion[clip.name].finite)failures.push(clip.name+': nonfinite pose');
    if(Math.min(minFoot,minSurface)<-.02)failures.push(clip.name+': feet below -2 cm ('+Math.min(minFoot,minSurface).toFixed(5)+' m)');
    if(['Idle','Walk','Run','Sit','Phone'].includes(clip.name)&&seam>3)failures.push(clip.name+': loop seam '+seam.toFixed(3)+' deg > 3');
    if(slide&&slide.maxMm>=30)failures.push(clip.name+': footSlide '+slide.maxMm.toFixed(3)+' mm >= 30');
    if(['Walk','Run'].includes(clip.name)&&hipDrift>.02)failures.push(clip.name+': Hips drift > 2 cm');
    if(drape!=='none'&&['Walk','Run','SitDown','Sit'].includes(clip.name)){
      for(const fraction of [0,.25,.5,.75,1]){const time=clip.duration*fraction,posed=posedVertices(data,skinClip,time),ratios=[];for(const{a,b,length}of edgeMap.values()){const d=Math.hypot(...[0,1,2].map(k=>posed[a*3+k]-posed[b*3+k]));ratios.push(d/length);}
        const frame=sampleRig(rig,clip,[time])[0],hipIndex=g.nodes.findIndex(n=>n.name==='Hips'),restHip=model.world(hipIndex),transform=new Matrix4().fromArray(frame.joints.Hips.matrix).multiply(new Matrix4().fromArray(restHip).invert());
        let inverted=0,eligible=0;for(const[a,b,c]of drapeTriangles){const base=triangle(pos,a,b,c),now=triangle(posed,a,b,c);if(Math.hypot(...base)<1e-10)continue;const expected=new Vector3().fromArray(base).transformDirection(transform);if(expected.x*now[0]+expected.y*now[1]+expected.z*now[2]<=0)inverted++;eligible++;}
        const max=ratios.length?Math.max(...ratios):0;drapeRows.push({clip:clip.name,fraction,edges:ratios.length,p99:quantile(ratios,.99),max,invertedPct:eligible?100*inverted/eligible:0,triangles:eligible});
      }
    }
  }
  const drapeResult=drape==='none'?{kind:'none'}:{kind:drape,vertices:draped.reduce((s,v)=>s+v,0),edges:edgeMap.size,triangles:drapeTriangles.length,p99:Math.max(...drapeRows.map(r=>r.p99)),max:Math.max(...drapeRows.map(r=>r.max)),invertedPct:Math.max(...drapeRows.map(r=>r.invertedPct)),samples:drapeRows};
  if(drape!=='none')drapeResult.pass=drapeResult.edges>0&&drapeResult.p99<=1.5&&drapeResult.max<=2&&drapeResult.invertedPct<=.5;
  return{motion,footSlideMm:Object.fromEntries(['Walk','Run'].map(name=>[name,motion[name]?.footSlideMm??null])),drape:drapeResult,failures};
}
