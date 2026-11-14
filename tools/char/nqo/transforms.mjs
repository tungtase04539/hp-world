import { Matrix4, Quaternion, Vector3 } from '../../../lib/three.core.js';

const loops=new Set(['Idle','Walk','Run','Sit','Phone']);
const copy=g=>({json:structuredClone(g.json),bin:Buffer.from(g.bin)});
function floats(glb,id,width){
  const a=glb.json.accessors[id],v=glb.json.bufferViews[a.bufferView];
  if(a.componentType!==5126||a.sparse||v.extensions||a.count<1)throw Error('NQOCFU requires unpacked finite float curves');
  const start=(v.byteOffset??0)+(a.byteOffset??0),stride=v.byteStride??width*4,values=[];
  for(let i=0;i<a.count;i++)for(let k=0;k<width;k++)values.push(glb.bin.readFloatLE(start+i*stride+k*4));
  if(values.some(v=>!Number.isFinite(v)))throw Error('NQOCFU nonfinite curve');return values;
}
// Append a private accessor: Blender can share output curves across clips.
function replaceCurve(glb,sampler,values,width){
  const g=glb.json,old=g.accessors[sampler.output],bytes=Buffer.alloc(values.length*4);
  values.forEach((v,i)=>bytes.writeFloatLE(v,i*4));const start=Math.ceil(glb.bin.length/4)*4,view=g.bufferViews.length;
  glb.bin=Buffer.concat([glb.bin,Buffer.alloc(start-glb.bin.length),bytes]);
  g.bufferViews.push({buffer:0,byteOffset:start,byteLength:bytes.length});sampler.output=g.accessors.length;
  const a={componentType:5126,type:old.type,count:values.length/width,bufferView:view};
  for(const bound of ['min','max'])if(old[bound])a[bound]=Array.from({length:width},(_,k)=>(bound==='min'?Math.min:Math.max)(...values.filter((_,i)=>i%width===k)));
  g.accessors.push(a);g.buffers[0].byteLength=glb.bin.length;
}
export function liftHipsY(input,name,liftM){
  if(!(Number.isFinite(liftM)&&liftM>0))throw Error('NQOCFU lift must be positive and finite');
  const out=copy(input),g=out.json,clip=g.animations.find(a=>a.name===name),channels=clip?.channels.filter(c=>c.target.path==='translation'&&g.nodes[c.target.node]?.name==='Hips');
  if(channels?.length!==1)throw Error('NQOCFU lift needs one Hips translation '+name);
  const channel=channels[0],parents=new Map();g.nodes.forEach((n,i)=>(n.children??[]).forEach(j=>parents.set(j,i)));
  const world=i=>{if(i===undefined)return new Matrix4();const n=g.nodes[i],local=n.matrix?new Matrix4().fromArray(n.matrix):new Matrix4().compose(new Vector3().fromArray(n.translation??[0,0,0]),new Quaternion().fromArray(n.rotation??[0,0,0,1]),new Vector3().fromArray(n.scale??[1,1,1]));return world(parents.get(i)).multiply(local);};
  const axis=world(parents.get(channel.target.node)).elements;
  if(Math.abs(axis[4])>1e-6||Math.abs(axis[6])>1e-6||axis[5]<=0)throw Error('NQOCFU Hips-Y is not world-up');
  const sampler=clip.samplers[channel.sampler];if((sampler.interpolation??'LINEAR')==='CUBICSPLINE')throw Error('NQOCFU unsupported lift interpolation');
  const values=floats(out,sampler.output,3);for(let i=1;i<values.length;i+=3)values[i]+=liftM/axis[5];replaceCurve(out,sampler,values,3);return out;
}
export function closeLoop(input,name,{frames=6}={}){
  if(!loops.has(name)||!Number.isInteger(frames)||frames<1)throw Error('NQOCFU invalid loop/tail frames');
  const out=copy(input),clip=out.json.animations.find(a=>a.name===name);if(!clip)throw Error('NQOCFU missing loop '+name);
  for(const channel of clip.channels.filter(c=>c.target.path==='rotation')){
    const sampler=clip.samplers[channel.sampler],times=floats(out,sampler.input,1),values=floats(out,sampler.output,4);
    // Blender writes STEP channels for constants with float32 bake noise.
    // Keep those bytes/interpolation instead of turning noise into a new curve.
    if(times.length<2||values.every((v,i)=>Math.abs(v-values[i%4])<1e-6))continue;
    if((sampler.interpolation??'LINEAR')!=='LINEAR')throw Error('NQOCFU slerp needs LINEAR rotation keys');
    const start=times[Math.max(0,times.length-frames-1)],end=times.at(-1),first=new Quaternion().fromArray(values).normalize();
    if(end<=start)throw Error('NQOCFU loop needs distinct times');
    for(let i=0;i<times.length;i++)if(times[i]>start){const x=(times[i]-start)/(end-start),f=x*x*(3-2*x);new Quaternion().fromArray(values,i*4).normalize().slerp(first,f).toArray(values,i*4);}
    replaceCurve(out,sampler,values,4);
  }return out;
}
const minimum=m=>Math.min(m.minFeetJointM,m.minFeetSurfaceM);
export function relativeMotionGate(candidate,reference,name){
  if(reference?.finite!==true||!Number.isFinite(minimum(reference))||!Number.isFinite(reference.loopSeamDeg))throw Error('NQOCFU missing/nonfinite N1 reference '+name);
  const footExcessM=minimum(reference)-minimum(candidate),feetPass=Number.isFinite(footExcessM)&&footExcessM<=.01+1e-9;
  const boneExcessDeg={};
  if(!reference.seamByBone||!candidate.seamByBone)throw Error('NQOCFU per-bone seam reference required '+name);
  for(const[bone,value]of Object.entries(reference.seamByBone)){
    if(!Number.isFinite(value))throw Error('NQOCFU nonfinite seam reference '+bone);
    boneExcessDeg[bone]=candidate.seamByBone[bone]-value;
  }
  if(!Object.keys(boneExcessDeg).length)throw Error('NQOCFU empty seam reference');
  const seamExcessDeg=Math.max(...Object.values(boneExcessDeg)),seamPass=!loops.has(name)||Object.values(boneExcessDeg).every(v=>Number.isFinite(v)&&v<=1+1e-6);
  return{pass:candidate.finite===true&&feetPass&&seamPass,feetPass,seamPass,footExcessM,seamExcessDeg,boneExcessDeg,toleranceM:.01,toleranceDeg:1};
}
export function planMotionCorrection(candidate,reference,name){
  const gate=relativeMotionGate(candidate,reference,name),plan={liftM:0,closeSeam:!gate.seamPass};
  if(!gate.feetPass){
    const lift=Math.max(0,Math.max(-.02,minimum(reference)-.01)-minimum(candidate));
    if(Number.isFinite(candidate.maxLowestFootM)&&candidate.maxLowestFootM+lift<=.02+1e-9)plan.liftM=lift;
    else plan.liftRefusal='would float the lower foot above 2 cm, or stance is unmeasured';
  }return plan;
}
