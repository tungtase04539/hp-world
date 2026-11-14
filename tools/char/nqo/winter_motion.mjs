import { writeGlb } from '../../lib/glb_io.mjs';
import { motionMetrics } from './motion.mjs';
import { runtimeMotionMetrics } from './runtime_motion.mjs';
import { liftHipsY,closeLoop } from './transforms.mjs';
const measure=glb=>motionMetrics(writeGlb(glb),glb);
export async function correctWinterMotion(input){
  let glb=input;const before=await measure(input),transforms=[];
  for(const [name,m]of Object.entries(before.motion))if(['Idle','Walk','Run','Sit','Phone'].includes(name)&&m.loopSeamDeg>3){
    let accepted=false;const attempts=[];
    for(const frames of [2,3,4,6,8]){
      const candidate=closeLoop(glb,name,{frames}),metric=(await motionMetrics(writeGlb(candidate),candidate,{only:[name]})).motion[name];
      const pass=metric.loopSeamDeg<=3&&metric.hipsHorizontalDriftM<=.02&&(!['Walk','Run'].includes(name)||metric.footSlideMm<30);
      attempts.push({frames,...metric,pass});if(pass){glb=candidate;accepted=true;transforms.push({clip:name,kind:'smoothstep rotation tail to first frame',frames,attempts,timing:'all keys and durations retained; Hips X/Z unchanged'});break;}
    }if(!accepted)transforms.push({clip:name,kind:'seam correction refused',attempts});
  }
  const preLift=await measure(glb);
  for(const [name,m]of Object.entries(preLift.motion)){
    const minimum=Math.min(m.minFeetJointM,m.minFeetSurfaceM);if(minimum>=-.02)continue;
    const liftM=-.019-minimum;if(liftM>.015){transforms.push({clip:name,kind:'ground lift refused',reason:'required lift exceeds documented 15 mm repair bound',liftM});continue;}
    glb=liftHipsY(glb,name,liftM);transforms.push({clip:name,kind:'constant world-up ground-contact lift',liftM,targetMinimumM:-.019,timing:'all Hips Y samples offset equally; X/Z and key times unchanged'});
  }
  const after=await measure(glb),runtime=await runtimeMotionMetrics(glb);
  return{glb,report:{before:before.motion,after:after.motion,transforms,runtime,failures:after.failures,policy:'absolute original A3 thresholds; production sole alignment measured separately'}};
}
