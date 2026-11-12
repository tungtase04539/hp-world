import { add, sub, mul, unit, dot, qinv, qmul, rotate, arc, slerp, vangle, compose, matmul, fitLine } from './math.mjs';

export function primaryChild(rest,name) {
  const explicit={Hips:'Spine02',Spine:'neck',Head:'head_end'};
  if(explicit[name])return explicit[name];
  const children=Object.keys(rest.joints).filter(n=>rest.joints[n].parent===name);
  if(children.length>1)throw Error('ambiguous primary child '+name);
  return children[0]??null;
}
function order(rest) {
  const done=new Set(),active=new Set(),result=[];
  function visit(n){if(done.has(n))return;if(active.has(n))throw Error('cyclic rig');active.add(n);
    if(rest.joints[n].parent)visit(rest.joints[n].parent);done.add(n);active.delete(n);result.push(n);}
  Object.keys(rest.joints).sort().forEach(visit);return result;
}
export function forward(rest,locals,time=0) {
  const joints={},r=rest.rootTransform;
  for(const n of order(rest)) {
    const a=locals[n]??rest.joints[n],p=rest.joints[n].parent,j=p?joints[p]:null;
    const pq=j?.worldQuaternion??r.rotation,pp=j?.worldPosition??r.translation,ps=j?.worldScale??r.scale;
    const worldQuaternion=qmul(pq,a.rotation),worldPosition=add(pp,rotate(pq,mul(a.translation,ps))),worldScale=mul(ps,a.scale);
    // Full matrices retained for consumers, including the Armature .01 scale.
    const matrix=matmul(j?.matrix??r.matrix,compose(a.translation,a.rotation,a.scale));
    joints[n]={translation:[...a.translation],rotation:[...a.rotation],scale:[...a.scale],worldQuaternion,worldPosition,worldScale,matrix};
  }
  return {time,joints};
}
function sample(c,t) {
  const times=c.times,w=c.path==='rotation'?4:3,n=times.length;if(!n)throw Error('empty sampler');
  let lo=0,hi=n-1;while(lo+1<hi){const mid=(lo+hi)>>1;if(times[mid]<=t)lo=mid;else hi=mid;}
  if(t<=times[0])lo=hi=0;else if(t>=times[n-1])lo=hi=n-1;
  const mode=c.interpolation,k=mode==='CUBICSPLINE'?3:1;
  const a=c.values.slice((lo*k+(k===3?1:0))*w,(lo*k+(k===3?1:0)+1)*w),b=c.values.slice((hi*k+(k===3?1:0))*w,(hi*k+(k===3?1:0)+1)*w);
  if(lo===hi||mode==='STEP')return c.path==='rotation'?unit(a):a;
  const dt=times[hi]-times[lo],u=(t-times[lo])/dt;
  if(mode==='CUBICSPLINE') {
    const m0=c.values.slice((lo*3+2)*w,(lo*3+3)*w),m1=c.values.slice(hi*3*w,(hi*3+1)*w),u2=u*u,u3=u2*u;
    const v=a.map((x,i)=>(2*u3-3*u2+1)*x+(u3-2*u2+u)*dt*m0[i]+(-2*u3+3*u2)*b[i]+(u3-u2)*dt*m1[i]);return c.path==='rotation'?unit(v):v;
  }
  if(mode!=='LINEAR')throw Error('unsupported interpolation '+mode);
  return c.path==='rotation'?slerp(a,b,u):a.map((v,i)=>v+(b[i]-v)*u);
}
export function sampleClip(rest,clip,{fps=30,inPlace=/^(Walk|Run)$/.test(clip.name)}={}) {
  if(!(fps>0&&clip.duration>=0))throw Error('invalid sample clock');
  // Float32 GLB endpoints can sit a few nanoseconds above a frame boundary.
  // Keep an exact 30 Hz clock rather than adding a near-duplicate last sample.
  const count=Math.floor(clip.duration*fps+1e-4),times=Array.from({length:count+1},(_,i)=>i/fps);
  const locals=times.map(t=>{const j=Object.fromEntries(Object.entries(rest.joints).map(([n,r])=>[n,{translation:[...r.translation],rotation:[...r.rotation],scale:[...r.scale]}]));
    for(const c of clip.channels){if(!j[c.joint]||!['translation','rotation','scale'].includes(c.path))throw Error('invalid bone channel');j[c.joint][c.path]=sample(c,t);}return j;});
  if(inPlace)for(const axis of [0,2]){const trend=fitLine(times,locals.map(j=>j.Hips.translation[axis]));
    locals.forEach((j,i)=>{j.Hips.translation[axis]-=trend.slope*(times[i]-times[0]);});}
  return locals.map((j,i)=>forward(rest,j,times[i]));
}
function retarget(source,target,clip,compensated,options={}) {
  const fps=options.fps??30,sourceFrames=sampleClip(source,clip,{...options,fps}),frames=[],hipScale=target.joints.Hips.worldPosition[1]/source.joints.Hips.worldPosition[1];
  if(!Number.isFinite(hipScale)||hipScale<=0)throw Error('invalid hip height');
  const align={};for(const n of Object.keys(target.joints)) {
    if(!source.joints[n])throw Error('joint mismatch '+n);const child=primaryChild(target,n);
    align[n]=child?arc(sub(target.joints[child].worldPosition,target.joints[n].worldPosition),sub(source.joints[child].worldPosition,source.joints[n].worldPosition)):[0,0,0,1];
  }
  for(const sf of sourceFrames){
    const locals={},worldQ={};
    for(const n of order(target)) {
      const t=target.joints[n],s=source.joints[n],p=t.parent,pq=p?worldQ[p]:target.rootTransform.rotation;
      const w=compensated?qmul(qmul(qmul(sf.joints[n].worldQuaternion,qinv(s.worldQuaternion)),align[n]),t.worldQuaternion):qmul(pq,sf.joints[n].rotation);
      const rotation=qmul(qinv(pq),w);worldQ[n]=w;
      let translation=[...t.translation];
      if(n==='Hips') {
        const wp=sf.joints.Hips.worldPosition.map(x=>x*hipScale),r=target.rootTransform;
        translation=rotate(qinv(r.rotation),sub(wp,r.translation)).map((x,i)=>x/r.scale[i]);
      }
      locals[n]={translation,rotation,scale:[...t.scale]};
    }
    frames.push(forward(target,locals,sf.time));
  }
  return {frames,sourceFrames,fps,duration:clip.duration,hipScale};
}
export function retargetCompensated(source,target,clip,options={}) { return retarget(source,target,clip,true,options); }
/** Literal control: copy the source's absolute local quaternion by joint name.
 * This is distinct from copying rest-relative deltas onto the target rest pose.
 */
export function retargetNaive(source,target,clip,options={}) { return retarget(source,target,clip,false,options); }
/** Angles use measured joint -> primary-child positions, never quaternion similarity. */
export function boneDirError(sourceFrames,targetFrames,sourceRest,targetRest) {
  if(sourceFrames.length!==targetFrames.length)throw Error('frame count mismatch');
  const joints={},offsets={};let maxDeg=0,offsetDeg=0;
  for(let f=0;f<sourceFrames.length;f++)for(const name of Object.keys(targetRest.joints)) {
    const primary=primaryChild(targetRest,name),s=sourceFrames[f].joints,t=targetFrames[f].joints;
    for(const child of Object.keys(targetRest.joints).filter(n=>targetRest.joints[n].parent===name)){
      if(sourceRest.joints[child].parent!==name)throw Error('hierarchy mismatch');
      const deg=vangle(sub(s[child].worldPosition,s[name].worldPosition),sub(t[child].worldPosition,t[name].worldPosition));
      if(child===primary){joints[name]=Math.max(joints[name]??0,deg);maxDeg=Math.max(maxDeg,deg);}
      else{const key=name+'->'+child;offsets[key]=Math.max(offsets[key]??0,deg);offsetDeg=Math.max(offsetDeg,deg);}
    }
  }
  return {maxDeg,offsetDeg,joints,offsets};
}
/** Stance: >=3 consecutive frames within 20 mm of each foot's clip minimum.
 * Return maximum XZ residual from a least-squares constant-velocity line, in mm.
 */
export function footSlide(frames,{details=false}={}) {
  let max=0;const windows=[];
  for(const name of ['LeftToeBase','RightToeBase']) {
    const minY=Math.min(...frames.map(f=>f.joints[name].worldPosition[1]));let start=null;
    function finish(end){if(start!==null&&end-start>=3){const window=frames.slice(start,end),times=window.map(f=>f.time),lines=[0,2].map(axis=>fitLine(times,window.map(f=>f.joints[name].worldPosition[axis])));
      const residual=Math.max(...window.map(f=>Math.hypot(...[0,2].map((axis,k)=>f.joints[name].worldPosition[axis]-lines[k].intercept-lines[k].slope*f.time))))*1000;
      max=Math.max(max,residual);windows.push({foot:name,start,end:end-1,frames:end-start,residualMm:residual});}start=null;}
    for(let i=0;i<frames.length;i++){if(frames[i].joints[name].worldPosition[1]<=minY+.020+1e-12){start??=i;}else finish(i);}finish(frames.length);
  }
  return details?{maxMm:max,windows}:max;
}
