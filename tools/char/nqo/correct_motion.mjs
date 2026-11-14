import { writeGlb } from '../../lib/glb_io.mjs';
import { motionMetrics } from './motion.mjs';
import { runtimeMotionMetrics } from './runtime_motion.mjs';
import { planMotionCorrection, relativeMotionGate, liftHipsY, closeLoop } from './transforms.mjs';
export async function correctMotion(input,reference){
  let glb=input;const before=await runtimeMotionMetrics(glb),transforms=[];
  for(const[name,m]of Object.entries(before.motion)){
    const plan=planMotionCorrection(m,reference.motion[name],name);
    if(plan.liftM){glb=liftHipsY(glb,name,plan.liftM);transforms.push({clip:name,kind:'constant Hips-Y offset',worldM:plan.liftM,scope:'entire descendant bone chain; every translation Y sample receives the same offset; X/Z/timing unchanged',authority:'NQOCFU O1/O-M',noFloatMaximumM:m.maxLowestFootM+plan.liftM});}
    if(plan.liftRefusal)transforms.push({clip:name,kind:'lift refused',reason:plan.liftRefusal});
    if(plan.closeSeam){
      const attempts=[];let accepted=false;
      for(const frames of [2,3,4,6,8]){
        const trial=closeLoop(glb,name,{frames}),runtime=(await runtimeMotionMetrics(trial,{only:[name]})).motion[name],absolute=(await motionMetrics(writeGlb(trial),trial,{only:[name]})).motion[name],gate=relativeMotionGate(runtime,reference.motion[name],name);
        // Resolve seam independently of an already refused ground lift. The
        // final audit still rejects every outstanding relative feet failure.
        const beforeGate=relativeMotionGate(m,reference.motion[name],name);
        const pass=gate.seamPass&&gate.footExcessM<=Math.max(.01,beforeGate.footExcessM)+1e-6&&absolute.hipsHorizontalDriftM<=.02&&(!['Walk','Run'].includes(name)||absolute.footSlideMm<30);
        attempts.push({frames,pass,footSlideMm:absolute.footSlideMm,hipsHorizontalDriftM:absolute.hipsHorizontalDriftM,feetM:Math.min(runtime.minFeetJointM,runtime.minFeetSurfaceM),loopSeamDeg:runtime.loopSeamDeg,relative:gate});
        if(pass){glb=trial;transforms.push({clip:name,kind:'rotation tail smoothstep slerp to frame 0',frames,authority:'NQOCFU task 2/O-M; only bones/clips worse than N1',timing:'all key times and clip duration preserved',attempts});accepted=true;break;}
      }
      if(!accepted)throw Error('NQOCFU no bounded seam correction: '+name+' '+JSON.stringify(attempts));
    }
  }
  const after=transforms.some(t=>t.kind!=='lift refused')?await runtimeMotionMetrics(glb):before,relative=Object.fromEntries(Object.entries(after.motion).map(([name,m])=>[name,relativeMotionGate(m,reference.motion[name],name)]));
  return{glb,transforms,before:before.motion,runtime:after.motion,relative};
}
